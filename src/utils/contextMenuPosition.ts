import { getActiveCssZoom } from './interfaceScale';

/** Gap kept between a context menu and the window edges. */
export const CONTEXT_MENU_MARGIN = 10;

/**
 * Puts an open `position: fixed` menu at the pointer, moved as far as needed to stay inside the
 * window, and capped in height so a short window scrolls it. Measures the rendered menu, so call it
 * from a layout effect. `anchorX` / `anchorY` are the pointer event's client coordinates.
 */
export function positionContextMenu(menu: HTMLElement, anchorX: number, anchorY: number): void {
  // The web build scales the interface with root CSS `zoom`: pointer and window sizes stay in
  // unzoomed pixels, while `left` / `offsetWidth` are zoomed ones. The desktop app's zoom is 1.
  const zoom = getActiveCssZoom();
  const viewportWidth = window.innerWidth / zoom;
  const viewportHeight = window.innerHeight / zoom;
  const margin = CONTEXT_MENU_MARGIN;

  // Cap the height first: the clamp below must see the height the menu will really have.
  menu.style.maxHeight = `${viewportHeight - margin * 2}px`;

  const left = Math.min(anchorX / zoom, viewportWidth - menu.offsetWidth - margin);
  const top = Math.min(anchorY / zoom, viewportHeight - menu.offsetHeight - margin);
  menu.style.left = `${Math.max(margin, left)}px`;
  menu.style.top = `${Math.max(margin, top)}px`;
}

/**
 * Places a flyout submenu beside its parent trigger row, flipping to the left when right-side
 * viewport space is insufficient and clamping vertically within the viewport.
 */
export function positionContextSubmenu(submenu: HTMLElement, triggerRect: DOMRect): void {
  const zoom = getActiveCssZoom();
  const viewportWidth = window.innerWidth / zoom;
  const viewportHeight = window.innerHeight / zoom;
  const margin = CONTEXT_MENU_MARGIN;
  const gap = 4;

  submenu.style.maxHeight = `${viewportHeight - margin * 2}px`;

  const triggerLeft = triggerRect.left / zoom;
  const triggerRight = triggerRect.right / zoom;
  const triggerTop = triggerRect.top / zoom;
  const width = submenu.offsetWidth;
  const height = submenu.offsetHeight;

  const fitsRight = triggerRight + gap + width <= viewportWidth - margin;
  const rawLeft = fitsRight ? triggerRight + gap : triggerLeft - width - gap;
  const left = Math.max(margin, Math.min(rawLeft, viewportWidth - width - margin));
  const top = Math.max(margin, Math.min(triggerTop - 4, viewportHeight - height - margin));

  submenu.style.left = `${Math.round(left)}px`;
  submenu.style.top = `${Math.round(top)}px`;
}
