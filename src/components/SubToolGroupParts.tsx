import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight } from '../icons';

/** Parts that the lists of the Sub Tool panel share: the tabs, sections and menu of their groups. */

export const TAB_STRIP_CLASS =
  'flex-1 min-w-0 pl-2 pr-4 scroll-px-4 flex items-center gap-0.5 overflow-x-auto overflow-y-hidden no-scrollbar [mask-image:linear-gradient(to_right,transparent,black_8px,black_calc(100%-16px),transparent)]';

export function scrollTabStripByWheel(e: React.WheelEvent<HTMLDivElement>): void {
  // The browser itself scrolls by sideways movement
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
}

/** Tab without a menu or drops of its own. */
export const SubToolGroupTab: React.FC<{
  testId: string;
  isActive: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ testId, isActive, title, onClick, children }) => (
  <button
    type="button"
    data-testid={testId}
    data-active-tab={isActive}
    onClick={onClick}
    className={`relative h-5 px-1.5 rounded-ui-xs text-[10px] shrink-0 transition-colors cursor-pointer border ${
      isActive
        ? 'bg-ui-accent-subtle text-ui-primary font-medium border-ui-accent-border/45'
        : 'text-ui-muted hover:text-ui-primary hover:bg-ui-control-hover border-transparent'
    }`}
    title={title}
  >
    {children}
    {isActive && (
      <span className="absolute bottom-0 left-1 right-1 h-[2px] bg-ui-accent rounded-full" />
    )}
  </button>
);

/** Name of a group in the "All" tab, which folds it. */
export const SubToolSectionHeader: React.FC<{
  label: string;
  count: number;
  isCollapsed: boolean;
  /** In the list style with only icons the names are larger */
  isTips: boolean;
  onClick: () => void;
  onContextMenu?: React.MouseEventHandler<HTMLButtonElement>;
}> = ({ label, count, isCollapsed, isTips, onClick, onContextMenu }) => {
  const Chevron = isCollapsed ? ChevronRight : ChevronDown;
  return (
    <button
      type="button"
      onClick={onClick}
      onContextMenu={onContextMenu}
      className={`w-full flex items-center justify-between gap-1 px-1 select-none cursor-pointer ${
        isTips
          ? 'pointer-coarse:py-1 text-[11px] leading-[15px] text-ui-secondary hover:text-ui-primary rounded-ui-xs hover:bg-ui-control-hover/40'
          : 'py-0.5 pointer-coarse:py-1 text-[9px] leading-[11px] uppercase tracking-[0.06em] text-ui-muted hover:text-ui-primary'
      }`}
    >
      <span className="flex items-center gap-1.5 min-w-0">
        <Chevron className={`${isTips ? 'w-3 h-3' : 'w-2.5 h-2.5'} shrink-0 text-ui-icon-muted`} />
        <span className="truncate font-medium">{label}</span>
      </span>
      <span
        className={`${
          isTips ? 'text-[10px]' : 'text-[9px]'
        } text-ui-muted font-ui-mono tabular-nums shrink-0`}
      >
        {count}
      </span>
    </button>
  );
};

/** The simplified design keeps the groups in a menu. It closes on Escape and on a press outside. */
export function useGroupMenu() {
  const [isGroupMenuOpen, setIsGroupMenuOpen] = useState(false);
  const groupMenuRef = useRef<HTMLDivElement>(null);
  const groupMenuTriggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!isGroupMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const isInside =
        groupMenuRef.current?.contains(target) || groupMenuTriggerRef.current?.contains(target);
      if (!isInside) setIsGroupMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setIsGroupMenuOpen(false);
      groupMenuTriggerRef.current?.focus();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isGroupMenuOpen]);

  const renderGroupMenuTrigger = (label: string, title: string) => (
    <button
      ref={groupMenuTriggerRef}
      type="button"
      data-testid="subtool-group-menu-trigger"
      aria-haspopup="true"
      aria-expanded={isGroupMenuOpen}
      title={title}
      onClick={() => setIsGroupMenuOpen((open) => !open)}
      className="h-7 min-w-0 max-w-full px-2 rounded-ui-sm flex items-center gap-1.5 text-[11px] text-ui-secondary hover:text-ui-primary hover:bg-ui-control-hover cursor-pointer"
    >
      <span className="truncate">{label}</span>
      <ChevronDown className="w-3 h-3 shrink-0" />
    </button>
  );
  const groupMenuClass = isGroupMenuOpen
    ? 'absolute left-1.5 right-1.5 top-1 z-30 max-h-[calc(100%-8px)] overflow-y-auto p-1 rounded-ui-md bg-ui-elevated shadow-ui-popover'
    : 'hidden';
  return { groupMenuRef, groupMenuClass, setIsGroupMenuOpen, renderGroupMenuTrigger };
}
