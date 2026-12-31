export interface CursorPoint {
  x: number;
  y: number;
}

let lastCursor: CursorPoint | null = null;

/** Where the mouse or the pen is in the window; `null` before its first move. */
export function getCursorPosition(): CursorPoint | null {
  return lastCursor;
}

/** Remembers the position of the mouse and the pen; returns the function that stops it. */
export function trackCursorPosition(): () => void {
  const note = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') lastCursor = { x: e.clientX, y: e.clientY };
  };
  const options = { capture: true, passive: true };
  window.addEventListener('pointermove', note, options);
  window.addEventListener('pointerdown', note, options);
  return () => {
    window.removeEventListener('pointermove', note, options);
    window.removeEventListener('pointerdown', note, options);
    lastCursor = null;
  };
}

/** Top left corner of a window centered on the cursor and kept whole inside the viewport. */
export function centerOnCursor(
  cursor: CursorPoint,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  minY: number
): CursorPoint {
  const margin = 8;
  const fit = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  return {
    x: Math.round(fit(cursor.x - size.width / 2, margin, viewport.width - size.width - margin)),
    y: Math.round(fit(cursor.y - size.height / 2, minY, viewport.height - size.height - margin)),
  };
}
