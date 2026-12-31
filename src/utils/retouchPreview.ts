import type { RetouchMode } from '../types/editor';

export type PreviewRgb = readonly [number, number, number];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const luminance = ([r, g, b]: PreviewRgb) => r * 0.299 + g * 0.587 + b * 0.114;

/**
 * RGBA pixels of a stroke that shows what a Retouch mode does, for a list with brush previews.
 * It has the two colors those previews get from the theme. Sizes are in CSS px, `scale` is the
 * number of device px in each.
 */
export function renderRetouchPreview(
  mode: RetouchMode,
  { width, height, scale, ink, secondary }: {
    width: number;
    height: number;
    scale: number;
    ink: PreviewRgb;
    secondary: PreviewRgb;
  }
): Uint8ClampedArray<ArrayBuffer> {
  const isInkLight = luminance(ink) >= luminance(secondary);
  const [dark, light] = isInkLight ? [secondary, ink] : [ink, secondary];
  const inkTone = isInkLight ? 1 : 0;

  /** How much a point is inside a curved stroke with thin ends; `soft` blurs its edge. */
  const strokeAt = (x: number, y: number, from: number, to: number, soft = 1) => {
    const t = (x - from) / (to - from);
    if (t <= 0 || t >= 1) return 0;
    const half = height * 0.27 * Math.sin(Math.PI * t) ** 0.6;
    const center = height / 2 - Math.sin(t * Math.PI * 2) * height * 0.17;
    return clamp01((half - Math.abs(y - center)) / soft + 0.5) * clamp01(half);
  };

  /** Tone from dark (0) to light (1), and alpha. */
  const pointAt = (x: number, y: number): readonly [number, number] => {
    const t = x / width;
    const stroke = strokeAt(x, y, 2, width - 2);
    switch (mode) {
      case 'smudge': {
        // Bristles drag the dark side into the light one, each a different way
        const bristle = Math.sin(Math.floor(y * 1.5) * 12.9) * 0.14;
        return [(t - 0.45 + bristle) * 3, stroke];
      }
      case 'blur':
        return [inkTone, strokeAt(x, y, 2, width - 2, 1 + clamp01((t - 0.3) * 2) * height * 0.5)];
      case 'dodge':
        return [(t - 0.25) * 2, stroke];
      case 'burn':
        return [1 - (t - 0.25) * 2, stroke];
      case 'sponge': {
        // Pores of a sponge
        const row = Math.round(y / 3.5);
        const px = x + (row % 2) * 3.5;
        const pore = 1.9 - Math.hypot(px - Math.round(px / 7) * 7, y - row * 3.5);
        return [inkTone ? 1 - clamp01(pore) : pore, stroke];
      }
      case 'clone-stamp': {
        // A stroke and its copy
        const gap = width / 2;
        const isCopy = x >= gap;
        const from = isCopy ? gap + 1 : 2;
        return [isCopy ? 1 - inkTone : inkTone, strokeAt(x, y, from, from + gap - 3)];
      }
      case 'heal': {
        // Scratches, gone where the brush passed
        const scratch = Math.abs(((x + y * 0.7) % 9) - 4.5);
        return [inkTone, stroke * (1 - clamp01(1.6 - scratch) * clamp01((0.5 - t) * width))];
      }
    }
  };

  const columns = width * scale;
  const rows = height * scale;
  const pixels = new Uint8ClampedArray(columns * rows * 4);
  for (let py = 0, i = 0; py < rows; py++) {
    for (let px = 0; px < columns; px++, i += 4) {
      const [tone, alpha] = pointAt((px + 0.5) / scale, (py + 0.5) / scale);
      for (let k = 0; k < 3; k++) pixels[i + k] = dark[k] + (light[k] - dark[k]) * clamp01(tone);
      pixels[i + 3] = alpha * 255;
    }
  }
  return pixels;
}
