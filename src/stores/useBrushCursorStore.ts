import { useMemo } from 'react';
import type { BrushSettings, ToolType } from '../types/editor';
import { isBrushLikeTool } from '../types/editor';
import {
  BrushCursorPrefs,
  BRUSH_SHAPE_CURSOR,
  HIDDEN_CURSOR,
  MAX_OWN_CURSORS,
  OwnCursor,
  PackedCursor,
  findOwnCursor,
  formatCursor,
  getCursorCss,
  getOwnCursorShape,
  isKnownCursor,
  loadBrushCursorPrefs,
  parseCursor,
  resolveCursor,
  sanitizeOwnCursor,
  saveBrushCursorPrefs,
} from '../utils/brushCursors';
import {
  getEffectiveBrushSettings,
  migrateLegacyPresetId,
  saveBrushSettingsImmediately,
} from '../utils/brushPresetManager';
import { getCachedCustomBrushes } from '../utils/brushStorage';
import { getEffectiveBrushGroupId } from '../utils/subToolGroups';
import { createStore } from './createStore';
import { useSubToolGroupStore, type SubToolGroupStoreState } from './useSubToolGroupStore';
import { useToolStore } from './useToolStore';

/** What the cursor window was opened for */
export type CursorTarget =
  | { kind: 'brush'; presetId: string; name: string }
  | { kind: 'group'; groupId: string; name: string };

export interface BrushCursorStoreState extends BrushCursorPrefs {
  target: CursorTarget | null;
}

export const useBrushCursorStore = createStore<BrushCursorStoreState>(() => ({
  ...loadBrushCursorPrefs(),
  target: null,
}));

function setPrefs(patch: Partial<BrushCursorPrefs>): boolean {
  const { allBrushes, groups, own } = { ...useBrushCursorStore.getState(), ...patch };
  if (!saveBrushCursorPrefs({ allBrushes, groups, own })) return false;
  useBrushCursorStore.setState(patch);
  return true;
}

/** Cursor set for this one brush. Brushes hidden before cursors could be picked count as hidden. */
export function getBrushOwnCursor(
  settings: Partial<Pick<BrushSettings, 'cursor' | 'hideCursor'>>
): string | undefined {
  return settings.cursor || (settings.hideCursor ? HIDDEN_CURSOR : undefined);
}

/** The group of a brush, then the group around it. */
export function getCursorGroupIds(
  presetId: string,
  { groups, brushGroupOverrides }: Pick<SubToolGroupStoreState, 'groups' | 'brushGroupOverrides'>
): string[] {
  const groupId = getEffectiveBrushGroupId(
    presetId,
    groups,
    brushGroupOverrides,
    getCachedCustomBrushes()
  );
  return withParentGroup(groupId, groups);
}

export function withParentGroup(
  groupId: string,
  groups: SubToolGroupStoreState['groups']
): string[] {
  const parentId = groups.find((g) => g.id === groupId)?.parentId;
  return parentId ? [groupId, parentId] : [groupId];
}

const SETTINGS_IN_USE = [
  'brushSettings',
  'lastBrushSettings',
  'lastDecorationSettings',
  'lastEraserSettings',
] as const;

export const brushCursorStoreActions = {
  open(target: CursorTarget): void {
    useBrushCursorStore.setState({ target });
  },

  close(): void {
    useBrushCursorStore.setState({ target: null });
  },

  setForAllBrushes(cursor: string): void {
    setPrefs({ allBrushes: cursor });
  },

  /** `undefined` goes back to the cursor of the group around it or of all brushes. */
  setForGroup(groupId: string, cursor: string | undefined): void {
    const groups = { ...useBrushCursorStore.getState().groups };
    if (cursor) groups[groupId] = cursor;
    else delete groups[groupId];
    setPrefs({ groups });
  },

  /** `undefined` goes back to the cursor of the group. */
  setForBrush(presetId: string, cursor: string | undefined): void {
    const id = migrateLegacyPresetId(presetId);
    const change = { cursor, hideCursor: false };
    saveBrushSettingsImmediately(id, change);
    // The brush may be in use now, or wait for its tool to be picked again
    const state = useToolStore.getState();
    const patch: Partial<typeof state> = {};
    for (const key of SETTINGS_IN_USE) {
      const settings = state[key];
      if (settings && migrateLegacyPresetId(settings.preset ?? '') === id) {
        patch[key] = { ...settings, ...change };
      }
    }
    useToolStore.setState(patch);
  },

  getForBrush(presetId: string): string | undefined {
    return getBrushOwnCursor(getEffectiveBrushSettings(presetId));
  },

  addOwn(cursor: Omit<OwnCursor, 'id'>): OwnCursor | null {
    const { own } = useBrushCursorStore.getState();
    if (own.length >= MAX_OWN_CURSORS) return null;
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const added = sanitizeOwnCursor({ ...cursor, id });
    return added && setPrefs({ own: [...own, added] }) ? added : null;
  },

  /**
   * The cursor to save in the file of a brush: its own or the one of its group. The cursor of all
   * brushes and a hidden one are choices of the person, not of the brush.
   */
  pack(presetId: string): PackedCursor | null {
    const prefs = useBrushCursorStore.getState();
    const cursor = resolveCursor(
      brushCursorStoreActions.getForBrush(presetId),
      getCursorGroupIds(presetId, useSubToolGroupStore.getState()),
      { ...prefs, allBrushes: BRUSH_SHAPE_CURSOR }
    );
    const { shape } = parseCursor(cursor);
    if (shape === BRUSH_SHAPE_CURSOR || shape === HIDDEN_CURSOR) return null;
    const picture = findOwnCursor(shape, prefs.own);
    return picture ? { cursor, picture } : { cursor };
  },

  /** Gives an imported brush the cursor from its file. A picture that is here already is used again. */
  unpack(presetId: string, { cursor, picture }: PackedCursor): void {
    if (!picture) {
      brushCursorStoreActions.setForBrush(presetId, cursor);
      return;
    }
    const { id: _, ...data } = picture;
    const own =
      useBrushCursorStore
        .getState()
        .own.find(
          (c) =>
            c.image === data.image && c.x === data.x && c.y === data.y && c.size === data.size
        ) ?? brushCursorStoreActions.addOwn(data);
    if (!own) return;
    const { hasOutline } = parseCursor(cursor);
    brushCursorStoreActions.setForBrush(
      presetId,
      formatCursor({ shape: getOwnCursorShape(own.id), hasOutline })
    );
  },

  updateOwn(id: string, patch: Partial<Pick<OwnCursor, 'x' | 'y' | 'size'>>): void {
    const { own } = useBrushCursorStore.getState();
    setPrefs({
      own: own.map((c) => (c.id === id ? (sanitizeOwnCursor({ ...c, ...patch }) ?? c) : c)),
    });
  },

  /** Brushes and groups that used it go back to the cursor they had without it. */
  deleteOwn(id: string): void {
    const state = useBrushCursorStore.getState();
    const own = state.own.filter((c) => c.id !== id);
    setPrefs({
      own,
      groups: Object.fromEntries(
        Object.entries(state.groups).filter(([, cursor]) => isKnownCursor(cursor, own))
      ),
      allBrushes: resolveCursor(undefined, [], { ...state, own }),
    });
  },
};

export interface ActiveBrushCursor {
  /** CSS `cursor` over the canvas, `none` when only the outline shows */
  css: string;
  hasOutline: boolean;
}

const OUTLINE_ONLY: ActiveBrushCursor = { css: 'none', hasOutline: true };

/** Cursor of the brush in hand. Tools without brushes keep the plain outline. */
export function useActiveBrushCursor(brushSettings: BrushSettings, tool: ToolType): ActiveBrushCursor {
  const allBrushes = useBrushCursorStore((s) => s.allBrushes);
  const cursorGroups = useBrushCursorStore((s) => s.groups);
  const own = useBrushCursorStore((s) => s.own);
  const groups = useSubToolGroupStore((s) => s.groups);
  const brushGroupOverrides = useSubToolGroupStore((s) => s.brushGroupOverrides);
  const { preset = '' } = brushSettings;
  const brushCursor = getBrushOwnCursor(brushSettings);
  return useMemo(() => {
    if (!isBrushLikeTool(tool)) return OUTLINE_ONLY;
    const { shape, hasOutline } = parseCursor(
      resolveCursor(brushCursor, getCursorGroupIds(preset, { groups, brushGroupOverrides }), {
        allBrushes,
        groups: cursorGroups,
        own,
      })
    );
    return { css: getCursorCss(shape, own), hasOutline };
  }, [tool, preset, brushCursor, groups, brushGroupOverrides, allBrushes, cursorGroups, own]);
}
