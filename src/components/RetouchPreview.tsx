import React, { useEffect, useRef, useState } from 'react';
import type { RetouchMode } from '../types/editor';
import { renderRetouchPreview, type PreviewRgb } from '../utils/retouchPreview';
import { observeBrushPreviewWidth, resolveCanvasStrokeColor } from './BrushPreview';

const SCALE = 2;

interface RetouchPreviewProps {
  mode: RetouchMode;
  strokeColor: string;
  secondaryColor: string;
  /** As in BrushPreview: without it the stroke is as wide as the row */
  width?: number;
  height: number;
  className?: string;
}

/** What a mode of Retouch does, in the place and the colors of the stroke preview of a brush. */
export const RetouchPreview: React.FC<RetouchPreviewProps> = React.memo(
  ({ mode, strokeColor, secondaryColor, width: fixedWidth, height, className = '' }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [measuredWidth, setMeasuredWidth] = useState(160);
    const width = Math.max(1, Math.round(fixedWidth ?? measuredWidth));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || fixedWidth || typeof ResizeObserver === 'undefined') return;
      return observeBrushPreviewWidth(canvas, setMeasuredWidth);
    }, [fixedWidth]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (typeof canvas?.getContext !== 'function') return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx || typeof ImageData === 'undefined') return;
      const rgb = (color: string): PreviewRgb => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = resolveCanvasStrokeColor(color, canvas);
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return [r, g, b];
      };
      const pixels = renderRetouchPreview(mode, {
        width,
        height,
        scale: SCALE,
        ink: rgb(strokeColor),
        secondary: rgb(secondaryColor),
      });
      ctx.putImageData(new ImageData(pixels, width * SCALE, height * SCALE), 0, 0);
    }, [mode, width, height, strokeColor, secondaryColor]);

    return (
      <canvas
        ref={canvasRef}
        width={width * SCALE}
        height={height * SCALE}
        aria-hidden="true"
        className={`block pointer-events-none ${className}`}
        style={{ width: fixedWidth ?? '100%', height }}
      />
    );
  }
);

RetouchPreview.displayName = 'RetouchPreview';
