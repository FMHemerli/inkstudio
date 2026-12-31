import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BRUSH_SHAPE_CURSOR,
  HIDDEN_CURSOR,
  formatCursor,
  getCursorCss,
  getOwnCursorShape,
  getVisibleBounds,
  loadBrushCursorPrefs,
  parseCursor,
  readCurHotspot,
  resolveCursor,
} from '../brushCursors';
import {
  buildExportableBrush,
  exportBrushToInkbFile,
  importBrushFile,
  parseInkbCursor,
  serializeInkbBrush,
} from '../inkbBrushFormat';
import { resetBrushSettingsCache, saveBrushSettingsImmediately } from '../brushPresetManager';
import { activateSubToolPreset } from '../subToolNavigation';
import { toolStoreActions, useSubToolGroupStore, useToolStore } from '../../stores';
import {
  brushCursorStoreActions,
  getCursorGroupIds,
  useBrushCursorStore,
} from '../../stores/useBrushCursorStore';

const saveFile = vi.hoisted(() => vi.fn());
vi.mock('../fileSaveDialog', () => ({ saveFileWithDialog: saveFile }));

const PNG = 'data:image/png;base64,AAAA';
const own = { id: 'a', name: 'Cat', image: PNG, x: 0.25, y: 1, size: 40 };

describe('brush cursors', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
    };
    resetBrushSettingsCache();
    useBrushCursorStore.reset();
    toolStoreActions.selectTool('brush');
    activateSubToolPreset('g-pen', []);
  });

  it('goes from the brush to its group, the group around it, and all brushes', () => {
    const prefs = { allBrushes: 'dot', groups: { inner: 'pen', outer: 'cross' }, own: [] };
    expect(resolveCursor('arrow', ['inner', 'outer'], prefs)).toBe('arrow');
    expect(resolveCursor(undefined, ['inner', 'outer'], prefs)).toBe('pen');
    expect(resolveCursor(undefined, ['other', 'outer'], prefs)).toBe('cross');
    expect(resolveCursor(undefined, ['other'], prefs)).toBe('dot');
    expect(resolveCursor('own:deleted', ['inner'], prefs)).toBe('pen');
  });

  it('finds the group around a nested group', () => {
    const groups = [
      { id: 'outer', name: 'Outer', brushIds: [], createdAt: 0 },
      { id: 'inner', name: 'Inner', brushIds: ['g-pen'], parentId: 'outer', createdAt: 0 },
    ];
    expect(getCursorGroupIds('g-pen', { groups, brushGroupOverrides: {} })).toEqual(['inner', 'outer']);
    expect(getCursorGroupIds('g-pen', { groups: [], brushGroupOverrides: {} })).toEqual(['pen']);
  });

  it('keeps whether the brush outline is shown', () => {
    for (const hasOutline of [true, false]) {
      expect(parseCursor(formatCursor({ shape: 'dot', hasOutline }))).toEqual({ shape: 'dot', hasOutline });
    }
    expect(parseCursor(BRUSH_SHAPE_CURSOR).hasOutline).toBe(true);
    expect(parseCursor(HIDDEN_CURSOR).hasOutline).toBe(false);
  });

  it('makes css with the click point inside the picture', () => {
    expect(getCursorCss(getOwnCursorShape('a'), [own])).toMatch(/^url\("data:image\/svg.*"\) 10 39, crosshair$/);
    expect(getCursorCss('dot', [])).toContain(') 16 16, crosshair');
    expect(getCursorCss(BRUSH_SHAPE_CURSOR, [])).toBe('none');
  });

  it('is set for one brush, in hand or not, and can be taken back', () => {
    brushCursorStoreActions.setForBrush('g-pen', 'dot');
    brushCursorStoreActions.setForBrush('calligraphy', 'arrow');
    expect(useToolStore.getState().brushSettings.cursor).toBe('dot');
    activateSubToolPreset('calligraphy', []);
    expect(useToolStore.getState().brushSettings.cursor).toBe('arrow');
    activateSubToolPreset('g-pen', []);
    brushCursorStoreActions.setForBrush('g-pen', undefined);
    expect(useToolStore.getState().brushSettings.cursor).toBeUndefined();
    expect(brushCursorStoreActions.getForBrush('g-pen')).toBeUndefined();
  });

  it('survives other settings of the brush changing, and tool switches', () => {
    toolStoreActions.selectTool('eraser');
    brushCursorStoreActions.setForBrush('g-pen', 'cross');
    expect(useToolStore.getState().brushSettings.cursor).toBeUndefined();
    toolStoreActions.selectTool('brush');
    toolStoreActions.updateBrushSettings({ size: 33 });
    expect(useToolStore.getState().brushSettings.cursor).toBe('cross');
    expect(brushCursorStoreActions.getForBrush('g-pen')).toBe('cross');
  });

  it('keeps brushes hidden that were hidden before', () => {
    saveBrushSettingsImmediately('g-pen', { hideCursor: true });
    expect(brushCursorStoreActions.getForBrush('g-pen')).toBe(HIDDEN_CURSOR);
    brushCursorStoreActions.setForBrush('g-pen', undefined);
    expect(brushCursorStoreActions.getForBrush('g-pen')).toBeUndefined();
  });

  const exportPen = async () => {
    saveFile.mockResolvedValue({ saved: true, fileName: 'Pen.inkb' });
    await exportBrushToInkbFile(buildExportableBrush('g-pen'), 'g-pen');
    return saveFile.mock.lastCall![0].data.slice().buffer as ArrayBuffer;
  };

  it('goes to another computer inside the .inkb file, picture included', async () => {
    const { id: _, ...picture } = own;
    const added = brushCursorStoreActions.addOwn(picture)!;
    brushCursorStoreActions.setForBrush('g-pen', `${getOwnCursorShape(added.id)}|only`);
    const file = new File([await exportPen()], 'Pen.inkb');

    useBrushCursorStore.setState({ own: [], groups: {}, allBrushes: BRUSH_SHAPE_CURSOR });
    const first = await importBrushFile(file);
    const [arrived] = useBrushCursorStore.getState().own;
    expect(arrived).toMatchObject(picture);
    const expected = `${getOwnCursorShape(arrived.id)}|only`;
    expect(useToolStore.getState().brushSettings.cursor).toBe(expected);
    expect(brushCursorStoreActions.getForBrush(first.id)).toBe(expected);

    await importBrushFile(file);
    expect(useBrushCursorStore.getState().own).toHaveLength(1);
  });

  it('exports the cursor of the group, but not of all brushes or a hidden one', async () => {
    brushCursorStoreActions.setForAllBrushes('arrow');
    expect(parseInkbCursor(await exportPen())).toBeNull();
    brushCursorStoreActions.setForGroup('pen', 'dot');
    expect(parseInkbCursor(await exportPen())).toEqual({ cursor: 'dot' });
    brushCursorStoreActions.setForBrush('g-pen', HIDDEN_CURSOR);
    expect(parseInkbCursor(await exportPen())).toBeNull();
  });

  it('ignores a broken cursor in a file', () => {
    const brush = buildExportableBrush('g-pen');
    for (const cursor of [
      { cursor: 'own:a' },
      { cursor: 'own:a', picture: { ...own, image: 'https://example.com/a.png' } },
      { cursor: 5 },
    ]) {
      const bytes = serializeInkbBrush(brush, cursor as never).slice().buffer as ArrayBuffer;
      expect(parseInkbCursor(bytes)).toBeNull();
    }
  });

  it('saves own cursors and forgets a deleted one everywhere', () => {
    const { id: _, ...picture } = own;
    const added = brushCursorStoreActions.addOwn(picture)!;
    const shape = getOwnCursorShape(added.id);
    brushCursorStoreActions.setForGroup('pen', shape);
    brushCursorStoreActions.setForAllBrushes(shape);
    expect(loadBrushCursorPrefs()).toEqual({ allBrushes: shape, groups: { pen: shape }, own: [added] });
    brushCursorStoreActions.deleteOwn(added.id);
    expect(loadBrushCursorPrefs()).toEqual({ allBrushes: BRUSH_SHAPE_CURSOR, groups: {}, own: [] });
    expect(useSubToolGroupStore.getState().groups).toEqual([]);
  });

  it('reads the click point of .cur files only', () => {
    const cur = new Uint8Array(22);
    cur.set([0, 0, 2, 0, 1, 0, 32, 32, 0, 0, 8, 0, 16, 0]);
    expect(readCurHotspot(cur)).toEqual({ x: 0.25, y: 0.5 });
    cur[2] = 1;
    expect(readCurHotspot(cur)).toBeNull();
  });

  it('cuts empty space around a drawing', () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    data[(1 * 4 + 2) * 4 + 3] = 255;
    data[(3 * 4 + 2) * 4 + 3] = 255;
    expect(getVisibleBounds(data, 4, 4)).toEqual({ x: 2, y: 1, width: 1, height: 3 });
  });
});
