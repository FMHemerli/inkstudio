import { safeLocalStorageGetItem, safeLocalStorageSetItem } from './safeStorage';

export const BRUSH_CURSORS_STORAGE_KEY = 'ink_studio_brush_cursors_v1';
export const MAX_OWN_CURSORS = 40;
export const MIN_OWN_CURSOR_SIZE = 16;
/** Browsers drop cursors above 128 px */
export const MAX_OWN_CURSOR_SIZE = 96;
export const DEFAULT_OWN_CURSOR_SIZE = 32;

/** The outline of the brush tip, the cursor every brush comes with */
export const BRUSH_SHAPE_CURSOR = 'brush-shape';
export const HIDDEN_CURSOR = 'none';
const OWN_PREFIX = 'own:';
const WITHOUT_OUTLINE = '|only';

interface BuiltinCursor {
  id: string;
  label: string;
  /** Point that draws, in the 32x32 picture */
  hotspot: [number, number];
  art: string;
}

/** A white line on a wider black one, so that it shows on any picture */
const line = (d: string) =>
  `<g fill='none' stroke-linecap='round'><path d='${d}' stroke='#000' stroke-width='3.4'/><path d='${d}' stroke='#fff' stroke-width='1.5'/></g>`;
const solid = (d: string, details = '') =>
  `<g fill='#fff' stroke='#000' stroke-width='1.5' stroke-linejoin='round' stroke-linecap='round'><path d='${d}'/>${details && `<path d='${details}' fill='none'/>`}</g>`;

export const BUILTIN_CURSORS: readonly BuiltinCursor[] = [
  {
    id: 'dot',
    label: 'Dot',
    hotspot: [16, 16],
    art: `<circle cx='16' cy='16' r='2.6' fill='#fff' stroke='#000' stroke-width='1.4'/>`,
  },
  { id: 'cross', label: 'Cross', hotspot: [16, 16], art: line('M16 10v12M10 16h12') },
  {
    id: 'crosshair',
    label: 'Crosshair',
    hotspot: [16, 16],
    art: line('M16 3v9M16 20v9M3 16h9M20 16h9'),
  },
  { id: 'arrow', label: 'Arrow', hotspot: [4, 3], art: solid('M4 3v20l5-4.5 3.5 8 3.5-1.5-3.5-7.5h7z') },
  {
    id: 'pencil',
    label: 'Pencil',
    hotspot: [3, 29],
    art: solid('M3 29l2-7.5L20.5 6q1.5-1.5 3 0l2.5 2.5q1.5 1.5 0 3L10.5 27z', 'M5 21.5l5.5 5.5M18 8.5l5.5 5.5'),
  },
  {
    id: 'pen',
    label: 'Pen',
    hotspot: [3, 29],
    art: solid('M3 29q0-8 6-13l7 7q-5 6-13 6zM11 14L23 3.5l5.5 5.5L18 21z', 'M3 29l6.5-6.5'),
  },
  {
    id: 'paintbrush',
    label: 'Paintbrush',
    hotspot: [3, 29],
    art: solid('M3 29q3-2 3-5.5 .5-4.5 5-4.5 5 .5 5 5 0 5-6 5.5-4 .3-7-.5zM12 18L25 4q2-1.5 3.5 0t0 3.5L16 21z'),
  },
  {
    id: 'eraser',
    label: 'Eraser',
    hotspot: [4, 28],
    art: solid('M4 28v-6L18 8q1.5-1.5 3 0l5.5 5.5q1.5 1.5 0 3L15 28z', 'M11.5 14.5l8.5 8.5'),
  },
];

/** A cursor made from a picture of the user. */
export interface OwnCursor {
  id: string;
  name: string;
  /** Square PNG as a data URL */
  image: string;
  /** Point that draws, from 0 to 1 across the picture */
  x: number;
  y: number;
  size: number;
}

export interface BrushCursorPrefs {
  /** Cursor of the brushes and groups without their own one */
  allBrushes: string;
  groups: Record<string, string>;
  own: OwnCursor[];
}

export interface ParsedCursor {
  shape: string;
  /** The brush outline is drawn as well, so that its size stays visible */
  hasOutline: boolean;
}

export function parseCursor(value: string): ParsedCursor {
  const isOnly = value.endsWith(WITHOUT_OUTLINE);
  const shape = isOnly ? value.slice(0, -WITHOUT_OUTLINE.length) : value;
  if (shape === BRUSH_SHAPE_CURSOR) return { shape, hasOutline: true };
  if (shape === HIDDEN_CURSOR) return { shape, hasOutline: false };
  return { shape, hasOutline: !isOnly };
}

export function formatCursor({ shape, hasOutline }: ParsedCursor): string {
  const isFixed = shape === BRUSH_SHAPE_CURSOR || shape === HIDDEN_CURSOR;
  return isFixed || hasOutline ? shape : shape + WITHOUT_OUTLINE;
}

export const getOwnCursorShape = (id: string): string => OWN_PREFIX + id;

export function findOwnCursor(shape: string, own: readonly OwnCursor[]): OwnCursor | undefined {
  return shape.startsWith(OWN_PREFIX)
    ? own.find((c) => c.id === shape.slice(OWN_PREFIX.length))
    : undefined;
}

export function isKnownCursor(value: unknown, own: readonly OwnCursor[]): value is string {
  if (typeof value !== 'string') return false;
  const { shape } = parseCursor(value);
  return (
    shape === BRUSH_SHAPE_CURSOR ||
    shape === HIDDEN_CURSOR ||
    BUILTIN_CURSORS.some((c) => c.id === shape) ||
    findOwnCursor(shape, own) !== undefined
  );
}

/**
 * The cursor of a brush: its own, else the one of its group, of the group around that, or of all
 * brushes. A cursor whose picture was deleted counts as not set.
 */
export function resolveCursor(
  brushCursor: string | undefined,
  groupIds: readonly string[],
  prefs: BrushCursorPrefs
): string {
  const candidates = [brushCursor, ...groupIds.map((id) => prefs.groups[id]), prefs.allBrushes];
  return candidates.find((c) => isKnownCursor(c, prefs.own)) ?? BRUSH_SHAPE_CURSOR;
}

const toSvgUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** Picture of a cursor, or null for those without one. */
export function getCursorImage(shape: string, own: readonly OwnCursor[]): string | null {
  const ownCursor = findOwnCursor(shape, own);
  if (ownCursor) return ownCursor.image;
  const builtin = BUILTIN_CURSORS.find((c) => c.id === shape);
  if (!builtin) return null;
  return toSvgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'>${builtin.art}</svg>`
  );
}

/** CSS `cursor` of a shape. The brush outline is not part of it. */
export function getCursorCss(shape: string, own: readonly OwnCursor[]): string {
  const builtin = BUILTIN_CURSORS.find((c) => c.id === shape);
  if (builtin) {
    return `url("${getCursorImage(shape, own)}") ${builtin.hotspot.join(' ')}, crosshair`;
  }
  const cursor = findOwnCursor(shape, own);
  if (!cursor) return 'none';
  const { size } = cursor;
  // The SVG around the picture gives it its size and keeps it sharp on scaled screens
  const url = toSvgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><image href='${cursor.image}' width='${size}' height='${size}'/></svg>`
  );
  const point = (v: number) => Math.min(size - 1, Math.round(v * size));
  return `url("${url}") ${point(cursor.x)} ${point(cursor.y)}, crosshair`;
}

/** Far above a full 128x128 PNG */
const MAX_IMAGE_LENGTH = 400_000;

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

export function sanitizeOwnCursor(raw: unknown): OwnCursor | null {
  const c = (raw ?? {}) as Record<string, unknown>;
  if (typeof c.id !== 'string' || typeof c.image !== 'string') return null;
  if (c.image.length > MAX_IMAGE_LENGTH) return null;
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(c.image)) return null;
  return {
    id: c.id,
    name: typeof c.name === 'string' ? c.name.slice(0, 40) : '',
    image: c.image,
    x: clamp(c.x, 0, 1, 0.5),
    y: clamp(c.y, 0, 1, 0.5),
    size: Math.round(clamp(c.size, MIN_OWN_CURSOR_SIZE, MAX_OWN_CURSOR_SIZE, DEFAULT_OWN_CURSOR_SIZE)),
  };
}

/** A cursor on its way to another computer inside a brush file. */
export interface PackedCursor {
  cursor: string;
  /** The picture, when the cursor is not a built-in one */
  picture?: OwnCursor;
}

export function sanitizePackedCursor(raw: unknown): PackedCursor | null {
  const { cursor, picture: rawPicture } = (raw ?? {}) as Record<string, unknown>;
  const picture = sanitizeOwnCursor(rawPicture);
  if (!isKnownCursor(cursor, picture ? [picture] : [])) return null;
  return findOwnCursor(parseCursor(cursor).shape, picture ? [picture] : [])
    ? { cursor, picture: picture! }
    : { cursor };
}

export function loadBrushCursorPrefs(): BrushCursorPrefs {
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(safeLocalStorageGetItem(BRUSH_CURSORS_STORAGE_KEY) ?? '{}') ?? {};
  } catch {
    // Unreadable settings start over
  }
  const own = (Array.isArray(raw.own) ? raw.own : [])
    .map(sanitizeOwnCursor)
    .filter((c): c is OwnCursor => c !== null);
  const groups =
    raw.groups && typeof raw.groups === 'object'
      ? Object.fromEntries(
          Object.entries(raw.groups).filter((e): e is [string, string] => isKnownCursor(e[1], own))
        )
      : {};
  return {
    allBrushes: isKnownCursor(raw.allBrushes, own) ? raw.allBrushes : BRUSH_SHAPE_CURSOR,
    groups,
    own,
  };
}

export function saveBrushCursorPrefs(prefs: BrushCursorPrefs): boolean {
  return safeLocalStorageSetItem(
    BRUSH_CURSORS_STORAGE_KEY,
    JSON.stringify(prefs),
    'brush cursors'
  );
}

/** Click point of a Windows .cur file, from 0 to 1, or null when the file is not one. */
export function readCurHotspot(bytes: Uint8Array): { x: number; y: number } | null {
  if (bytes.length < 22) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(0, true) !== 0 || view.getUint16(2, true) !== 2) return null;
  const count = view.getUint16(4, true);
  let best: { x: number; y: number; width: number } | null = null;
  for (let i = 0; i < count && 22 + i * 16 <= bytes.length; i++) {
    const at = 6 + i * 16;
    const width = bytes[at] || 256;
    const height = bytes[at + 1] || 256;
    if (best && best.width >= width) continue;
    best = {
      width,
      x: Math.min(1, view.getUint16(at + 4, true) / width),
      y: Math.min(1, view.getUint16(at + 6, true) / height),
    };
  }
  return best && { x: best.x, y: best.y };
}

const STORED_SIZE = 128;

/** Edges of the visible part of a picture, or the whole picture when it is empty. */
export function getVisibleBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { x: number; y: number; width: number; height: number } {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return { x: 0, y: 0, width, height };
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** Reads a picture or a Windows .cur file. Throws when it cannot be decoded. */
export async function readCursorFile(file: File): Promise<Omit<OwnCursor, 'id'>> {
  const hotspot = readCurHotspot(new Uint8Array(await file.arrayBuffer()));
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // SVG files may come without a size
    const naturalWidth = img.naturalWidth || STORED_SIZE;
    const naturalHeight = img.naturalHeight || STORED_SIZE;
    const scale = Math.min(1, 1024 / Math.max(naturalWidth, naturalHeight));
    const source = document.createElement('canvas');
    source.width = Math.max(1, Math.round(naturalWidth * scale));
    source.height = Math.max(1, Math.round(naturalHeight * scale));
    const sourceCtx = source.getContext('2d', { willReadFrequently: true });
    const canvas = document.createElement('canvas');
    canvas.width = STORED_SIZE;
    canvas.height = STORED_SIZE;
    const ctx = canvas.getContext('2d');
    if (!sourceCtx || !ctx) throw new Error('No 2D canvas');
    sourceCtx.drawImage(img, 0, 0, source.width, source.height);
    // Empty space around a drawing would make its cursor tiny. A .cur file is right as it is
    const part = hotspot
      ? { x: 0, y: 0, width: source.width, height: source.height }
      : getVisibleBounds(
          sourceCtx.getImageData(0, 0, source.width, source.height).data,
          source.width,
          source.height
        );
    const fit = STORED_SIZE / Math.max(part.width, part.height);
    const width = part.width * fit;
    const height = part.height * fit;
    const left = (STORED_SIZE - width) / 2;
    const top = (STORED_SIZE - height) / 2;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, part.x, part.y, part.width, part.height, left, top, width, height);
    return {
      name: file.name.replace(/\.[^.]+$/, '').slice(0, 40),
      image: canvas.toDataURL('image/png'),
      x: hotspot ? (left + hotspot.x * width) / STORED_SIZE : 0.5,
      y: hotspot ? (top + hotspot.y * height) / STORED_SIZE : 0.5,
      size: DEFAULT_OWN_CURSOR_SIZE,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
