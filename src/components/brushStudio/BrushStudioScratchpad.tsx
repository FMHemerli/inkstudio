import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { Eraser, Droplets, Sun, Moon, Square, Radio, Spline } from '../../icons';
import type { BrushSettings } from '../../types/editor';
import { useUiStore } from '../../stores';
import { IconButton, SegmentedControl } from '../ui';
import {
  cleanNativeDirtyBrush,
  isNativeCanvasActive,
  renderNativeScratchpadPreview,
} from '../../utils/nativeEngineBridge';
import { WintabPen } from '../../utils/nativeTabletInput';
import {
  buildDefaultSampleStroke,
  RecordedScratchpadStroke,
  renderScratchpadStrokes2D,
  ScratchpadSamplePoint,
  toNativeScratchpadStrokes,
} from '../../utils/scratchpadRenderer';
import { useI18n } from '../../i18n';
import { useLengthFormat } from '../../utils/lengthUnit';

type ScratchpadBg = 'dark' | 'gray' | 'white';

/** Sheet size until the real one is measured */
const SCRATCHPAD_W = 560;
const SCRATCHPAD_H = 440;
/** Longest side the native renderer draws */
const SCRATCHPAD_MAX_SIDE = 2048;
const MAX_RECORDED_STROKES = 24;

const BG_COLORS: Record<ScratchpadBg, string> = {
  dark: '#18181b',
  gray: '#525252',
  white: '#f6f4ef',
};

const BG_LABELS: Record<ScratchpadBg, string> = {
  dark: 'Dark',
  gray: 'Mid-Grey',
  white: 'Paper White',
};

const QUICK_SWATCHES = [
  { label: 'Sumi Ink', hex: '#18181b' },
  { label: 'Prussian Blue', hex: '#1d4ed8' },
  { label: 'Vermilion Red', hex: '#dc2626' },
  { label: 'Cadmium Yellow', hex: '#facc15' },
  { label: 'Ultramarine Violet', hex: '#6d28d9' },
];

export interface BrushStudioScratchpadProps {
  brushSettings: BrushSettings;
  onPatchSettings?: (patch: Partial<BrushSettings>) => void;
  onLivePressureChange?: (rawPressure: number | null) => void;
}

interface DrawSession {
  pointerId: number;
  stroke: RecordedScratchpadStroke;
  /** Looks like a mouse and has shown no pen pressure so far */
  isMouse: boolean;
  /** Set while the first sample of a WinTab pen is on its way */
  penReady: Promise<void> | null;
}

/** Largest brush that still shows something on the small sheet */
const MAX_SHOWN_SIZE = 220;

export const BrushStudioScratchpad: React.FC<BrushStudioScratchpadProps> = ({
  brushSettings,
  onPatchSettings,
  onLivePressureChange,
}) => {
  const { t, tc } = useI18n();
  const length = useLengthFormat();
  const globalPressureCurve = useUiStore((s) => s.appSettings.pressureCurve);
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [bgMode, setBgMode] = useState<ScratchpadBg>('white');
  const [testColor, setTestColor] = useState<string>(brushSettings.color || '#1d4ed8');
  const [useActiveColor, setUseActiveColor] = useState<boolean>(true);
  const [livePreview, setLivePreview] = useState<boolean>(true);
  const [showSampleStroke, setShowSampleStroke] = useState<boolean>(false);
  const [strokeCount, setStrokeCount] = useState<number>(0);
  const [renderRevision, setRenderRevision] = useState<number>(0);

  const shownBrush = useMemo(
    () => (brushSettings.size > MAX_SHOWN_SIZE ? { ...brushSettings, size: MAX_SHOWN_SIZE } : brushSettings),
    [brushSettings]
  );
  const activeColor = useActiveColor ? brushSettings.color || '#1d4ed8' : testColor;

  const strokesRef = useRef<RecordedScratchpadStroke[]>([]);
  const showSampleStrokeRef = useRef<boolean>(false);
  const nextStrokeIdRef = useRef<number>(1);
  const renderTokenRef = useRef<number>(0);
  const clearGenRef = useRef<number>(0);
  const lastPaintedTokenRef = useRef<number>(0);
  const gpuInFlightRef = useRef<boolean>(false);
  const gpuPendingRef = useRef<{
    token: number;
    clearGen: number;
    bs: BrushSettings;
    color: string;
    strokes: RecordedScratchpadStroke[];
  } | null>(null);

  const sessionRef = useRef<DrawSession | null>(null);
  const penRef = useRef<WintabPen | null>(null);
  const draftBusyRef = useRef<boolean>(false);
  const draftAgainRef = useRef<boolean>(false);

  // A tablet without Windows Ink reaches the page as a mouse, its pressure comes separately
  useEffect(() => {
    const pen = new WintabPen();
    penRef.current = pen;
    pen.start();
    return () => {
      pen.stop();
      penRef.current = null;
    };
  }, []);

  const paintRgbaToBase = useCallback((rgba: Uint8ClampedArray<ArrayBuffer>, w: number, h: number) => {
    const base = baseCanvasRef.current;
    if (!base) return;
    const bCtx = base.getContext('2d');
    if (!bCtx) return;
    if (typeof ImageData !== 'undefined') {
      const imgData = new ImageData(rgba, w, h);
      if (w === base.width && h === base.height) {
        bCtx.clearRect(0, 0, base.width, base.height);
        bCtx.putImageData(imgData, 0, 0);
      } else {
        const tmp = document.createElement('canvas');
        tmp.width = w;
        tmp.height = h;
        tmp.getContext('2d')?.putImageData(imgData, 0, 0);
        bCtx.clearRect(0, 0, base.width, base.height);
        // The sheet was resized while this picture was rendered: never stretch it
        bCtx.drawImage(tmp, 0, 0);
      }
    }
  }, []);

  const clearDraftIfIdle = useCallback(() => {
    if (sessionRef.current) return;
    const draft = draftCanvasRef.current;
    draft?.getContext('2d')?.clearRect(0, 0, draft.width, draft.height);
  }, []);

  const dispatchGpuRender = useCallback(
    (
      token: number,
      clearGen: number,
      bs: BrushSettings,
      color: string,
      strokes: RecordedScratchpadStroke[]
    ) => {
      if (gpuInFlightRef.current) {
        gpuPendingRef.current = { token, clearGen, bs, color, strokes };
        return;
      }
      gpuInFlightRef.current = true;
      const nativeStrokes = toNativeScratchpadStrokes(strokes, color);
      void renderNativeScratchpadPreview(
        'brush',
        bs,
        color,
        bs.secondaryColor || '#ffffff',
        nativeStrokes,
        baseCanvasRef.current?.width ?? SCRATCHPAD_W,
        baseCanvasRef.current?.height ?? SCRATCHPAD_H,
        SCRATCHPAD_MAX_SIDE
      )
        .then((img) => {
          const isCleared = strokesRef.current.length === 0 && !showSampleStrokeRef.current;
          if (isCleared || clearGen !== clearGenRef.current || token <= lastPaintedTokenRef.current) {
            return;
          }
          lastPaintedTokenRef.current = token;
          if (img) {
            paintRgbaToBase(img.rgba, img.width, img.height);
            clearDraftIfIdle();
          } else {
            // Native renderer unavailable — fall back cleanly to 2D canvas replay
            const base = baseCanvasRef.current;
            const bCtx = base?.getContext('2d');
            if (base && bCtx) {
              renderScratchpadStrokes2D(
                bCtx,
                base.width,
                base.height,
                strokes,
                bs,
                color,
                globalPressureCurve
              );
              clearDraftIfIdle();
            }
          }
        })
        .finally(() => {
          gpuInFlightRef.current = false;
          const pending = gpuPendingRef.current;
          if (pending) {
            gpuPendingRef.current = null;
            if (pending.clearGen === clearGenRef.current) {
              dispatchGpuRender(
                pending.token,
                pending.clearGen,
                pending.bs,
                pending.color,
                pending.strokes
              );
            }
          }
        });
    },
    [clearDraftIfIdle, globalPressureCurve, paintRgbaToBase]
  );

  // The canvases follow the size of the sheet, so dabs keep their proportions in any window
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet || typeof ResizeObserver === 'undefined') return undefined;
    const fit = () => {
      const base = baseCanvasRef.current;
      const draft = draftCanvasRef.current;
      const { clientWidth, clientHeight } = sheet;
      if (!base || !draft || clientWidth < 1 || clientHeight < 1) return;
      const k = Math.min(1, SCRATCHPAD_MAX_SIDE / Math.max(clientWidth, clientHeight));
      const w = Math.max(32, Math.round(clientWidth * k));
      const h = Math.max(32, Math.round(clientHeight * k));
      if (base.width === w && base.height === h) return;
      // Resizing a canvas clears it: keep the picture, strokes frozen with Live off have no other copy
      const kept = document.createElement('canvas');
      kept.width = base.width;
      kept.height = base.height;
      kept.getContext('2d')?.drawImage(base, 0, 0);
      base.width = w;
      base.height = h;
      base.getContext('2d')?.drawImage(kept, 0, 0);
      draft.width = w;
      draft.height = h;
      setRenderRevision((r) => r + 1);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, []);

  // Re-render once custom tip / paper texture / dual tip images finish async browser decode
  useEffect(() => {
    const imgs = [
      brushSettings.customTipImage,
      brushSettings.paperTextureImage,
      brushSettings.dualBrushConfig?.tipImage,
    ];
    const cleanups: Array<() => void> = [];
    const onLoad = () => setRenderRevision((r) => r + 1);
    for (const img of imgs) {
      if (!img || (img.complete && (img.naturalWidth || img.width) > 0)) continue;
      if (typeof img.addEventListener === 'function') {
        img.addEventListener('load', onLoad, { once: true });
        cleanups.push(() => img.removeEventListener('load', onLoad));
      }
    }
    if (cleanups.length === 0) return undefined;
    return () => {
      for (const fn of cleanups) fn();
    };
  }, [
    brushSettings.customTipImage,
    brushSettings.paperTextureImage,
    brushSettings.dualBrushConfig?.tipImage,
  ]);

  // Live re-render whenever brushSettings, activeColor, recorded strokes, or sample state changes
  useEffect(() => {
    const base = baseCanvasRef.current;
    if (!base) return;
    const bCtx = base.getContext('2d');
    if (!bCtx) return;

    const userStrokes = strokesRef.current;
    const strokesToRender =
      userStrokes.length > 0
        ? userStrokes
        : showSampleStroke
          ? [buildDefaultSampleStroke(base.width, base.height, activeColor)]
          : [];

    if (strokesToRender.length === 0) {
      clearGenRef.current += 1;
      renderTokenRef.current += 1;
      lastPaintedTokenRef.current = renderTokenRef.current;
      gpuPendingRef.current = null;
      bCtx.clearRect(0, 0, base.width, base.height);
      return;
    }

    // When Live preview is toggled OFF, only re-render on explicit stroke additions / sample toggle,
    // leaving existing strokes frozen for side-by-side comparison.
    if (!livePreview && userStrokes.length > 0) {
      return;
    }

    const token = ++renderTokenRef.current;
    const clearGen = clearGenRef.current;
    if (isNativeCanvasActive()) {
      dispatchGpuRender(token, clearGen, shownBrush, activeColor, strokesToRender);
    } else {
      lastPaintedTokenRef.current = token;
      renderScratchpadStrokes2D(
        bCtx,
        base.width,
        base.height,
        strokesToRender,
        shownBrush,
        activeColor,
        globalPressureCurve
      );
      clearDraftIfIdle();
    }
  }, [
    shownBrush,
    activeColor,
    globalPressureCurve,
    livePreview,
    showSampleStroke,
    strokeCount,
    renderRevision,
    dispatchGpuRender,
    clearDraftIfIdle,
  ]);

  const clearScratchpad = useCallback(() => {
    clearGenRef.current += 1;
    renderTokenRef.current += 1;
    lastPaintedTokenRef.current = renderTokenRef.current;
    gpuPendingRef.current = null;
    strokesRef.current = [];
    showSampleStrokeRef.current = false;
    setStrokeCount(0);
    setShowSampleStroke(false);
    const base = baseCanvasRef.current;
    const draft = draftCanvasRef.current;
    base?.getContext('2d')?.clearRect(0, 0, base.width, base.height);
    draft?.getContext('2d')?.clearRect(0, 0, draft.width, draft.height);
  }, []);

  const restoreSampleStroke = useCallback(() => {
    clearGenRef.current += 1;
    renderTokenRef.current += 1;
    lastPaintedTokenRef.current = renderTokenRef.current;
    gpuPendingRef.current = null;
    strokesRef.current = [];
    showSampleStrokeRef.current = true;
    setStrokeCount(0);
    setShowSampleStroke(true);
    setRenderRevision((r) => r + 1);
  }, []);

  const extractSamplePoint = (
    e: PointerEvent | React.PointerEvent<HTMLCanvasElement>
  ): ScratchpadSamplePoint => {
    const canvas = draftCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    // The same as brushes do on the canvas
    const pressure =
      e.pointerType === 'mouse' ? 0.8 : Math.max(0.02, Math.min(1, e.pressure || 0.5));
    return {
      x,
      y,
      pressure,
      tiltX: e.tiltX ?? 0,
      tiltY: e.tiltY ?? 0,
      twist: e.twist ?? 0,
      timestampMs: e.timeStamp || performance.now(),
    };
  };

  /** One stroke with the real brush, or null without the native engine */
  const renderStrokeNative = (stroke: RecordedScratchpadStroke) =>
    renderNativeScratchpadPreview(
      'brush',
      shownBrush,
      activeColor,
      shownBrush.secondaryColor || '#ffffff',
      toNativeScratchpadStrokes([stroke], activeColor),
      draftCanvasRef.current?.width ?? SCRATCHPAD_W,
      draftCanvasRef.current?.height ?? SCRATCHPAD_H,
      SCRATCHPAD_MAX_SIDE
    );

  const paintDraft = (
    stroke: RecordedScratchpadStroke,
    img: Awaited<ReturnType<typeof renderStrokeNative>> = null
  ) => {
    const draft = draftCanvasRef.current;
    const dCtx = draft?.getContext('2d');
    if (!draft || !dCtx) return;
    if (img) {
      dCtx.clearRect(0, 0, draft.width, draft.height);
      dCtx.putImageData(new ImageData(img.rgba, img.width, img.height), 0, 0);
    } else {
      renderScratchpadStrokes2D(
        dCtx,
        draft.width,
        draft.height,
        [stroke],
        shownBrush,
        activeColor,
        globalPressureCurve
      );
    }
  };

  /** The engine draws the stroke under the pen too, so it doesn't change when the pen is lifted. */
  const repaintActiveDraft = () => {
    const s = sessionRef.current;
    if (!s || s.penReady) return;
    if (!isNativeCanvasActive()) {
      paintDraft(s.stroke);
      return;
    }
    if (draftBusyRef.current) {
      draftAgainRef.current = true;
      return;
    }
    draftBusyRef.current = true;
    draftAgainRef.current = false;
    void renderStrokeNative(s.stroke)
      .then((img) => {
        // The finished stroke is painted on the sheet itself
        if (sessionRef.current === s) paintDraft(s.stroke, img);
      })
      .finally(() => {
        draftBusyRef.current = false;
        if (draftAgainRef.current) repaintActiveDraft();
      });
  };

  /** Adds points to the stroke, with the pressure of the pen if it only looks like a mouse. */
  const addPoints = (s: DrawSession, points: ScratchpadSamplePoint[], pointerType: string) => {
    const strokePoints = s.stroke.points;
    const before = strokePoints[strokePoints.length - 1];
    strokePoints.push(...points);
    if (pointerType !== 'mouse') return;
    const pen = penRef.current?.contact;
    if (pen) {
      const { tiltX, tiltY, twist } = pen;
      const pressure = Math.max(0.02, Math.min(1, pen.pressure));
      if (s.isMouse) {
        // What came before the first sample
        s.isMouse = false;
        strokePoints.forEach((p) => Object.assign(p, { pressure, tiltX, tiltY, twist }));
      } else {
        points.forEach((p, i) => {
          const k = (i + 1) / points.length;
          Object.assign(p, {
            pressure: before.pressure + (pressure - before.pressure) * k,
            tiltX,
            tiltY,
            twist,
          });
        });
      }
    } else if (!s.isMouse) {
      // The tip has just left the tablet, or a sample is late
      const { pressure, tiltX, tiltY, twist } = before;
      points.forEach((p) => Object.assign(p, { pressure, tiltX, tiltY, twist }));
    }
  };

  const reportPressure = (s: DrawSession) => {
    onLivePressureChange?.(s.stroke.points[s.stroke.points.length - 1].pressure);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const draft = draftCanvasRef.current;
    if (!draft) return;

    try {
      draft.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture errors in tests
    }

    // Clear the starter sample stroke from base canvas the moment the user starts drawing
    if (strokesRef.current.length === 0 && showSampleStrokeRef.current) {
      showSampleStrokeRef.current = false;
      setShowSampleStroke(false);
      const base = baseCanvasRef.current;
      base?.getContext('2d')?.clearRect(0, 0, base.width, base.height);
    }

    const id = nextStrokeIdRef.current++;
    const isMouse = e.pointerType === 'mouse';
    const s: DrawSession = {
      pointerId: e.pointerId,
      stroke: {
        id,
        points: [extractSamplePoint(e)],
        color: activeColor,
        followActiveColor: useActiveColor,
        seed: ((id * 2654435761) ^ 0x2468ace1) >>> 0,
      },
      isMouse,
      penReady: null,
    };
    sessionRef.current = s;

    const pen = penRef.current;
    if (isMouse && pen?.isNear) {
      s.penReady = pen.firstContact().then(() => {
        s.penReady = null;
        addPoints(s, [], 'mouse');
        if (sessionRef.current !== s) return;
        reportPressure(s);
        repaintActiveDraft();
      });
      return;
    }
    reportPressure(s);
    repaintActiveDraft();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = sessionRef.current;
    if (!s || e.pointerId !== s.pointerId) return;

    const nativeEv = e.nativeEvent as PointerEvent | undefined;
    const coalesced =
      typeof nativeEv?.getCoalescedEvents === 'function' ? nativeEv.getCoalescedEvents() : [];
    const points = coalesced.length > 0 ? coalesced.map(extractSamplePoint) : [extractSamplePoint(e)];
    addPoints(s, points, e.pointerType);
    if (!s.penReady) reportPressure(s);
    repaintActiveDraft();
  };

  /** Live is off: the stroke goes onto the sheet once and stays as it is. */
  const bakeStroke = async (stroke: RecordedScratchpadStroke) => {
    const clearGen = clearGenRef.current;
    const img = isNativeCanvasActive() ? await renderStrokeNative(stroke) : null;
    const base = baseCanvasRef.current;
    const bCtx = base?.getContext('2d');
    if (!base || !bCtx || clearGen !== clearGenRef.current) return;
    const sheet = document.createElement('canvas');
    sheet.width = img?.width ?? base.width;
    sheet.height = img?.height ?? base.height;
    const sCtx = sheet.getContext('2d');
    if (!sCtx) return;
    if (img) {
      sCtx.putImageData(new ImageData(img.rgba, img.width, img.height), 0, 0);
    } else {
      renderScratchpadStrokes2D(
        sCtx,
        sheet.width,
        sheet.height,
        [stroke],
        shownBrush,
        activeColor,
        globalPressureCurve
      );
    }
    bCtx.drawImage(sheet, 0, 0);
    clearDraftIfIdle();
  };

  const commitStroke = (stroke: RecordedScratchpadStroke) => {
    strokesRef.current = [...strokesRef.current, stroke].slice(-MAX_RECORDED_STROKES);
    setStrokeCount(strokesRef.current.length);
    if (livePreview) setRenderRevision((r) => r + 1);
    else void bakeStroke(stroke);
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = sessionRef.current;
    if (!s || e.pointerId !== s.pointerId) return;
    onLivePressureChange?.(null);
    sessionRef.current = null;

    const draft = draftCanvasRef.current;
    if (draft?.hasPointerCapture?.(e.pointerId)) {
      try {
        draft.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }

    // A quick tap can end before its pressure is here
    if (s.penReady) void s.penReady.then(() => commitStroke(s.stroke));
    else commitStroke(s.stroke);
  };

  return (
    <div
      data-testid="brush-studio-scratchpad"
      className="flex flex-col h-full bg-ui-void"
    >
      {/* Compact Top Scratchpad Toolbar: Ink Swatches | Surface | Live & Sample | Clear */}
      <div className="px-2.5 py-1.5 border-b border-ui-subtle flex items-center justify-between gap-2 bg-ui-header shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setUseActiveColor(true)}
            title={t('Active foreground ink ({color})', {
              color: brushSettings.color || '#1d4ed8',
            })}
            aria-label={t('Use active foreground color')}
            aria-pressed={useActiveColor}
            className={`w-4 h-4 rounded-full border cursor-pointer transition-transform shrink-0 ${
              useActiveColor
                ? 'border-ui-strong scale-110 ring-1 ring-ui-accent ring-offset-1 ring-offset-ui-header'
                : 'border-ui-default hover:scale-105'
            }`}
            style={{ backgroundColor: brushSettings.color || '#1d4ed8' }}
          />
          <div className="w-px h-3.5 bg-ui-default mx-0.5 shrink-0" />
          {QUICK_SWATCHES.map((sw) => {
            const selected = !useActiveColor && testColor === sw.hex;
            const swLabel = t(sw.label);
            return (
              <button
                key={sw.hex}
                type="button"
                onClick={() => {
                  setUseActiveColor(false);
                  setTestColor(sw.hex);
                }}
                title={t('Test ink: {label}', { label: swLabel })}
                aria-label={t('Test ink: {label}', { label: swLabel })}
                aria-pressed={selected}
                className={`w-3.5 h-3.5 rounded-full border cursor-pointer transition-transform shrink-0 ${
                  selected
                    ? 'border-ui-strong scale-110 ring-1 ring-ui-accent ring-offset-1 ring-offset-ui-header'
                    : 'border-ui-default hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="scratchpad-live-toggle"
            aria-pressed={livePreview}
            onClick={() => setLivePreview((v) => !v)}
            title={
              livePreview
                ? t('Live Preview ON — edits update drawn strokes in real time')
                : t('Live Preview OFF — strokes stay frozen for comparison')
            }
            className={`h-6 px-2 rounded-ui-xs border text-[10px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
              livePreview
                ? 'bg-ui-accent-subtle border-ui-accent-border/50 text-ui-primary'
                : 'bg-ui-control border-ui-subtle text-ui-muted hover:text-ui-secondary'
            }`}
          >
            <Radio className={`w-2.5 h-2.5 ${livePreview ? 'text-ui-accent' : 'text-ui-muted'}`} />
            <span>{t('Live')}</span>
          </button>

          {strokeCount === 0 && !showSampleStroke && (
            <IconButton
              size="xs"
              variant="subtle"
              data-testid="scratchpad-sample-btn"
              onClick={restoreSampleStroke}
              title={t('Show Sample S-Curve Stroke')}
              icon={<Spline className="w-3 h-3" />}
              label={t('Sample')}
            />
          )}

          <SegmentedControl<ScratchpadBg>
            size="xs"
            aria-label={t('Scratchpad Surface')}
            data-testid="scratchpad-bg-switcher"
            value={bgMode}
            onChange={setBgMode}
            options={[
              {
                value: 'dark',
                label: tc('theme', 'Dark'),
                icon: <Moon className="w-2.5 h-2.5" />,
                title: t('Dark Studio Surface'),
              },
              {
                value: 'gray',
                label: t('Grey'),
                icon: <Square className="w-2.5 h-2.5" />,
                title: t('Mid-Grey Surface'),
              },
              {
                value: 'white',
                label: t('Paper'),
                icon: <Sun className="w-2.5 h-2.5" />,
                title: t('Paper White Surface'),
              },
            ]}
          />

          {brushSettings.naturalPaint?.autoClean === false && (
            <IconButton
              size="xs"
              variant="subtle"
              onClick={() => void cleanNativeDirtyBrush(brushSettings.preset)}
              title={t('Wash dirty pigment off bristles')}
              icon={<Droplets className="w-3 h-3 text-ui-accent" />}
              label={t('Clean')}
            />
          )}

          <IconButton
            size="xs"
            variant="subtle"
            onClick={clearScratchpad}
            title={t('Clear Scratchpad')}
            icon={<Eraser className="w-3 h-3" />}
            label={t('Clear')}
          />
        </div>
      </div>

      {/* Framed Interactive Dual-Canvas Live Painting Surface */}
      <div className="flex-1 min-h-0 p-2.5 bg-ui-void flex">
        <div
          ref={sheetRef}
          className="relative flex-1 rounded-ui-md border border-ui-default overflow-hidden select-none touch-none"
          style={{ backgroundColor: BG_COLORS[bgMode] }}
        >
          <canvas
            ref={baseCanvasRef}
            data-testid="scratchpad-base-canvas"
            width={SCRATCHPAD_W}
            height={SCRATCHPAD_H}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />
          <canvas
            ref={draftCanvasRef}
            data-testid="scratchpad-draft-canvas"
            width={SCRATCHPAD_W}
            height={SCRATCHPAD_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className="absolute inset-0 w-full h-full cursor-crosshair"
          />
        </div>
      </div>

      {/* Live Quick-Tune Bar (Size, Opacity, Flow) for instant visual feedback from any tab */}
      {onPatchSettings && (
        <div
          data-testid="scratchpad-quick-controls"
          className="px-3 py-1.5 bg-ui-panel border-t border-ui-subtle flex items-center gap-3 shrink-0 text-[10px]"
        >
          <label className="flex-1 flex items-center gap-2 min-w-0">
            <span className="text-ui-muted shrink-0">{t('Size')}</span>
            <input
              type="range"
              data-testid="scratchpad-size-slider"
              aria-label={t('Brush Size')}
              min={1}
              max={200}
              step={1}
              value={Math.round(Math.max(1, Math.min(200, brushSettings.size ?? 14)))}
              onChange={(e) => onPatchSettings({ size: Number(e.target.value) })}
              className="flex-1 min-w-0 accent-[var(--ui-accent)] h-1 cursor-pointer"
            />
            <span className="font-ui-mono tabular-nums text-ui-secondary w-9 text-right shrink-0">
              {length.format(length.roundPx(brushSettings.size ?? 14))}
            </span>
          </label>
          <div className="w-px h-3.5 bg-ui-subtle shrink-0" />
          <label className="w-28 flex items-center gap-1.5 shrink-0">
            <span className="text-ui-muted shrink-0">{t('Opacity')}</span>
            <input
              type="range"
              data-testid="scratchpad-opacity-slider"
              aria-label={t('Opacity')}
              min={1}
              max={100}
              step={1}
              value={Math.round(Math.max(1, Math.min(100, (brushSettings.opacity ?? 1) * 100)))}
              onChange={(e) => onPatchSettings({ opacity: Number(e.target.value) / 100 })}
              className="flex-1 min-w-0 accent-[var(--ui-accent)] h-1 cursor-pointer"
            />
            <span className="font-ui-mono tabular-nums text-ui-secondary w-7 text-right shrink-0">
              {Math.round((brushSettings.opacity ?? 1) * 100)}%
            </span>
          </label>
          <div className="w-px h-3.5 bg-ui-subtle shrink-0" />
          <label className="w-24 flex items-center gap-1.5 shrink-0">
            <span className="text-ui-muted shrink-0">{t('Flow')}</span>
            <input
              type="range"
              data-testid="scratchpad-flow-slider"
              aria-label={t('Flow')}
              min={5}
              max={100}
              step={1}
              value={Math.round(Math.max(5, Math.min(100, (brushSettings.flow ?? 1) * 100)))}
              onChange={(e) => onPatchSettings({ flow: Number(e.target.value) / 100 })}
              className="flex-1 min-w-0 accent-[var(--ui-accent)] h-1 cursor-pointer"
            />
            <span className="font-ui-mono tabular-nums text-ui-secondary w-7 text-right shrink-0">
              {Math.round((brushSettings.flow ?? 1) * 100)}%
            </span>
          </label>
        </div>
      )}

      {/* Clean Bottom Micro-Status Readout */}
      <div className="h-6 px-3 bg-ui-header border-t border-ui-subtle flex items-center justify-between gap-2 shrink-0 text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0 text-ui-muted">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full border border-ui-strong shrink-0"
            style={{ backgroundColor: activeColor }}
          />
          <span className="font-ui-mono uppercase text-ui-secondary shrink-0">
            {activeColor}
          </span>
          <span className="text-ui-disabled">·</span>
          <span className="truncate">
            {t('{surface} — Draw & overlap strokes', { surface: t(BG_LABELS[bgMode]) })}
          </span>
        </div>

        <div className="flex items-center gap-2 font-ui-mono tabular-nums text-ui-secondary shrink-0">
          <span title={t('Brush Size')}>{length.format(length.roundPx(brushSettings.size ?? 14))}</span>
          <span className="text-ui-disabled">·</span>
          <span title={t('Opacity')}>{Math.round((brushSettings.opacity ?? 1) * 100)}%</span>
          <span className="text-ui-disabled">·</span>
          <span title={t('Spacing')}>
            {t('{pct}% spc', { pct: Math.round((brushSettings.spacing ?? 0.06) * 100) })}
          </span>
        </div>
      </div>
    </div>
  );
};
