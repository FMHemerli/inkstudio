//! Native In-Process Filters, Tonal Corrections & Layer Histogram Engine (`filters.rs`).
//!
//! Replaces both JS `filterEngine.ts` / `tonalEngine.ts` AND the legacy `native_apply_filter`
//! IPC command by executing directly on `Document`'s sparse tile grids with Rayon parallelism:
//! - Spatial Filters: `GaussianBlur` (separable premultiplied), `MotionBlur`, `UnsharpMask`,
//!   `FilmGrain` (deterministic value/hash grain + monochrome/color + roughness).
//! - Color, sharpening, artistic and edge filters: algorithms live in `filter_effects.rs`.
//! - Tonal Corrections: `BrightnessContrast`, `Binarization`, `HueSaturation`, `Posterization`,
//!   `LevelCorrection`, `ReverseGradient`, `Curves` (per-channel monotone cubic spline),
//!   `GradientMap`, `ColorBalance` (shadows / midtones / highlights with luminosity preservation).
//! - Live Preview rendering into compact GPU overlay textures (zero layer mutation until Apply!).
//! - Native Layer Histogram (`compute_layer_histogram`: <2 ms on 4K sparse tiles).

use crate::document::{Document, LayerId, LayerNode};
use crate::memory::ScratchBackend;
use crate::tiles::{parse_hex_rgba8, CowTileDelta, RectI32, TileKind, TILE_SIZE_I32};
use crate::tools::filter_effects::{
    self as fx, DesaturateMethod, EdgeOutput, HalftoneMode, HalftoneParams, HalftonePattern,
    HueColorModel, HueRangeAdjust,
};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "kebab-case", rename_all_fields = "camelCase")]
pub enum FilterSpec {
    GaussianBlur {
        radius: f32,
    },
    MotionBlur {
        distance: f32,
        angle: f32,
    },
    UnsharpMask {
        amount: f32,
        radius: f32,
        threshold: u8,
    },
    FilmGrain {
        intensity: f32,
        #[serde(default = "default_one")]
        size: f32,
        #[serde(default = "default_true")]
        monochrome: bool,
        #[serde(default)]
        seed: u32,
    },
    Sharpen {
        strength: f32, // 0..100
    },
    HslAdjust {
        #[serde(default)]
        model: HueColorModel,
        #[serde(default)]
        colorize: bool,
        #[serde(default)]
        master: HueRangeAdjust,
        /// Reds, yellows, greens, cyans, blues, magentas.
        #[serde(default)]
        ranges: Vec<HueRangeAdjust>,
    },
    Desaturate {
        #[serde(default)]
        method: DesaturateMethod,
    },
    AutoContrast {
        clip: f32, // percent of pixels ignored at each end
        #[serde(default)]
        per_channel: bool,
    },
    ColorToAlpha {
        color: String,
        #[serde(default)]
        tolerance: f32, // 0..100
    },
    Halftone {
        #[serde(default)]
        mode: HalftoneMode,
        #[serde(default)]
        pattern: HalftonePattern,
        size: f32,
        #[serde(default)]
        angle: f32,
        #[serde(default)]
        ink_color: String,
        #[serde(default)]
        transparent: bool,
    },
    OilPaint {
        radius: u32,
        detail: u32,
    },
    Pixelize {
        size: u32,
    },
    ReduceColors {
        colors: u32,
        #[serde(default)]
        dither: bool,
    },
    EdgeDetect {
        strength: f32, // percent
        #[serde(default)]
        output: EdgeOutput,
    },
    Emboss {
        angle: f32,
        height: f32,
        amount: f32, // percent
        #[serde(default)]
        keep_color: bool,
    },
}

impl FilterSpec {
    /// Name shown in the undo history.
    fn label(&self) -> &'static str {
        match self {
            FilterSpec::GaussianBlur { .. } => "Gaussian Blur",
            FilterSpec::MotionBlur { .. } => "Motion Blur",
            FilterSpec::UnsharpMask { .. } => "Unsharp Mask",
            FilterSpec::FilmGrain { .. } => "Film Grain",
            FilterSpec::Sharpen { .. } => "Sharpen",
            FilterSpec::HslAdjust { .. } => "HSV/HSL Adjustment",
            FilterSpec::Desaturate { .. } => "Desaturate",
            FilterSpec::AutoContrast { .. } => "Auto Contrast",
            FilterSpec::ColorToAlpha { .. } => "Color to Alpha",
            FilterSpec::Halftone { .. } => "Halftone",
            FilterSpec::OilPaint { .. } => "Oil Paint",
            FilterSpec::Pixelize { .. } => "Pixelize",
            FilterSpec::ReduceColors { .. } => "Reduce Colors",
            FilterSpec::EdgeDetect { .. } => "Edge Detection",
            FilterSpec::Emboss { .. } => "Emboss",
        }
    }

    /// How far (px) the filter can paint outside the existing pixels.
    fn spill(&self) -> i32 {
        match self {
            FilterSpec::GaussianBlur { radius } | FilterSpec::UnsharpMask { radius, .. } => {
                (radius * 2.5).ceil() as i32 + 4
            }
            FilterSpec::MotionBlur { distance, .. } => distance.ceil() as i32 + 4,
            FilterSpec::Pixelize { size } => *size as i32,
            FilterSpec::EdgeDetect { output: EdgeOutput::TransparentLines, .. } => 1,
            _ => 0,
        }
    }
}

/// Which channels a `LevelCorrection` changes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum LevelChannel {
    #[default]
    Rgb,
    R,
    G,
    B,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CurvePoint {
    pub x: f32,
    pub y: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GradientMapStop {
    pub position: f32,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "kebab-case", rename_all_fields = "camelCase")]
pub enum TonalSpec {
    BrightnessContrast {
        brightness: f32, // -100..100
        contrast: f32,   // -100..100
    },
    Binarization {
        threshold: u8, // 0..255
    },
    HueSaturation {
        hue: f32,        // -180..180
        saturation: f32, // -100..100
        luminosity: f32, // -100..100
    },
    Posterization {
        levels: u8, // 2..32
    },
    LevelCorrection {
        in_black: u8,
        in_white: u8,
        gamma: f32,
        out_black: u8,
        out_white: u8,
        #[serde(default)]
        channel: LevelChannel,
    },
    ReverseGradient,
    Curves {
        #[serde(default)]
        rgb: Vec<CurvePoint>,
        #[serde(default)]
        r: Vec<CurvePoint>,
        #[serde(default)]
        g: Vec<CurvePoint>,
        #[serde(default)]
        b: Vec<CurvePoint>,
    },
    GradientMap {
        stops: Vec<GradientMapStop>,
        /// Eases between stops (smoothstep) like the gradient map adjustment layer.
        #[serde(default)]
        smooth: bool,
    },
    ColorBalance {
        shadows: [f32; 3],    // [cyan-red, magenta-green, yellow-blue] in -100..100
        midtones: [f32; 3],
        highlights: [f32; 3],
        #[serde(default = "default_true")]
        preserve_luminosity: bool,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "category", rename_all = "kebab-case")]
pub enum ImageOpSpec {
    Filter { filter: FilterSpec },
    Tonal { tonal: TonalSpec },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilterApplyResult {
    pub modified: bool,
    pub layer_id: LayerId,
    pub dirty_rect: RectI32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LayerHistogram {
    pub rgb: Vec<u32>,
    pub r: Vec<u32>,
    pub g: Vec<u32>,
    pub b: Vec<u32>,
    pub total_opaque_pixels: u64,
}

fn default_one() -> f32 {
    1.0
}
fn default_true() -> bool {
    true
}

// ============================================================================
// Pure In-Memory RGBA8 Spatial Filter Algorithms (Rayon-Parallel)
// ============================================================================

fn build_gaussian_kernel(radius: f32) -> (usize, Vec<f32>) {
    let r = radius.clamp(0.5, 100.0);
    let half = (r * 2.5).ceil().min(128.0) as usize;
    let sigma = (r * 0.5).max(0.4);
    let inv_2s2 = 1.0 / (2.0 * sigma * sigma);
    let mut k = vec![0.0f32; half * 2 + 1];
    let mut sum = 0.0f32;
    for (i, slot) in k.iter_mut().enumerate() {
        let d = i as f32 - half as f32;
        let w = (-d * d * inv_2s2).exp();
        *slot = w;
        sum += w;
    }
    let inv = 1.0 / sum.max(1e-6);
    for w in &mut k {
        *w *= inv;
    }
    (half, k)
}

/// Premultiplied separable 2-pass Gaussian blur (zero dark alpha fringes!).
pub fn gaussian_blur_rgba8(src: &[u8], w: usize, h: usize, radius: f32) -> Vec<u8> {
    if w == 0 || h == 0 || radius <= 0.1 {
        return src.to_vec();
    }
    let (half, kernel) = build_gaussian_kernel(radius);
    let klen = kernel.len();
    let row_floats = w * 4;
    let mut tmp = vec![0.0f32; h * row_floats];
    const INV_255: f32 = 1.0 / 255.0;

    // Pass 1: horizontal premultiplied blur.
    // Pre-convert each row from RGBA8 -> premultiplied f32 ONCE (w conversions instead of w*klen),
    // and split the unclamped interior from left/right border clamping for SIMD auto-vectorization.
    tmp.par_chunks_mut(row_floats).enumerate().for_each_init(
        || vec![0.0f32; row_floats],
        |premul_row, (y, dst_row)| {
            let srow = &src[y * row_floats..(y + 1) * row_floats];
            for (src_px, dst_px) in srow.chunks_exact(4).zip(premul_row.chunks_exact_mut(4)) {
                let a = src_px[3] as f32 * INV_255;
                let ka = a * INV_255;
                dst_px[0] = src_px[0] as f32 * ka;
                dst_px[1] = src_px[1] as f32 * ka;
                dst_px[2] = src_px[2] as f32 * ka;
                dst_px[3] = a;
            }
            let max_x = w as i32 - 1;
            let interior_start = half.min(w);
            let interior_end = w.saturating_sub(half).max(interior_start);

            // Left clamped border
            for x in 0..interior_start {
                let mut ar = 0.0f32;
                let mut ag = 0.0f32;
                let mut ab = 0.0f32;
                let mut aa = 0.0f32;
                let base_x = x as i32 - half as i32;
                for (ki, &kw) in kernel.iter().enumerate() {
                    let sx = (base_x + ki as i32).clamp(0, max_x) as usize * 4;
                    ar += premul_row[sx] * kw;
                    ag += premul_row[sx + 1] * kw;
                    ab += premul_row[sx + 2] * kw;
                    aa += premul_row[sx + 3] * kw;
                }
                let o = x * 4;
                dst_row[o] = ar;
                dst_row[o + 1] = ag;
                dst_row[o + 2] = ab;
                dst_row[o + 3] = aa;
            }

            // Unclamped interior (zero branch/clamp overhead)
            for x in interior_start..interior_end {
                let mut ar = 0.0f32;
                let mut ag = 0.0f32;
                let mut ab = 0.0f32;
                let mut aa = 0.0f32;
                let slice = &premul_row[(x - half) * 4..(x - half + klen) * 4];
                for (&kw, px) in kernel.iter().zip(slice.chunks_exact(4)) {
                    ar += px[0] * kw;
                    ag += px[1] * kw;
                    ab += px[2] * kw;
                    aa += px[3] * kw;
                }
                let o = x * 4;
                dst_row[o] = ar;
                dst_row[o + 1] = ag;
                dst_row[o + 2] = ab;
                dst_row[o + 3] = aa;
            }

            // Right clamped border
            for x in interior_end..w {
                let mut ar = 0.0f32;
                let mut ag = 0.0f32;
                let mut ab = 0.0f32;
                let mut aa = 0.0f32;
                let base_x = x as i32 - half as i32;
                for (ki, &kw) in kernel.iter().enumerate() {
                    let sx = (base_x + ki as i32).clamp(0, max_x) as usize * 4;
                    ar += premul_row[sx] * kw;
                    ag += premul_row[sx + 1] * kw;
                    ab += premul_row[sx + 2] * kw;
                    aa += premul_row[sx + 3] * kw;
                }
                let o = x * 4;
                dst_row[o] = ar;
                dst_row[o + 1] = ag;
                dst_row[o + 2] = ab;
                dst_row[o + 3] = aa;
            }
        },
    );

    // Pass 2: vertical blur + un-premultiply.
    // Loop order `ki` outer / `x` inner streams contiguous rows through L1/L2 cache with SIMD FMA
    // instead of strided column jumps across `tmp`.
    let mut out = vec![0u8; h * row_floats];
    let max_y = h as i32 - 1;
    out.par_chunks_mut(row_floats).enumerate().for_each_init(
        || vec![0.0f32; row_floats],
        |acc_row, (y, dst_row)| {
            acc_row.fill(0.0);
            let base_y = y as i32 - half as i32;
            for (ki, &kw) in kernel.iter().enumerate() {
                let sy = (base_y + ki as i32).clamp(0, max_y) as usize;
                let src_row = &tmp[sy * row_floats..(sy + 1) * row_floats];
                for (acc, &v) in acc_row.iter_mut().zip(src_row.iter()) {
                    *acc += v * kw;
                }
            }
            for (acc_px, dst_px) in acc_row.chunks_exact(4).zip(dst_row.chunks_exact_mut(4)) {
                let aa = acc_px[3];
                if aa > 1e-4 {
                    let scale = 255.0 / aa;
                    dst_px[0] = (acc_px[0] * scale).round().clamp(0.0, 255.0) as u8;
                    dst_px[1] = (acc_px[1] * scale).round().clamp(0.0, 255.0) as u8;
                    dst_px[2] = (acc_px[2] * scale).round().clamp(0.0, 255.0) as u8;
                    dst_px[3] = (aa * 255.0).round().clamp(0.0, 255.0) as u8;
                }
            }
        },
    );
    out
}

/// Directional premultiplied Motion Blur.
pub fn motion_blur_rgba8(src: &[u8], w: usize, h: usize, distance: f32, angle_deg: f32) -> Vec<u8> {
    let dist = distance.clamp(0.0, 200.0);
    if w == 0 || h == 0 || dist <= 0.25 {
        return src.to_vec();
    }
    let rad = angle_deg.to_radians();
    let dx = rad.cos();
    let dy = rad.sin();
    let steps = (dist.ceil() as i32).clamp(1, 100);
    let inv_n = 1.0 / (steps * 2 + 1) as f32;
    let mut out = vec![0u8; w * h * 4];

    out.par_chunks_mut(w * 4).enumerate().for_each(|(y, row)| {
        for x in 0..w {
            let mut ar = 0.0f32;
            let mut ag = 0.0f32;
            let mut ab = 0.0f32;
            let mut aa = 0.0f32;
            for s in -steps..=steps {
                let sx = (x as f32 + dx * s as f32).round().clamp(0.0, (w - 1) as f32) as usize;
                let sy = (y as f32 + dy * s as f32).round().clamp(0.0, (h - 1) as f32) as usize;
                let o = (sy * w + sx) * 4;
                let a = src[o + 3] as f32 / 255.0;
                ar += (src[o] as f32 / 255.0) * a;
                ag += (src[o + 1] as f32 / 255.0) * a;
                ab += (src[o + 2] as f32 / 255.0) * a;
                aa += a;
            }
            ar *= inv_n;
            ag *= inv_n;
            ab *= inv_n;
            aa *= inv_n;
            let o = x * 4;
            if aa > 1e-4 {
                let inv = 1.0 / aa;
                row[o] = (ar * inv * 255.0).round().clamp(0.0, 255.0) as u8;
                row[o + 1] = (ag * inv * 255.0).round().clamp(0.0, 255.0) as u8;
                row[o + 2] = (ab * inv * 255.0).round().clamp(0.0, 255.0) as u8;
                row[o + 3] = (aa * 255.0).round().clamp(0.0, 255.0) as u8;
            }
        }
    });
    out
}

/// Unsharp Mask sharpening filter (`amount` in 0..500%, `radius`, `threshold` 0..255).
pub fn unsharp_mask_rgba8(
    src: &[u8],
    w: usize,
    h: usize,
    amount: f32,
    radius: f32,
    threshold: u8,
) -> Vec<u8> {
    if w == 0 || h == 0 || amount <= 0.01 {
        return src.to_vec();
    }
    let blurred = gaussian_blur_rgba8(src, w, h, radius.max(0.5));
    let amt = (amount / 100.0).clamp(0.0, 5.0);
    let thr = threshold as f32;
    let mut out = src.to_vec();

    out.par_chunks_mut(w * 4).enumerate().for_each(|(y, row)| {
        let off = y * w * 4;
        for x in 0..w {
            let o = x * 4;
            let go = off + o;
            if src[go + 3] == 0 {
                continue;
            }
            for c in 0..3 {
                let s = src[go + c] as f32;
                let b = blurred[go + c] as f32;
                let diff = s - b;
                if diff.abs() >= thr {
                    row[o + c] = (s + diff * amt).round().clamp(0.0, 255.0) as u8;
                }
            }
        }
    });
    out
}

#[inline]
fn hash_u32(mut x: u32) -> f32 {
    x ^= x >> 16;
    x = x.wrapping_mul(0x7feb_352d);
    x ^= x >> 15;
    x = x.wrapping_mul(0x846c_a68b);
    x ^= x >> 16;
    (x as f32 / u32::MAX as f32) * 2.0 - 1.0
}

/// Photographic Film Grain filter.
pub fn film_grain_rgba8(
    src: &[u8],
    w: usize,
    h: usize,
    intensity: f32,
    size: f32,
    monochrome: bool,
    seed: u32,
) -> Vec<u8> {
    if w == 0 || h == 0 || intensity <= 0.01 {
        return src.to_vec();
    }
    let scale = size.clamp(1.0, 8.0);
    let amp = (intensity.clamp(0.0, 100.0) / 100.0) * 90.0;
    let mut out = src.to_vec();

    out.par_chunks_mut(w * 4).enumerate().for_each(|(y, row)| {
        let gy = (y as f32 / scale).floor() as u32;
        for x in 0..w {
            let o = x * 4;
            if row[o + 3] == 0 {
                continue;
            }
            let gx = (x as f32 / scale).floor() as u32;
            let base_h = gx.wrapping_mul(374_761_393)
                ^ gy.wrapping_mul(668_265_263)
                ^ seed.wrapping_mul(1_442_695_041);
            if monochrome {
                let n = hash_u32(base_h) * amp;
                for c in 0..3 {
                    row[o + c] = (row[o + c] as f32 + n).round().clamp(0.0, 255.0) as u8;
                }
            } else {
                for c in 0..3 {
                    let n = hash_u32(base_h.wrapping_add((c as u32) * 2_246_822_519)) * amp;
                    row[o + c] = (row[o + c] as f32 + n).round().clamp(0.0, 255.0) as u8;
                }
            }
        }
    });
    out
}

pub fn apply_filter_rgba8(src: &[u8], w: usize, h: usize, spec: &FilterSpec) -> Vec<u8> {
    apply_filter_rgba8_at(src, w, h, (0, 0), spec)
}

/// Same as [`apply_filter_rgba8`] for a buffer whose top-left pixel sits at `origin` in the
/// document, which pattern filters need to line their grid up.
fn apply_filter_rgba8_at(
    src: &[u8],
    w: usize,
    h: usize,
    origin: (i32, i32),
    spec: &FilterSpec,
) -> Vec<u8> {
    let rgb = |hex: &str, fallback: [u8; 3]| {
        parse_hex_rgba8(hex).map_or(fallback, |c| [c[0], c[1], c[2]])
    };
    match spec {
        FilterSpec::GaussianBlur { radius } => gaussian_blur_rgba8(src, w, h, *radius),
        FilterSpec::MotionBlur { distance, angle } => motion_blur_rgba8(src, w, h, *distance, *angle),
        FilterSpec::UnsharpMask {
            amount,
            radius,
            threshold,
        } => unsharp_mask_rgba8(src, w, h, *amount, *radius, *threshold),
        FilterSpec::FilmGrain {
            intensity,
            size,
            monochrome,
            seed,
        } => film_grain_rgba8(src, w, h, *intensity, *size, *monochrome, *seed),
        FilterSpec::Sharpen { strength } => fx::sharpen_rgba8(src, w, h, *strength),
        FilterSpec::HslAdjust {
            model,
            colorize,
            master,
            ranges,
        } => fx::hsl_adjust_rgba8(src, *model, *colorize, *master, ranges),
        FilterSpec::Desaturate { method } => fx::desaturate_rgba8(src, *method),
        FilterSpec::AutoContrast { clip, per_channel } => {
            fx::auto_contrast_rgba8(src, *clip, *per_channel)
        }
        FilterSpec::ColorToAlpha { color, tolerance } => {
            fx::color_to_alpha_rgba8(src, rgb(color, [255; 3]), *tolerance)
        }
        FilterSpec::Halftone {
            mode,
            pattern,
            size,
            angle,
            ink_color,
            transparent,
        } => fx::halftone_rgba8(
            src,
            w,
            h,
            origin,
            &HalftoneParams {
                mode: *mode,
                pattern: *pattern,
                size: *size,
                angle: *angle,
                ink: rgb(ink_color, [0; 3]),
                transparent: *transparent,
            },
        ),
        FilterSpec::OilPaint { radius, detail } => fx::oil_paint_rgba8(src, w, h, *radius, *detail),
        FilterSpec::Pixelize { size } => fx::pixelize_rgba8(src, w, h, origin, *size),
        FilterSpec::ReduceColors { colors, dither } => {
            fx::reduce_colors_rgba8(src, w, origin, *colors, *dither)
        }
        FilterSpec::EdgeDetect { strength, output } => {
            fx::edge_detect_rgba8(src, w, h, *strength, *output)
        }
        FilterSpec::Emboss {
            angle,
            height,
            amount,
            keep_color,
        } => fx::emboss_rgba8(src, w, h, *angle, *height, *amount, *keep_color),
    }
}

// ============================================================================
// Pure In-Memory RGBA8 Tonal Correction Engine (All 9 Tonal Ops)
// ============================================================================

/// Builds a 256-entry monotone Fritsch-Carlson cubic Hermite spline LUT from control points.
fn build_curve_lut(points: &[CurvePoint]) -> [u8; 256] {
    let mut lut = [0u8; 256];
    if points.len() < 2 {
        for (i, v) in lut.iter_mut().enumerate() {
            *v = i as u8;
        }
        return lut;
    }
    let mut pts: Vec<(f32, f32)> = points
        .iter()
        .map(|p| {
            // Normalize either 0..1 or 0..255 input gracefully
            let scale = if points.iter().any(|q| q.x > 1.5 || q.y > 1.5) {
                1.0 / 255.0
            } else {
                1.0
            };
            ((p.x * scale).clamp(0.0, 1.0), (p.y * scale).clamp(0.0, 1.0))
        })
        .collect();
    pts.sort_by(|a, b| a.0.total_cmp(&b.0));

    let n = pts.len();
    let mut m = vec![0.0f32; n];
    let mut d = vec![0.0f32; n - 1];
    for i in 0..(n - 1) {
        let dx = (pts[i + 1].0 - pts[i].0).max(1e-5);
        d[i] = (pts[i + 1].1 - pts[i].1) / dx;
    }
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for i in 1..(n - 1) {
        if d[i - 1] * d[i] <= 0.0 {
            m[i] = 0.0;
        } else {
            m[i] = 0.5 * (d[i - 1] + d[i]);
        }
    }
    for i in 0..(n - 1) {
        if d[i].abs() < 1e-6 {
            m[i] = 0.0;
            m[i + 1] = 0.0;
        } else {
            let a = m[i] / d[i];
            let b = m[i + 1] / d[i];
            let s = a.hypot(b);
            if s > 3.0 {
                let tau = 3.0 / s;
                m[i] = tau * a * d[i];
                m[i + 1] = tau * b * d[i];
            }
        }
    }

    for (i, slot) in lut.iter_mut().enumerate() {
        let x = i as f32 / 255.0;
        let y = if x <= pts[0].0 {
            pts[0].1
        } else if x >= pts[n - 1].0 {
            pts[n - 1].1
        } else {
            let mut k = 0;
            while k + 1 < n && pts[k + 1].0 < x {
                k += 1;
            }
            let h = (pts[k + 1].0 - pts[k].0).max(1e-5);
            let t = ((x - pts[k].0) / h).clamp(0.0, 1.0);
            let t2 = t * t;
            let t3 = t2 * t;
            let h00 = 2.0 * t3 - 3.0 * t2 + 1.0;
            let h10 = t3 - 2.0 * t2 + t;
            let h01 = -2.0 * t3 + 3.0 * t2;
            let h11 = t3 - t2;
            h00 * pts[k].1 + h10 * h * m[k] + h01 * pts[k + 1].1 + h11 * h * m[k + 1]
        };
        *slot = (y * 255.0).round().clamp(0.0, 255.0) as u8;
    }
    lut
}

pub(super) fn rgb_to_hsl(r: f32, g: f32, b: f32) -> (f32, f32, f32) {
    let max = r.max(g).max(b);
    let min = r.min(g).min(b);
    let l = 0.5 * (max + min);
    if (max - min).abs() < 1e-6 {
        return (0.0, 0.0, l);
    }
    let d = max - min;
    let s = if l > 0.5 {
        d / (2.0 - max - min).max(1e-6)
    } else {
        d / (max + min).max(1e-6)
    };
    let mut h = if (max - r).abs() < 1e-6 {
        (g - b) / d + if g < b { 6.0 } else { 0.0 }
    } else if (max - g).abs() < 1e-6 {
        (b - r) / d + 2.0
    } else {
        (r - g) / d + 4.0
    };
    h /= 6.0;
    (h, s, l)
}

pub(super) fn hsl_to_rgb(h: f32, s: f32, l: f32) -> (f32, f32, f32) {
    if s <= 1e-5 {
        return (l, l, l);
    }
    let q = if l < 0.5 { l * (1.0 + s) } else { l + s - l * s };
    let p = 2.0 * l - q;
    let hue2rgb = |mut t: f32| {
        t = t.rem_euclid(1.0);
        if t < 1.0 / 6.0 {
            p + (q - p) * 6.0 * t
        } else if t < 0.5 {
            q
        } else if t < 2.0 / 3.0 {
            p + (q - p) * (2.0 / 3.0 - t) * 6.0
        } else {
            p
        }
    };
    (hue2rgb(h + 1.0 / 3.0), hue2rgb(h), hue2rgb(h - 1.0 / 3.0))
}

/// Black or white, by BT.601 luminance.
pub fn binarize_pixel([r, g, b]: [u8; 3], threshold: u8) -> [u8; 3] {
    // In thousandths, so that a gray equal to the threshold is white for every value
    let lum = u32::from(r) * 299 + u32::from(g) * 587 + u32::from(b) * 114;
    [if lum >= u32::from(threshold) * 1000 { 255 } else { 0 }; 3]
}

/// HSL shift: `hue` in degrees, `saturation` and `luminosity` in -100..100.
pub fn hue_saturation_pixel(rgb: [u8; 3], hue: f32, saturation: f32, luminosity: f32) -> [u8; 3] {
    let ds = saturation.clamp(-100.0, 100.0) / 100.0;
    let dl = luminosity.clamp(-100.0, 100.0) / 100.0;
    let [r, g, b] = rgb.map(|v| v as f32 / 255.0);
    let (h, s, l) = rgb_to_hsl(r, g, b);
    let toward_one = |v: f32, d: f32| {
        (if d >= 0.0 { v + (1.0 - v) * d } else { v * (1.0 + d) }).clamp(0.0, 1.0)
    };
    // Grays have no hue to strengthen; raising it would tint them red.
    let s = if s <= 0.0 { 0.0 } else { toward_one(s, ds) };
    let (r, g, b) = hsl_to_rgb((h + hue / 360.0).rem_euclid(1.0), s, toward_one(l, dl));
    [r, g, b].map(|v| (v * 255.0).round().clamp(0.0, 255.0) as u8)
}

pub fn apply_tonal_rgba8(src: &[u8], w: usize, h: usize, spec: &TonalSpec) -> Vec<u8> {
    let mut out = src.to_vec();
    if w == 0 || h == 0 {
        return out;
    }

    match spec {
        TonalSpec::BrightnessContrast {
            brightness,
            contrast,
        } => {
            let b = (brightness.clamp(-100.0, 100.0) / 100.0) * 255.0;
            let c_val = contrast.clamp(-100.0, 100.0);
            let factor = (259.0 * (c_val * 2.55 + 255.0)) / (255.0 * (259.0 - c_val * 2.55)).max(1.0);
            let mut lut = [0u8; 256];
            for (i, v) in lut.iter_mut().enumerate() {
                let x = i as f32 + b;
                *v = (factor * (x - 128.0) + 128.0).round().clamp(0.0, 255.0) as u8;
            }
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    px[0] = lut[px[0] as usize];
                    px[1] = lut[px[1] as usize];
                    px[2] = lut[px[2] as usize];
                }
            });
        }
        TonalSpec::Binarization { threshold } => {
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    let rgb = [px[0], px[1], px[2]];
                    px[..3].copy_from_slice(&binarize_pixel(rgb, *threshold));
                }
            });
        }
        TonalSpec::HueSaturation {
            hue,
            saturation,
            luminosity,
        } => {
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    let rgb = [px[0], px[1], px[2]];
                    px[..3].copy_from_slice(&hue_saturation_pixel(rgb, *hue, *saturation, *luminosity));
                }
            });
        }
        TonalSpec::Posterization { levels } => {
            let lv = (*levels).clamp(2, 32) as f32;
            let step = 255.0 / (lv - 1.0);
            let mut lut = [0u8; 256];
            for (i, v) in lut.iter_mut().enumerate() {
                let q = ((i as f32 / 255.0) * (lv - 1.0)).round() * step;
                *v = q.round().clamp(0.0, 255.0) as u8;
            }
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    px[0] = lut[px[0] as usize];
                    px[1] = lut[px[1] as usize];
                    px[2] = lut[px[2] as usize];
                }
            });
        }
        TonalSpec::LevelCorrection {
            in_black,
            in_white,
            gamma,
            out_black,
            out_white,
            channel,
        } => {
            let ib = *in_black as f32;
            let iw = (*in_white as f32).max(ib + 1.0);
            let inv_g = 1.0 / gamma.clamp(0.1, 10.0);
            let ob = *out_black as f32;
            let ow = *out_white as f32;
            let mut lut = [0u8; 256];
            for (i, v) in lut.iter_mut().enumerate() {
                let t = ((i as f32 - ib) / (iw - ib)).clamp(0.0, 1.0).powf(inv_g);
                *v = (ob + t * (ow - ob)).round().clamp(0.0, 255.0) as u8;
            }
            let channels = match channel {
                LevelChannel::Rgb => 0..3,
                LevelChannel::R => 0..1,
                LevelChannel::G => 1..2,
                LevelChannel::B => 2..3,
            };
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    for v in &mut px[channels.clone()] {
                        *v = lut[*v as usize];
                    }
                }
            });
        }
        TonalSpec::ReverseGradient => {
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    px[0] = 255 - px[0];
                    px[1] = 255 - px[1];
                    px[2] = 255 - px[2];
                }
            });
        }
        TonalSpec::Curves { rgb, r, g, b } => {
            let lut_rgb = build_curve_lut(rgb);
            let lut_r = build_curve_lut(r);
            let lut_g = build_curve_lut(g);
            let lut_b = build_curve_lut(b);
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    px[0] = lut_rgb[lut_r[px[0] as usize] as usize];
                    px[1] = lut_rgb[lut_g[px[1] as usize] as usize];
                    px[2] = lut_rgb[lut_b[px[2] as usize] as usize];
                }
            });
        }
        TonalSpec::GradientMap { stops, smooth } => {
            let mut parsed: Vec<(f32, [u8; 3])> = stops
                .iter()
                .map(|s| {
                    let c = parse_hex_rgba8(&s.color).unwrap_or([0, 0, 0, 255]);
                    (s.position.clamp(0.0, 1.0), [c[0], c[1], c[2]])
                })
                .collect();
            if parsed.is_empty() {
                parsed.push((0.0, [0, 0, 0]));
                parsed.push((1.0, [255, 255, 255]));
            }
            parsed.sort_by(|a, b| a.0.total_cmp(&b.0));
            let mut lut = [[0u8; 3]; 256];
            for (i, entry) in lut.iter_mut().enumerate() {
                let t = i as f32 / 255.0;
                if t <= parsed[0].0 {
                    *entry = parsed[0].1;
                } else if t >= parsed[parsed.len() - 1].0 {
                    *entry = parsed[parsed.len() - 1].1;
                } else {
                    let mut idx = 0;
                    while idx + 1 < parsed.len() && parsed[idx + 1].0 < t {
                        idx += 1;
                    }
                    let (p0, c0) = parsed[idx];
                    let (p1, c1) = parsed[idx + 1];
                    let mut f = ((t - p0) / (p1 - p0).max(1e-6)).clamp(0.0, 1.0);
                    if *smooth {
                        f = f * f * (3.0 - 2.0 * f);
                    }
                    *entry = [
                        (c0[0] as f32 + (c1[0] as f32 - c0[0] as f32) * f).round() as u8,
                        (c0[1] as f32 + (c1[1] as f32 - c0[1] as f32) * f).round() as u8,
                        (c0[2] as f32 + (c1[2] as f32 - c0[2] as f32) * f).round() as u8,
                    ];
                }
            }
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    let lum = (px[0] as f32 * 0.299 + px[1] as f32 * 0.587 + px[2] as f32 * 0.114)
                        .round()
                        .clamp(0.0, 255.0) as usize;
                    let m = lut[lum];
                    px[0] = m[0];
                    px[1] = m[1];
                    px[2] = m[2];
                }
            });
        }
        TonalSpec::ColorBalance {
            shadows,
            midtones,
            highlights,
            preserve_luminosity,
        } => {
            let s = [shadows[0] / 100.0, shadows[1] / 100.0, shadows[2] / 100.0];
            let m = [midtones[0] / 100.0, midtones[1] / 100.0, midtones[2] / 100.0];
            let hi = [highlights[0] / 100.0, highlights[1] / 100.0, highlights[2] / 100.0];
            let preserve = *preserve_luminosity;
            out.par_chunks_mut(4).for_each(|px| {
                if px[3] > 0 {
                    let r = px[0] as f32 / 255.0;
                    let g = px[1] as f32 / 255.0;
                    let b = px[2] as f32 / 255.0;
                    let orig_l = rgb_to_hsl(r, g, b).2;
                    let sw = (1.0 - orig_l * 2.0).clamp(0.0, 1.0);
                    let hw = (orig_l * 2.0 - 1.0).clamp(0.0, 1.0);
                    let mw = (1.0 - (orig_l * 2.0 - 1.0).abs()).clamp(0.0, 1.0);
                    let nr = (r + s[0] * sw * 0.35 + m[0] * mw * 0.35 + hi[0] * hw * 0.35).clamp(0.0, 1.0);
                    let ng = (g + s[1] * sw * 0.35 + m[1] * mw * 0.35 + hi[1] * hw * 0.35).clamp(0.0, 1.0);
                    let nb = (b + s[2] * sw * 0.35 + m[2] * mw * 0.35 + hi[2] * hw * 0.35).clamp(0.0, 1.0);
                    let (fr, fg, fb) = if preserve {
                        let (nh, ns, _) = rgb_to_hsl(nr, ng, nb);
                        hsl_to_rgb(nh, ns, orig_l)
                    } else {
                        (nr, ng, nb)
                    };
                    px[0] = (fr * 255.0).round().clamp(0.0, 255.0) as u8;
                    px[1] = (fg * 255.0).round().clamp(0.0, 255.0) as u8;
                    px[2] = (fb * 255.0).round().clamp(0.0, 255.0) as u8;
                }
            });
        }
    }

    out
}

pub fn render_image_op_preview_rgba(
    doc: &Document,
    layer_id: Option<&str>,
    op: &ImageOpSpec,
    scratch: Option<&dyn ScratchBackend>,
) -> Result<(LayerId, RectI32, Vec<u8>), String> {
    let lid = layer_id
        .map(str::to_string)
        .or_else(|| doc.active_layer_id.clone())
        .ok_or_else(|| "No active layer for filter/tonal preview".to_string())?;
    let layer = doc
        .layer(&lid)
        .ok_or_else(|| format!("Layer not found: {lid}"))?;
    if !layer.meta.layer_type.has_tiles() {
        return Err("Target layer is not a raster layer".to_string());
    }

    let doc_rect = RectI32::new(0, 0, doc.dimensions.width, doc.dimensions.height);
    let pad = match op {
        ImageOpSpec::Filter { filter } => filter.spill(),
        ImageOpSpec::Tonal { .. } => 0,
    };

    let base_bounds = if let Some(sel) = doc.selection.as_ref().filter(|s| !s.is_empty()) {
        sel.bounds.intersect(doc_rect)
    } else if let Some(tb) = layer.grid.tile_bounds() {
        RectI32::new(
            tb.x - pad,
            tb.y - pad,
            tb.width + (pad * 2) as u32,
            tb.height + (pad * 2) as u32,
        )
        .intersect(doc_rect)
    } else {
        return Ok((lid, RectI32::empty(), Vec::new()));
    };
    if base_bounds.is_empty() {
        return Ok((lid, RectI32::empty(), Vec::new()));
    }

    let orig = layer.grid.read_rgba8_rect(base_bounds, false, scratch)?;
    let w = base_bounds.width as usize;
    let h = base_bounds.height as usize;
    let mut processed = match op {
        ImageOpSpec::Filter { filter } => {
            apply_filter_rgba8_at(&orig, w, h, (base_bounds.x, base_bounds.y), filter)
        }
        ImageOpSpec::Tonal { tonal } => apply_tonal_rgba8(&orig, w, h, tonal),
    };

    // Blend against original via active selection mask & alphaLocked if present
    let alpha_locked = layer.meta.alpha_locked.unwrap_or(false);
    let sel_mask = doc
        .selection
        .as_ref()
        .filter(|s| !s.is_empty())
        .map(|s| s.read_rect(base_bounds));
    if alpha_locked || sel_mask.is_some() {
        for i in 0..(w * h) {
            let o = i * 4;
            let m = sel_mask
                .as_ref()
                .map(|sm| sm[i] as f32 / 255.0)
                .unwrap_or(1.0);
            if m < 0.999 {
                // Weighted by opacity, so a side that is (nearly) transparent adds no color.
                let before = orig[o + 3] as f32 * (1.0 - m);
                let after = processed[o + 3] as f32 * m;
                let alpha = before + after;
                if alpha > 0.0 {
                    for c in 0..3 {
                        let v = orig[o + c] as f32 * before + processed[o + c] as f32 * after;
                        processed[o + c] = (v / alpha).round().clamp(0.0, 255.0) as u8;
                    }
                }
                processed[o + 3] = alpha.round().clamp(0.0, 255.0) as u8;
            }
            if alpha_locked {
                processed[o + 3] = orig[o + 3];
            }
        }
    }

    Ok((lid, base_bounds, processed))
}

/// Renders the preview image for the GPU overlay. The overlay replaces the whole layer, so with a
/// selection the rest of the layer is included around the changed area.
pub fn render_image_op_layer_preview_rgba(
    doc: &Document,
    layer_id: Option<&str>,
    op: &ImageOpSpec,
    scratch: Option<&dyn ScratchBackend>,
) -> Result<(LayerId, RectI32, Vec<u8>), String> {
    let (lid, rect, processed) = render_image_op_preview_rgba(doc, layer_id, op, scratch)?;
    let layer = doc
        .layer(&lid)
        .ok_or_else(|| format!("Layer not found: {lid}"))?;
    let doc_rect = RectI32::new(0, 0, doc.dimensions.width, doc.dimensions.height);
    let content = layer
        .grid
        .tile_bounds()
        .map_or(RectI32::empty(), |tb| tb.intersect(doc_rect));
    let covered = content.is_empty() || rect.intersect(content) == content;
    if rect.is_empty() || covered {
        return Ok((lid, rect, processed));
    }
    let x0 = rect.x.min(content.x);
    let y0 = rect.y.min(content.y);
    let x1 = (rect.x + rect.width as i32).max(content.x + content.width as i32);
    let y1 = (rect.y + rect.height as i32).max(content.y + content.height as i32);
    let full = RectI32::new(x0, y0, (x1 - x0) as u32, (y1 - y0) as u32);
    let mut image = layer.grid.read_rgba8_rect(full, false, scratch)?;
    let row_len = rect.width as usize * 4;
    for (y, row) in processed.chunks_exact(row_len).enumerate() {
        let start =
            ((rect.y - y0) as usize + y) * full.width as usize * 4 + (rect.x - x0) as usize * 4;
        image[start..start + row_len].copy_from_slice(row);
    }
    Ok((lid, full, image))
}

fn image_op_history_meta(op: &ImageOpSpec) -> (&'static str, &'static str) {
    match op {
        ImageOpSpec::Filter { filter } => ("filter", filter.label()),
        ImageOpSpec::Tonal { tonal } => (
            "tonal",
            match tonal {
                TonalSpec::BrightnessContrast { .. } => "Brightness / Contrast",
                TonalSpec::Binarization { .. } => "Binarization",
                TonalSpec::HueSaturation { .. } => "Hue / Saturation / Luminosity",
                TonalSpec::Posterization { .. } => "Posterization",
                TonalSpec::LevelCorrection { .. } => "Level Correction",
                TonalSpec::ReverseGradient => "Reverse Gradient",
                TonalSpec::Curves { .. } => "Tone Curve",
                TonalSpec::GradientMap { .. } => "Gradient Map",
                TonalSpec::ColorBalance { .. } => "Color Balance",
            },
        ),
    }
}

/// Expands an 8-bit grayscale mask buffer into an opaque black-and-white RGBA8 buffer (`[v, v, v, 255]`).
fn mask8_to_rgba8(mask8: &[u8]) -> Vec<u8> {
    let mut rgba = vec![0u8; mask8.len() * 4];
    rgba.par_chunks_mut(4 * 4096)
        .enumerate()
        .for_each(|(chunk_idx, out_chunk)| {
            let start = chunk_idx * 4096;
            for (i, px) in out_chunk.chunks_exact_mut(4).enumerate() {
                let v = mask8[start + i];
                px[0] = v;
                px[1] = v;
                px[2] = v;
                px[3] = 255;
            }
        });
    rgba
}

/// Converts a filtered RGBA8 buffer back into an 8-bit grayscale mask buffer.
/// - `ColorToAlpha` uses the resulting alpha (`px[3]`) so the removed color becomes hidden (`0`).
/// - All other ops composite over white (`luma(rgb) * a + 255 * (1 - a)`), which is bit-exact
///   luminance on opaque outputs and keeps transparent-line/dot filters visible.
fn rgba8_to_mask8(rgba: &[u8], op: &ImageOpSpec) -> Vec<u8> {
    let use_alpha = matches!(
        op,
        ImageOpSpec::Filter {
            filter: FilterSpec::ColorToAlpha { .. }
        }
    );
    let px_count = rgba.len() / 4;
    let mut out = vec![0u8; px_count];
    out.par_chunks_mut(4096)
        .enumerate()
        .for_each(|(chunk_idx, dst)| {
            let base = chunk_idx * 4096;
            for (i, slot) in dst.iter_mut().enumerate() {
                let o = (base + i) * 4;
                let r = rgba[o];
                let g = rgba[o + 1];
                let b = rgba[o + 2];
                let a = rgba[o + 3];
                if use_alpha {
                    *slot = a;
                } else if a == 255 {
                    *slot = if r == g && g == b {
                        r
                    } else {
                        (r as f32 * 0.299 + g as f32 * 0.587 + b as f32 * 0.114)
                            .round()
                            .clamp(0.0, 255.0) as u8
                    };
                } else {
                    let af = a as f32 / 255.0;
                    let lum = r as f32 * 0.299 + g as f32 * 0.587 + b as f32 * 0.114;
                    *slot = (lum * af + 255.0 * (1.0 - af))
                        .round()
                        .clamp(0.0, 255.0) as u8;
                }
            }
        });
    out
}

/// Returns `Some(pad)` for purely local spatial filters that leave uniform regions untouched,
/// or `None` for global/tonal/artistic filters that can change uniform `mask_default_value` pixels.
fn mask_op_local_pad(op: &ImageOpSpec) -> Option<i32> {
    match op {
        ImageOpSpec::Filter { filter } => match filter {
            FilterSpec::GaussianBlur { radius } | FilterSpec::UnsharpMask { radius, .. } => {
                Some((radius * 2.5).ceil() as i32 + 4)
            }
            FilterSpec::MotionBlur { distance, .. } => Some(distance.ceil() as i32 + 4),
            FilterSpec::Sharpen { .. } => Some(2),
            FilterSpec::OilPaint { radius, .. } => Some((*radius).min(32) as i32 + 1),
            FilterSpec::Pixelize { size } => Some(*size as i32),
            _ => None,
        },
        ImageOpSpec::Tonal { .. } => None,
    }
}

fn mask_tile_bounds(layer: &LayerNode) -> Option<RectI32> {
    let mut iter = layer.grid.mask_tiles.keys();
    let first = *iter.next()?;
    let mut min_tx = first.tx;
    let mut min_ty = first.ty;
    let mut max_tx = first.tx;
    let mut max_ty = first.ty;
    for c in iter {
        min_tx = min_tx.min(c.tx);
        min_ty = min_ty.min(c.ty);
        max_tx = max_tx.max(c.tx);
        max_ty = max_ty.max(c.ty);
    }
    Some(RectI32::new(
        min_tx * TILE_SIZE_I32,
        min_ty * TILE_SIZE_I32,
        ((max_tx - min_tx + 1) * TILE_SIZE_I32) as u32,
        ((max_ty - min_ty + 1) * TILE_SIZE_I32) as u32,
    ))
}

/// Renders a Filter or Tonal Correction preview on a layer's 8-bit Layer Mask (treating the mask
/// as an opaque black-and-white photo `[v, v, v, 255]`). Enforces effective lock and disabled-mask
/// guards and supports any masked layer type (raster, folder, vector, text, adjustment, etc.).
pub fn render_image_op_mask_preview_u8(
    doc: &Document,
    layer_id: Option<&str>,
    op: &ImageOpSpec,
    scratch: Option<&dyn ScratchBackend>,
) -> Result<(LayerId, RectI32, Vec<u8>), String> {
    let Some(lid) = crate::tools::fill::resolve_mask_target_layer_id(doc, layer_id)? else {
        let fallback_id = layer_id
            .map(str::to_string)
            .or_else(|| doc.active_layer_id.clone())
            .unwrap_or_default();
        return Ok((fallback_id, RectI32::empty(), Vec::new()));
    };
    let layer = doc
        .layer(&lid)
        .ok_or_else(|| format!("Layer not found: {lid}"))?;

    let doc_rect = RectI32::new(0, 0, doc.dimensions.width, doc.dimensions.height);
    if doc_rect.is_empty() {
        return Ok((lid, RectI32::empty(), Vec::new()));
    }

    let base_bounds = if let Some(sel) = doc.selection.as_ref().filter(|s| !s.is_empty()) {
        sel.bounds.intersect(doc_rect)
    } else if let Some(pad) = mask_op_local_pad(op) {
        let Some(tb) = mask_tile_bounds(layer) else {
            return Ok((lid, RectI32::empty(), Vec::new()));
        };
        RectI32::new(
            tb.x.saturating_sub(pad),
            tb.y.saturating_sub(pad),
            tb.width.saturating_add((pad.max(0) as u32).saturating_mul(2)),
            tb.height.saturating_add((pad.max(0) as u32).saturating_mul(2)),
        )
        .intersect(doc_rect)
    } else {
        doc_rect
    };
    if base_bounds.is_empty() {
        return Ok((lid, RectI32::empty(), Vec::new()));
    }

    let orig_mask = layer.grid.read_mask8_rect(base_bounds, scratch)?;
    let orig_rgba = mask8_to_rgba8(&orig_mask);
    let w = base_bounds.width as usize;
    let h = base_bounds.height as usize;
    let processed_rgba = match op {
        ImageOpSpec::Filter { filter } => {
            apply_filter_rgba8_at(&orig_rgba, w, h, (base_bounds.x, base_bounds.y), filter)
        }
        ImageOpSpec::Tonal { tonal } => apply_tonal_rgba8(&orig_rgba, w, h, tonal),
    };
    let mut processed_mask = rgba8_to_mask8(&processed_rgba, op);

    // Blend against original mask via active selection (layer alphaLocked never affects masks)
    if let Some(sel_mask) = doc
        .selection
        .as_ref()
        .filter(|s| !s.is_empty())
        .map(|s| s.read_rect(base_bounds))
    {
        for i in 0..processed_mask.len() {
            let m = sel_mask[i] as f32 / 255.0;
            if m < 0.999 {
                let v = orig_mask[i] as f32 * (1.0 - m) + processed_mask[i] as f32 * m;
                processed_mask[i] = v.round().clamp(0.0, 255.0) as u8;
            }
        }
    }

    Ok((lid, base_bounds, processed_mask))
}

/// Applies a Filter or Tonal Correction directly to `Document`'s sparse tile grid (raster layer)
/// with CoW Undo.
pub fn apply_image_op_to_document(
    doc: &mut Document,
    layer_id: Option<&str>,
    op: &ImageOpSpec,
    scratch: Option<&dyn ScratchBackend>,
) -> Result<FilterApplyResult, String> {
    apply_image_op_to_document_for_target(doc, layer_id, op, false, scratch)
}

/// Applies a Filter or Tonal Correction to either the target layer's raster tiles (`target_mask = false`)
/// or its 8-bit Layer Mask (`target_mask = true`) with CoW Undo.
pub fn apply_image_op_to_document_for_target(
    doc: &mut Document,
    layer_id: Option<&str>,
    op: &ImageOpSpec,
    target_mask: bool,
    scratch: Option<&dyn ScratchBackend>,
) -> Result<FilterApplyResult, String> {
    if target_mask {
        let (lid, work_rect, processed_mask) =
            render_image_op_mask_preview_u8(doc, layer_id, op, scratch)?;
        if work_rect.is_empty() {
            return Ok(FilterApplyResult {
                modified: false,
                layer_id: lid,
                dirty_rect: RectI32::empty(),
            });
        }
        if doc.is_layer_effectively_locked(&lid) {
            return Err("Target layer is locked".to_string());
        }

        let deltas = {
            let layer = doc
                .layer_mut(&lid)
                .ok_or_else(|| format!("Layer not found: {lid}"))?;
            let before = layer.grid.snapshot_all_cow(TileKind::Mask);
            layer
                .grid
                .write_mask8_rect(&processed_mask, work_rect, scratch)?;
            layer.meta.mask_version = Some(layer.grid.mask_version);
            layer
                .grid
                .diff_from_full_snapshot(&lid, TileKind::Mask, &before)
        };

        let modified = !deltas.is_empty();
        if modified {
            let (action_type, label) = image_op_history_meta(op);
            doc.record_stroke_deltas(&lid, action_type, label, deltas, None, None);
        }

        return Ok(FilterApplyResult {
            modified,
            layer_id: lid,
            dirty_rect: work_rect,
        });
    }

    let (lid, work_rect, processed) = render_image_op_preview_rgba(doc, layer_id, op, scratch)?;
    if work_rect.is_empty() {
        return Ok(FilterApplyResult {
            modified: false,
            layer_id: lid,
            dirty_rect: RectI32::empty(),
        });
    }

    let mono_thresh = doc
        .layer(&lid)
        .ok_or_else(|| format!("Layer not found: {lid}"))?
        .meta
        .mono_threshold
        .unwrap_or(128);
    if doc.is_layer_effectively_locked(&lid) {
        return Err("Target layer is locked".to_string());
    }

    let deltas = {
        let layer = doc
            .layer_mut(&lid)
            .ok_or_else(|| format!("Layer not found: {lid}"))?;
        let before = layer.grid.snapshot_all_cow(TileKind::Raster);
        let touched = layer
            .grid
            .write_rgba8_rect(&processed, work_rect, mono_thresh, scratch)?;
        let mut d = Vec::with_capacity(touched.len());
        for coord in touched {
            let b = before.get(&coord).cloned();
            let a = layer.grid.tiles.get(&coord).cloned();
            let same = match (&b, &a) {
                (None, None) => true,
                (Some(x), Some(y)) => Arc::ptr_eq(x, y) || x.version == y.version,
                _ => false,
            };
            if !same {
                d.push(CowTileDelta {
                    layer_id: lid.clone(),
                    coord,
                    kind: TileKind::Raster,
                    before: b,
                    after: a,
                    remote_epoch: layer.grid.remote_epochs.get(&coord).copied().unwrap_or(0),
                });
            }
        }
        d
    };

    let modified = !deltas.is_empty();
    if modified {
        let (action_type, label) = image_op_history_meta(op);
        doc.record_stroke_deltas(&lid, action_type, label, deltas, None, None);
    }

    Ok(FilterApplyResult {
        modified,
        layer_id: lid,
        dirty_rect: work_rect,
    })
}

/// Computes a 256-bin RGB + luminance histogram directly from a layer's sparse tiles (<2 ms!).
pub fn compute_layer_histogram(
    doc: &Document,
    layer_id: Option<&str>,
    scratch: Option<&dyn ScratchBackend>,
) -> Result<LayerHistogram, String> {
    compute_layer_histogram_for_target(doc, layer_id, false, scratch)
}

/// Computes a 256-bin histogram for either a layer's raster tiles (`target_mask = false`) or its
/// 8-bit Layer Mask (`target_mask = true`, accounting for `mask_default_value` and active selection).
pub fn compute_layer_histogram_for_target(
    doc: &Document,
    layer_id: Option<&str>,
    target_mask: bool,
    scratch: Option<&dyn ScratchBackend>,
) -> Result<LayerHistogram, String> {
    let lid = layer_id
        .map(str::to_string)
        .or_else(|| doc.active_layer_id.clone())
        .ok_or_else(|| "No active layer for histogram".to_string())?;
    let layer = doc
        .layer(&lid)
        .ok_or_else(|| format!("Layer not found: {lid}"))?;

    if target_mask {
        let mut bins = vec![0u32; 256];
        let mut total_opaque_pixels = 0u64;
        if layer.grid.has_mask {
            let doc_rect = RectI32::new(0, 0, doc.dimensions.width, doc.dimensions.height);
            let bounds = doc
                .selection
                .as_ref()
                .filter(|s| !s.is_empty())
                .map_or(doc_rect, |s| s.bounds.intersect(doc_rect));
            if !bounds.is_empty() {
                let mask = layer.grid.read_mask8_rect(bounds, scratch)?;
                let sel_mask = doc
                    .selection
                    .as_ref()
                    .filter(|s| !s.is_empty())
                    .map(|s| s.read_rect(bounds));
                if let Some(sm) = sel_mask {
                    for (&v, &m) in mask.iter().zip(sm.iter()) {
                        if m > 0 {
                            bins[v as usize] = bins[v as usize].saturating_add(1);
                            total_opaque_pixels += 1;
                        }
                    }
                } else {
                    for &v in &mask {
                        bins[v as usize] = bins[v as usize].saturating_add(1);
                    }
                    total_opaque_pixels = mask.len() as u64;
                }
            }
        }
        return Ok(LayerHistogram {
            rgb: bins.clone(),
            r: bins.clone(),
            g: bins.clone(),
            b: bins,
            total_opaque_pixels,
        });
    }

    let mut rgb = vec![0u32; 256];
    let mut r = vec![0u32; 256];
    let mut g = vec![0u32; 256];
    let mut b = vec![0u32; 256];
    let mut total_opaque_pixels = 0u64;

    for tile in layer.grid.tiles.values() {
        match &tile.storage {
            crate::tiles::TileStorage::SolidColor { rgba8: c, .. } => {
                if c[3] > 0 {
                    let cnt = (crate::tiles::TILE_SIZE * crate::tiles::TILE_SIZE) as u32;
                    let lum = (c[0] as f32 * 0.299 + c[1] as f32 * 0.587 + c[2] as f32 * 0.114)
                        .round()
                        .clamp(0.0, 255.0) as usize;
                    rgb[lum] += cnt;
                    r[c[0] as usize] += cnt;
                    g[c[1] as usize] += cnt;
                    b[c[2] as usize] += cnt;
                    total_opaque_pixels += cnt as u64;
                }
            }
            _ => {
                if let Ok(rgba) = tile.to_rgba8(scratch, false) {
                    for px in rgba.as_chunks::<4>().0 {
                        if px[3] > 0 {
                            let lum =
                                (px[0] as f32 * 0.299 + px[1] as f32 * 0.587 + px[2] as f32 * 0.114)
                                    .round()
                                    .clamp(0.0, 255.0) as usize;
                            rgb[lum] += 1;
                            r[px[0] as usize] += 1;
                            g[px[1] as usize] += 1;
                            b[px[2] as usize] += 1;
                            total_opaque_pixels += 1;
                        }
                    }
                }
            }
        }
    }

    Ok(LayerHistogram {
        rgb,
        r,
        g,
        b,
        total_opaque_pixels,
    })
}

#[cfg(test)]
mod mask_filter_tests {
    use super::*;
    use crate::document::{CanvasColorMode, CanvasDimensions, LayerNode, LayerNodeMeta, LayerType};
    use crate::selection::{select_rect, SelectionCombineMode};
    use crate::tiles::TileFormat;

    fn make_masked_doc(w: u32, h: u32, layer_type: LayerType, default_mask: u8) -> Document {
        let mut doc = Document::new_blank(
            "mask-filter-test",
            "Test",
            CanvasDimensions {
                width: w,
                height: h,
                dpi: 72,
            },
            CanvasColorMode::Color,
            "#ffffff",
            60.0,
            50,
        );
        doc.layers.clear();
        let mut meta = match layer_type {
            LayerType::Folder => LayerNodeMeta::new_folder("target", "Folder"),
            _ => {
                let mut m = LayerNodeMeta::new_raster("target", "Target");
                m.layer_type = layer_type;
                m
            }
        };
        meta.has_mask = true;
        meta.mask_enabled = Some(true);
        meta.mask_linked = Some(true);
        let mut node = LayerNode::new(meta, TileFormat::Color32Bit);
        node.grid.init_mask(default_mask);
        if layer_type.has_tiles() {
            let red = [200u8, 40, 20, 255].repeat((w * h) as usize);
            node.grid
                .write_rgba8_rect(&red, RectI32::new(0, 0, w, h), 128, None)
                .unwrap();
        }
        doc.layers.push(node);
        doc.active_layer_id = Some("target".to_string());
        doc
    }

    fn all_filter_and_tonal_ops() -> Vec<ImageOpSpec> {
        vec![
            ImageOpSpec::Filter {
                filter: FilterSpec::GaussianBlur { radius: 4.0 },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::MotionBlur {
                    distance: 6.0,
                    angle: 45.0,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::UnsharpMask {
                    amount: 150.0,
                    radius: 2.0,
                    threshold: 0,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::FilmGrain {
                    intensity: 40.0,
                    size: 1.5,
                    monochrome: true,
                    seed: 7,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::FilmGrain {
                    intensity: 40.0,
                    size: 2.0,
                    monochrome: false,
                    seed: 13,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::Sharpen { strength: 80.0 },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::HslAdjust {
                    model: HueColorModel::Hsl,
                    colorize: false,
                    master: HueRangeAdjust {
                        hue: 30.0,
                        saturation: 20.0,
                        lightness: 15.0,
                    },
                    ranges: vec![HueRangeAdjust::default(); 6],
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::HslAdjust {
                    model: HueColorModel::Hsv,
                    colorize: true,
                    master: HueRangeAdjust {
                        hue: 180.0,
                        saturation: 50.0,
                        lightness: -10.0,
                    },
                    ranges: vec![],
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::Desaturate {
                    method: DesaturateMethod::Luminosity,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::AutoContrast {
                    clip: 0.5,
                    per_channel: false,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::ColorToAlpha {
                    color: "#ffffff".to_string(),
                    tolerance: 10.0,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::Halftone {
                    mode: HalftoneMode::Mono,
                    pattern: HalftonePattern::Dot,
                    size: 6.0,
                    angle: 45.0,
                    ink_color: "#000000".to_string(),
                    transparent: false,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::Halftone {
                    mode: HalftoneMode::Color,
                    pattern: HalftonePattern::Line,
                    size: 6.0,
                    angle: 30.0,
                    ink_color: "#000000".to_string(),
                    transparent: true,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::Halftone {
                    mode: HalftoneMode::Cmyk,
                    pattern: HalftonePattern::Diamond,
                    size: 8.0,
                    angle: 15.0,
                    ink_color: "#000000".to_string(),
                    transparent: false,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::OilPaint {
                    radius: 3,
                    detail: 16,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::Pixelize { size: 4 },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::ReduceColors {
                    colors: 4,
                    dither: false,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::ReduceColors {
                    colors: 4,
                    dither: true,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::EdgeDetect {
                    strength: 100.0,
                    output: EdgeOutput::DarkLines,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::EdgeDetect {
                    strength: 100.0,
                    output: EdgeOutput::LightLines,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::EdgeDetect {
                    strength: 100.0,
                    output: EdgeOutput::TransparentLines,
                },
            },
            ImageOpSpec::Filter {
                filter: FilterSpec::Emboss {
                    angle: 135.0,
                    height: 2.0,
                    amount: 100.0,
                    keep_color: false,
                },
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::BrightnessContrast {
                    brightness: 20.0,
                    contrast: 25.0,
                },
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::Binarization { threshold: 128 },
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::HueSaturation {
                    hue: 0.0,
                    saturation: 0.0,
                    luminosity: -20.0,
                },
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::Posterization { levels: 4 },
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::LevelCorrection {
                    in_black: 10,
                    in_white: 240,
                    gamma: 1.2,
                    out_black: 0,
                    out_white: 255,
                    channel: LevelChannel::Rgb,
                },
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::ReverseGradient,
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::Curves {
                    rgb: vec![
                        CurvePoint { x: 0.0, y: 0.0 },
                        CurvePoint { x: 128.0, y: 180.0 },
                        CurvePoint { x: 255.0, y: 255.0 },
                    ],
                    r: vec![],
                    g: vec![],
                    b: vec![],
                },
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::GradientMap {
                    stops: vec![
                        GradientMapStop {
                            position: 0.0,
                            color: "#224488".to_string(),
                        },
                        GradientMapStop {
                            position: 1.0,
                            color: "#ffeeaa".to_string(),
                        },
                    ],
                    smooth: true,
                },
            },
            ImageOpSpec::Tonal {
                tonal: TonalSpec::ColorBalance {
                    shadows: [10.0, -5.0, 0.0],
                    midtones: [0.0, 15.0, -10.0],
                    highlights: [-10.0, 0.0, 10.0],
                    preserve_luminosity: false,
                },
            },
        ]
    }

    #[test]
    fn exhaustive_crash_safety_all_filters_and_tonals_on_masks() {
        let ops = all_filter_and_tonal_ops();
        let cases: Vec<(u32, u32, u8, bool)> = vec![
            (1, 1, 0, false),
            (1, 1, 255, false),
            (16, 16, 0, false),
            (16, 16, 255, false),
            (16, 16, 128, false),
            (32, 32, 0, true), // patterned mask
        ];
        for (w, h, default_v, patterned) in cases {
            for op in &ops {
                let mut doc = make_masked_doc(w, h, LayerType::Raster, default_v);
                if patterned {
                    let mut pat = vec![0u8; (w * h) as usize];
                    for y in 0..h as usize {
                        for x in 0..w as usize {
                            pat[y * w as usize + x] = if x < (w as usize) / 2 { 255 } else { 64 };
                        }
                    }
                    doc.layer_mut("target")
                        .unwrap()
                        .grid
                        .write_mask8_rect(&pat, RectI32::new(0, 0, w, h), None)
                        .unwrap();
                }
                let before_raster = doc
                    .layer("target")
                    .unwrap()
                    .grid
                    .read_rgba8_rect(RectI32::new(0, 0, w, h), false, None)
                    .unwrap();

                let res =
                    apply_image_op_to_document_for_target(&mut doc, Some("target"), op, true, None)
                        .unwrap_or_else(|e| panic!("op {op:?} failed on {w}x{h} default={default_v}: {e}"));
                assert_eq!(res.layer_id, "target");

                // Raster pixels must NEVER be touched by mask filters!
                let after_raster = doc
                    .layer("target")
                    .unwrap()
                    .grid
                    .read_rgba8_rect(RectI32::new(0, 0, w, h), false, None)
                    .unwrap();
                assert_eq!(
                    before_raster, after_raster,
                    "Mask filter {op:?} mutated raster tiles!"
                );
            }
        }
    }

    #[test]
    fn mask_filters_work_on_non_raster_layers_and_uniform_masks_with_cow_undo() {
        for layer_type in [
            LayerType::Folder,
            LayerType::Vector,
            LayerType::Text,
            LayerType::Adjustment,
        ] {
            let mut doc = make_masked_doc(32, 32, layer_type, 255);
            // Untouched uniform Reveal-All mask (mask_tiles is empty)
            assert!(doc.layer("target").unwrap().grid.mask_tiles.is_empty());

            let res = apply_image_op_to_document_for_target(
                &mut doc,
                Some("target"),
                &ImageOpSpec::Tonal {
                    tonal: TonalSpec::ReverseGradient,
                },
                true,
                None,
            )
            .unwrap();
            assert!(res.modified);
            let mask = doc
                .layer("target")
                .unwrap()
                .grid
                .read_mask8_rect(RectI32::new(0, 0, 32, 32), None)
                .unwrap();
            assert!(
                mask.iter().all(|&v| v == 0),
                "ReverseGradient on uniform 255 mask ({layer_type:?}) must invert entire canvas to 0"
            );

            // Undo must restore all 255s
            let undo_change = doc.undo();
            assert!(undo_change.changed_mask_layer_ids.contains("target"));
            let undone = doc
                .layer("target")
                .unwrap()
                .grid
                .read_mask8_rect(RectI32::new(0, 0, 32, 32), None)
                .unwrap();
            assert!(undone.iter().all(|&v| v == 255));

            // Redo must re-apply 0s
            let redo_change = doc.redo();
            assert!(redo_change.changed_mask_layer_ids.contains("target"));
            let redone = doc
                .layer("target")
                .unwrap()
                .grid
                .read_mask8_rect(RectI32::new(0, 0, 32, 32), None)
                .unwrap();
            assert!(redone.iter().all(|&v| v == 0));
        }
    }

    #[test]
    fn mask_filters_respect_selection_ignore_alpha_lock_and_color_to_alpha_hides_key() {
        let mut doc = make_masked_doc(32, 32, LayerType::Raster, 0);
        doc.layer_mut("target").unwrap().meta.alpha_locked = Some(true);
        // Left half white (255), right half black (0)
        let mut pat = vec![0u8; 32 * 32];
        for y in 0..32 {
            for x in 0..16 {
                pat[y * 32 + x] = 255;
            }
        }
        doc.layer_mut("target")
            .unwrap()
            .grid
            .write_mask8_rect(&pat, RectI32::new(0, 0, 32, 32), None)
            .unwrap();

        // Select only top half (y in 0..16)
        select_rect(
            &mut doc,
            RectI32::new(0, 0, 32, 16),
            SelectionCombineMode::Replace,
        );

        // Color to Alpha removing white (#ffffff) turns white -> 0 (hidden) and keeps black -> 255
        let res = apply_image_op_to_document_for_target(
            &mut doc,
            Some("target"),
            &ImageOpSpec::Filter {
                filter: FilterSpec::ColorToAlpha {
                    color: "#ffffff".to_string(),
                    tolerance: 0.0,
                },
            },
            true,
            None,
        )
        .unwrap();
        assert!(res.modified);

        let mask = doc
            .layer("target")
            .unwrap()
            .grid
            .read_mask8_rect(RectI32::new(0, 0, 32, 32), None)
            .unwrap();
        // Inside selection: top-left (was 255) -> 0; top-right (was 0) -> 255
        assert_eq!(mask[4 * 32 + 4], 0);
        assert_eq!(mask[4 * 32 + 24], 255);
        // Outside selection: bottom-left still 255, bottom-right still 0
        assert_eq!(mask[24 * 32 + 4], 255);
        assert_eq!(mask[24 * 32 + 24], 0);
    }

    #[test]
    fn mask_filters_block_locked_layers_locked_groups_and_disabled_masks() {
        let op = ImageOpSpec::Tonal {
            tonal: TonalSpec::ReverseGradient,
        };

        // 1. Directly locked layer
        let mut locked_doc = make_masked_doc(16, 16, LayerType::Raster, 255);
        locked_doc.layer_mut("target").unwrap().meta.locked = true;
        assert!(
            apply_image_op_to_document_for_target(&mut locked_doc, Some("target"), &op, true, None)
                .is_err()
        );

        // 2. Child inside locked parent folder
        let mut group_doc = make_masked_doc(16, 16, LayerType::Raster, 255);
        let mut folder_meta = LayerNodeMeta::new_folder("grp", "Locked Group");
        folder_meta.locked = true;
        group_doc
            .layers
            .insert(0, LayerNode::new(folder_meta, TileFormat::Color32Bit));
        group_doc.layer_mut("target").unwrap().meta.parent_id = Some("grp".to_string());
        assert!(
            apply_image_op_to_document_for_target(&mut group_doc, Some("target"), &op, true, None)
                .is_err()
        );

        // 3. Disabled layer mask
        let mut disabled_doc = make_masked_doc(16, 16, LayerType::Raster, 255);
        disabled_doc.layer_mut("target").unwrap().meta.mask_enabled = Some(false);
        assert!(
            apply_image_op_to_document_for_target(
                &mut disabled_doc,
                Some("target"),
                &op,
                true,
                None
            )
            .is_err()
        );
    }

    #[test]
    fn mask_histogram_and_collab_diff_report_mask_data_only() {
        let mut doc = make_masked_doc(16, 16, LayerType::Raster, 200);
        // Paint half the mask with 50
        doc.layer_mut("target")
            .unwrap()
            .grid
            .write_mask8_rect(&vec![50u8; 8 * 16], RectI32::new(0, 0, 8, 16), None)
            .unwrap();

        let hist = compute_layer_histogram_for_target(&doc, Some("target"), true, None).unwrap();
        assert_eq!(hist.total_opaque_pixels, 256);
        assert_eq!(hist.rgb[50], 128);
        assert_eq!(hist.rgb[200], 128);
        assert_eq!(hist.r[50], 128);

        // Collab probe & diff should report changed_mask_layer_ids only
        let probe = crate::collab::probe_layer_pixels(&doc, Some(&["target".to_string()]));
        let res = apply_image_op_to_document_for_target(
            &mut doc,
            Some("target"),
            &ImageOpSpec::Filter {
                filter: FilterSpec::GaussianBlur { radius: 2.0 },
            },
            true,
            None,
        )
        .unwrap();
        assert!(res.modified);
        let diff = crate::collab::diff_layer_pixels(&doc, &probe, None);
        assert_eq!(diff.changed_mask_layer_ids, vec!["target".to_string()]);
        assert!(diff.changed_tiles.is_empty());
    }
}
