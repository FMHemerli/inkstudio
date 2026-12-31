import { useEffect, useRef } from 'react';
import type React from 'react';
import { getActiveCssZoom } from '../../utils/interfaceScale';

/** How far the pointer goes before a press becomes a drag. A pen shakes more than a mouse. */
const DRAG_DISTANCE = { mouse: 6, pen: 9, touch: 10 } as const;
const LONG_PRESS_MS = 420;

export interface ItemReorderOptions<T extends string = string> {
  /** Puts the dragged item in front of `beforeId`, or last when that is null */
  onMove: (id: T, beforeId: T | null) => void;
  /** Right click or long press. `id` is null on an empty spot. */
  onMenu?: (id: T | null, x: number, y: number) => void;
  /** Positions are locked: the menu still opens, but nothing can be dragged */
  isLocked?: boolean;
}

interface ItemReorderProps {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onContextMenu: (e: React.MouseEvent<HTMLElement>) => void;
}

function getItems(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('[data-item-id]')];
}

interface DropSpot {
  beforeId: string | null;
  line: { left: number; top: number; width: number; height: number };
}

/** Finds the gap between items that is closest to the pointer. Works for rows, columns, and grids. */
export function findDropSpot(
  items: readonly { id: string; rect: DOMRect }[],
  x: number,
  y: number
): DropSpot | null {
  if (items.length === 0) return null;
  const isColumn = items.every(({ rect }) => Math.abs(rect.left - items[0].rect.left) < 4);
  let index = 0;
  let best = Infinity;
  items.forEach(({ rect }, i) => {
    const dx = Math.max(rect.left - x, 0, x - rect.right);
    const dy = Math.max(rect.top - y, 0, y - rect.bottom);
    const distance = dx * dx + dy * dy;
    if (distance < best) {
      best = distance;
      index = i;
    }
  });
  const { rect } = items[index];
  const isAfter = isColumn ? y > rect.top + rect.height / 2 : x > rect.left + rect.width / 2;
  const beforeId = isAfter ? (items[index + 1]?.id ?? null) : items[index].id;
  const line = isColumn
    ? { left: rect.left, top: (isAfter ? rect.bottom : rect.top) - 1, width: rect.width, height: 2 }
    : { left: (isAfter ? rect.right : rect.left) - 1, top: rect.top, width: 2, height: rect.height };
  return { beforeId, line };
}

/**
 * Lets people drag the items of a panel to another place and open a menu for them, with no edit
 * mode. Items are the elements with `data-item-id` inside the element that gets these props.
 * Mouse and pen drag at once. A finger has to rest first, so that swiping still scrolls.
 */
export function useItemReorder<T extends string = string>(
  options: ItemReorderOptions<T>
): ItemReorderProps {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const endRef = useRef<(() => void) | null>(null);
  /** A finger's long press also makes the system send `contextmenu`; it must not open twice */
  const ignoreMenuUntilRef = useRef(0);

  useEffect(() => () => endRef.current?.(), []);

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    endRef.current?.();
    if (e.button !== 0) return;
    const container = e.currentTarget;
    const target = e.target as HTMLElement;
    if (!container.contains(target)) return;
    const item = target.closest<HTMLElement>('[data-item-id]');
    const isTouch = e.pointerType === 'touch';
    if (!item && !isTouch) return;
    if (item && !container.contains(item)) return;

    const { pointerId, clientX: startX, clientY: startY } = e;
    const distance = DRAG_DISTANCE[isTouch ? 'touch' : e.pointerType === 'pen' ? 'pen' : 'mouse'];
    const id = (item?.dataset.itemId ?? null) as T | null;
    let isArmed = !isTouch;
    let isDragging = false;
    let beforeId: string | null | undefined;
    let line: HTMLDivElement | null = null;

    const swallowClick = () => {
      const stop = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener('click', stop, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', stop, true), 60);
    };

    const longPress = isTouch
      ? window.setTimeout(() => {
          isArmed = true;
          ignoreMenuUntilRef.current = Infinity;
          item?.setAttribute('data-item-held', 'true');
        }, LONG_PRESS_MS)
      : 0;

    const end = () => {
      window.clearTimeout(longPress);
      endRef.current = null;
      if (ignoreMenuUntilRef.current === Infinity) ignoreMenuUntilRef.current = Date.now() + 400;
      item?.removeAttribute('data-item-held');
      item?.removeAttribute('data-item-dragging');
      line?.remove();
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', handleKeyDown, true);
      container.removeEventListener('touchmove', handleTouchMove);
    };

    const showLine = (spot: DropSpot) => {
      if (!line) {
        line = document.createElement('div');
        line.className = 'ui-item-drop-line';
        document.body.appendChild(line);
      }
      const zoom = getActiveCssZoom();
      for (const key of ['left', 'top', 'width', 'height'] as const) {
        line.style[key] = `${spot.line[key] / zoom}px`;
      }
    };

    function handleMove(ev: PointerEvent) {
      if (ev.pointerId !== pointerId) return;
      if (!isDragging) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < distance) return;
        if (!isArmed || !item || optionsRef.current.isLocked) {
          end();
          return;
        }
        isDragging = true;
        item.setAttribute('data-item-dragging', 'true');
      }
      ev.preventDefault();
      const spot = findDropSpot(
        getItems(container).map((el) => ({
          id: el.dataset.itemId ?? '',
          rect: el.getBoundingClientRect(),
        })),
        ev.clientX,
        ev.clientY
      );
      if (!spot) return;
      beforeId = spot.beforeId;
      showLine(spot);
    }

    function handleUp(ev: PointerEvent) {
      if (ev.pointerId !== pointerId) return;
      const wasHeld = isTouch && isArmed;
      end();
      if (isDragging) {
        swallowClick();
        if (id !== null && beforeId !== undefined && beforeId !== id) {
          optionsRef.current.onMove(id, beforeId as T | null);
        }
      } else if (wasHeld) {
        swallowClick();
        optionsRef.current.onMenu?.(id, ev.clientX, ev.clientY);
      }
    }

    function handleKeyDown(ev: KeyboardEvent) {
      if (ev.key !== 'Escape' || !isDragging) return;
      ev.preventDefault();
      ev.stopPropagation();
      end();
      swallowClick();
    }

    function handleTouchMove(ev: TouchEvent) {
      if (isArmed && ev.cancelable) ev.preventDefault();
    }

    endRef.current = end;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', handleKeyDown, true);
    if (isTouch) container.addEventListener('touchmove', handleTouchMove, { passive: false });
  };

  const onContextMenu = (e: React.MouseEvent<HTMLElement>) => {
    const { onMenu } = optionsRef.current;
    if (!onMenu || !e.currentTarget.contains(e.target as Node)) return;
    e.preventDefault();
    e.stopPropagation();
    if (Date.now() < ignoreMenuUntilRef.current) return;
    endRef.current?.();
    const item = (e.target as HTMLElement).closest<HTMLElement>('[data-item-id]');
    onMenu((item?.dataset.itemId ?? null) as T | null, e.clientX, e.clientY);
  };

  return { onPointerDown, onContextMenu };
}
