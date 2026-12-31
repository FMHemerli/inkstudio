import type {
  ItemLook,
  QuickAccessTileSize,
  ToolButtonSize,
  ToolLabelMode,
  ToolStripConfig,
  UiTint,
} from '../types/workspace';
import { SHOW_DECORATION_TOOL } from './decorationBrushes';

export const UI_TINTS: readonly UiTint[] = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
];

export const TOOL_BUTTON_SIZES: readonly ToolButtonSize[] = ['compact', 'standard', 'large', 'huge'];
export const TOOL_LABEL_MODES: readonly ToolLabelMode[] = ['off', 'below', 'beside'];
export const QUICK_ACCESS_TILE_SIZES: readonly QuickAccessTileSize[] = ['small', 'medium', 'large'];

export const MAX_LOOK_LABEL_LENGTH = 32;

/** Tools of the toolbar in their default order. */
export const DEFAULT_TOOL_STRIP_ORDER: readonly string[] = [
  'brush',
  ...(SHOW_DECORATION_TOOL ? ['decoration'] : []),
  'eraser',
  'pipette',
  'liquify',
  'retouch',
  'move',
  'transform',
  'selection',
  'fill',
  'easy-fill',
  'gradient',
  'shape',
  'pen',
  'edit-lines',
  'object',
  'text',
  'frame',
  '3d',
  'straight-ruler',
];

/** Buttons for one kind of selection each. They stay out of the toolbar until the user adds them. */
export const EXTRA_TOOL_STRIP_ITEMS: readonly string[] = [
  'select-rect',
  'select-lasso',
  'select-wand',
  'select-pen',
  'select-eraser',
];

const VALID_TOOL_STRIP_IDS = new Set<string>([
  ...DEFAULT_TOOL_STRIP_ORDER,
  ...EXTRA_TOOL_STRIP_ITEMS,
]);

export function createDefaultToolStripConfig(): ToolStripConfig {
  return {
    order: [...DEFAULT_TOOL_STRIP_ORDER],
    hidden: [],
    size: 'standard',
    labels: 'off',
    showShortcuts: true,
    dividers: ['retouch', 'selection', '3d'],
    showColors: true,
    looks: {},
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isQuickAccessTileSize(value: unknown): value is QuickAccessTileSize {
  return QUICK_ACCESS_TILE_SIZES.includes(value as QuickAccessTileSize);
}

/** The icon and color part of a look, without anything that is not valid. */
export function sanitizeIconLook(raw: Record<string, unknown>): Pick<ItemLook, 'icon' | 'tint'> {
  return {
    ...(typeof raw.icon === 'string' && /^[A-Za-z0-9]{1,40}$/.test(raw.icon)
      ? { icon: raw.icon }
      : {}),
    ...(UI_TINTS.includes(raw.tint as UiTint) ? { tint: raw.tint as UiTint } : {}),
  };
}

export function sanitizeItemLook(raw: unknown): ItemLook | null {
  if (!isRecord(raw)) return null;
  const label =
    typeof raw.label === 'string' ? raw.label.trim().slice(0, MAX_LOOK_LABEL_LENGTH) : '';
  const look: ItemLook = { ...(label ? { label } : {}), ...sanitizeIconLook(raw) };
  return Object.keys(look).length > 0 ? look : null;
}

export function sanitizeItemLooks(
  raw: unknown,
  validIds: ReadonlySet<string>
): Record<string, ItemLook> {
  const looks: Record<string, ItemLook> = {};
  if (!isRecord(raw)) return looks;
  for (const id of validIds) {
    const look = Object.prototype.hasOwnProperty.call(raw, id) ? sanitizeItemLook(raw[id]) : null;
    if (look) looks[id] = look;
  }
  return looks;
}

/** Changes one look. An empty value puts that part back to its default. */
export function patchItemLooks<T extends Partial<Record<string, ItemLook>>>(
  looks: T,
  id: string,
  patch: ItemLook
): T {
  const next: Partial<Record<string, ItemLook>> = { ...looks };
  const look = sanitizeItemLook({ ...looks[id], ...patch });
  if (look) next[id] = look;
  else delete next[id];
  return next as T;
}

function sanitizeIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw)].filter(
    (id): id is string => typeof id === 'string' && VALID_TOOL_STRIP_IDS.has(id)
  );
}

export function sanitizeToolStripConfig(raw: unknown): ToolStripConfig {
  const defaults = createDefaultToolStripConfig();
  if (!isRecord(raw)) return defaults;
  return {
    order: Array.isArray(raw.order) ? withMissingTools(sanitizeIds(raw.order)) : defaults.order,
    hidden: sanitizeIds(raw.hidden).filter((id) => !EXTRA_TOOL_STRIP_ITEMS.includes(id)),
    size: TOOL_BUTTON_SIZES.includes(raw.size as ToolButtonSize)
      ? (raw.size as ToolButtonSize)
      : defaults.size,
    labels: TOOL_LABEL_MODES.includes(raw.labels as ToolLabelMode)
      ? (raw.labels as ToolLabelMode)
      : defaults.labels,
    showShortcuts:
      typeof raw.showShortcuts === 'boolean' ? raw.showShortcuts : defaults.showShortcuts,
    dividers: Array.isArray(raw.dividers) ? sanitizeIds(raw.dividers) : defaults.dividers,
    showColors: typeof raw.showColors === 'boolean' ? raw.showColors : defaults.showColors,
    looks: sanitizeItemLooks(raw.looks, VALID_TOOL_STRIP_IDS),
  };
}

/** Puts tools that an update added after the tool they follow by default. */
function withMissingTools(order: string[]): string[] {
  const next = [...order];
  DEFAULT_TOOL_STRIP_ORDER.forEach((id, i) => {
    if (next.includes(id)) return;
    const before = i > 0 ? next.indexOf(DEFAULT_TOOL_STRIP_ORDER[i - 1]) : -1;
    next.splice(before + 1, 0, id);
  });
  return next;
}

export function getVisibleToolIds(config: ToolStripConfig): string[] {
  return config.order.filter((id) => !config.hidden.includes(id));
}

export function getHiddenToolIds(config: ToolStripConfig): string[] {
  return [
    ...config.order.filter((id) => config.hidden.includes(id)),
    ...EXTRA_TOOL_STRIP_ITEMS.filter((id) => !config.order.includes(id)),
  ];
}

/** Moves an item in front of another one, or to the end when `beforeId` is null. */
export function moveIdBefore<T extends string>(ids: readonly T[], id: T, beforeId: T | null): T[] {
  if (id === beforeId || !ids.includes(id)) return [...ids];
  const rest = ids.filter((x) => x !== id);
  const at = beforeId === null ? rest.length : rest.indexOf(beforeId);
  rest.splice(at < 0 ? rest.length : at, 0, id);
  return rest;
}

/**
 * Moves an item among the visible ones. Hidden items keep their neighbors, so they come back
 * where they were.
 */
export function moveVisibleIdBefore(
  ids: readonly string[],
  hidden: readonly string[],
  id: string,
  beforeId: string | null
): string[] {
  if (beforeId !== null) return moveIdBefore(ids, id, beforeId);
  const visible = ids.filter((x) => !hidden.includes(x) && x !== id);
  const last = visible[visible.length - 1];
  if (!last) return [...ids];
  const rest = ids.filter((x) => x !== id);
  rest.splice(rest.indexOf(last) + 1, 0, id);
  return rest;
}

/** Width of one toolbar button, from which the width of a tools column follows. */
export const TOOL_BUTTON_METRICS: Record<
  ToolButtonSize,
  { width: number; height: number; icon: number; font: number }
> = {
  compact: { width: 28, height: 24, icon: 12, font: 9 },
  standard: { width: 32, height: 28, icon: 14, font: 10 },
  large: { width: 42, height: 38, icon: 20, font: 11 },
  huge: { width: 54, height: 50, icon: 28, font: 12 },
};

/** The column width that fits one row of buttons with the chosen size and names. */
export function getToolColumnWidth(
  config: Pick<ToolStripConfig, 'size' | 'labels' | 'showShortcuts'>
): number {
  const { width, font } = TOOL_BUTTON_METRICS[config.size];
  if (config.labels === 'beside') {
    return Math.round(width + font * (config.showShortcuts ? 11.5 : 8.5));
  }
  if (config.labels === 'below') return Math.max(width, Math.round(font * 6)) + 12;
  return width + 14;
}
