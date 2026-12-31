import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuSection } from '../../types/editor';
import { toolStoreActions, useToolStore } from '../../stores';
import {
  DEFAULT_COMMANDS,
  ShortcutManager,
  parseShortcut,
} from '../shortcutManager';
import {
  buildAutoActionShortcutCommands,
  buildMenuShortcutCommands,
  findAutoAction,
  findMenuItem,
  MENU_ITEM_TO_SHORTCUT_ID,
} from '../extraShortcutCommands';
import { createDefaultAutoActionSets } from '../autoActionEngine';
import { TOOL_MODE_COMMANDS, getToolSubTools } from '../toolModes';
import {
  activateToolMode,
  getShownModeTab,
  isToolModeActive,
  stepSubTool,
  stepSubToolGroup,
} from '../subToolNavigation';
import { subToolGroupStoreActions } from '../../stores/useSubToolGroupStore';
import { FILL_METHOD_LABELS, LIQUIFY_MODE_OPTIONS, SHAPE_KIND_OPTIONS } from '../toolParams';
import { buildSearchCommandCatalog, rankSearchCommands } from '../searchCommands';
import { BUILTIN_SHORTCUT_PRESETS, resolvePresetSetup } from '../shortcutPresets';

const blur = vi.fn();
const sections: MenuSection[] = [
  {
    id: 'filter',
    label: 'Filter',
    items: [
      {
        id: 'filter-blur-group',
        label: 'Blur',
        submenu: [{ id: 'filter-gaussian-blur', label: 'Gaussian Blur...', onClick: blur }],
      },
      { id: 'div', label: '', divider: true },
    ],
  },
  {
    id: 'layer',
    label: 'Layer',
    items: [
      { id: 'layer-solo', label: 'Solo / Isolate Layer', onClick: () => {} },
      {
        id: 'layer-mask-submenu',
        label: 'Layer Mask',
        disabled: true,
        submenu: [{ id: 'layer-mask-add', label: 'Add', onClick: () => {} }],
      },
    ],
  },
];

const catalog = (onExecuteShortcutCommand = vi.fn(() => true)) =>
  buildSearchCommandCatalog({
    menuSections: sections,
    shortcuts: { 'menu:filter-gaussian-blur': 'Ctrl+Alt+B', 'tool.shape.ellipse': 'Alt+1' },
    hasOpenDocument: true,
    visiblePanelIds: new Set(),
    quickBrushPanelVisible: false,
    isAppearanceStudioOpen: false,
    customBrushes: [],
    customSubToolGroups: [],
    autoActionSets: createDefaultAutoActionSets(),
    onExecuteShortcutCommand,
    platform: 'windows',
  });

describe('tool mode commands', () => {
  beforeEach(() => useToolStore.reset());

  it('covers every shape, fill method, and liquify mode', () => {
    const ids = new Set(DEFAULT_COMMANDS.map((c) => c.id));
    for (const { value } of SHAPE_KIND_OPTIONS) expect(ids.has(`tool.shape.${value}`)).toBe(true);
    for (const { value } of LIQUIFY_MODE_OPTIONS) {
      expect(ids.has(`tool.liquify.${value}`)).toBe(true);
    }
    for (const method of Object.keys(FILL_METHOD_LABELS)) {
      expect(ids.has(method === 'lasso-erase' ? 'tool.lassoErase' : `tool.fill.${method}`)).toBe(
        true
      );
    }
  });

  it('has unique command ids', () => {
    const ids = DEFAULT_COMMANDS.map((c) => c.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('switches the tool together with its mode', () => {
    const run = (id: string) => activateToolMode(TOOL_MODE_COMMANDS.find((m) => m.id === id)!.target);
    run('tool.shape.ellipse');
    expect(useToolStore.getState().tool).toBe('shape');
    expect(useToolStore.getState().shapeSettings.shape).toBe('ellipse');
    run('tool.shape.star');
    expect(useToolStore.getState().shapeSettings.shape).toBe('star');
    run('tool.fill.enclose-and-fill');
    expect(useToolStore.getState().tool).toBe('fill');
    expect(useToolStore.getState().fillSettings.method).toBe('enclose-and-fill');
    run('tool.liquify.pinch');
    expect(useToolStore.getState().liquifySettings.mode).toBe('pinch');
  });

  it('finds single shapes, smart fill, and solo mode in Search Commands', () => {
    const first = (query: string) => rankSearchCommands(catalog(), query)[0]?.entry;
    expect(first('circle')?.id).toBe('tool.shape.ellipse');
    expect(first('circle')?.shortcut).toBe('Alt+1');
    // Brushes with "Square" at the start of the name may come first
    const square = rankSearchCommands(catalog(), 'square').slice(0, 3);
    expect(square.map((r) => r.entry.id)).toContain('tool.shape.rectangle');
    expect(first('intelligent lasso')?.id).toBe('tool.fill.enclose-and-fill');
    expect(first('solo mo')?.id).toBe('menu.layer-solo');
    expect(first('lasso erase')?.id).toBe('cmd.tool.lassoErase');
  });
});

describe('sub tools of the other tools', () => {
  beforeEach(() => {
    // The Eyedropper source lives in storage, not in the tool store
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
    });
    useToolStore.reset();
  });
  afterEach(() => vi.unstubAllGlobals());

  const items = (tool: Parameters<typeof getToolSubTools>[0]) => getToolSubTools(tool).flatMap((g) => g.items);

  // What the store holds once a sub tool is picked; Bézier Pen and Eyedropper are only counted
  const picked = (): string => {
    const s = useToolStore.getState();
    if (s.tool === 'shape') return s.shapeSettings.shape;
    if (s.tool === 'fill') return s.fillSettings.method;
    if (s.tool === 'gradient') return s.gradientSettings.type;
    if (s.tool === 'retouch') return s.retouchSettings.mode;
    if (s.tool === 'liquify') return s.liquifySettings.mode;
    if (s.tool === 'frame') return s.frameSettings.mode ?? 'create';
    if (s.tool === 'edit-lines') return s.lineToolSettings.mode;
    return s.tool;
  };
  const words = (list: string) => list.split(' ').filter(Boolean);

  it.each([
    ['liquify', 8, 'push expand pinch push-left push-right twirl-cw twirl-ccw reconstruct'],
    ['retouch', 7, 'smudge blur dodge burn clone-stamp sponge heal'],
    ['fill', 7, 'refer-all refer-active refer-reference enclose-and-fill paint-unfilled lasso lasso-erase'],
    ['gradient', 5, 'linear radial conical diamond mesh'],
    ['shape', 8, 'rectangle rounded-rect ellipse triangle polygon star line arrow'],
    ['select-rect', 5, 'select-rect select-lasso select-wand select-pen select-eraser'],
    ['frame', 3, 'create divide edit'],
    ['edit-lines', 5, 'points bend thickness opacity smooth'],
    ['pen', 2, ''],
    ['pipette', 2, ''],
    ['easy-fill', 0, ''],
    ['move', 0, ''],
    ['transform', 0, ''],
    ['object', 0, ''],
    ['text', 0, ''],
    ['3d', 0, ''],
  ] as const)('%s has %i sub tools, each one can be activated', (tool, count, values) => {
    const all = items(tool);
    expect(all).toHaveLength(count);
    const seen: string[] = [];
    for (const item of all) {
      activateToolMode(item.target);
      seen.push(picked());
      expect(all.filter((other) => isToolModeActive(other.target)).map((o) => o.id)).toEqual([item.id]);
    }
    if (values) expect(seen.sort()).toEqual(words(values).sort());
  });

  it('groups only Fill, and shares one list between the selection tools', () => {
    const fillGroups = getToolSubTools('fill').map((g) => [
      g.label,
      g.items.map((item) => (activateToolMode(item.target), picked())).sort(),
    ]);
    expect(fillGroups).toEqual([
      ['Bucket Fill', words('refer-active refer-all refer-reference')],
      ['Smart Line Fill', words('enclose-and-fill lasso lasso-erase paint-unfilled')],
    ]);
    for (const tool of ['select-lasso', 'select-wand', 'select-pen', 'select-eraser'] as const) {
      expect(getToolSubTools(tool)).toEqual(getToolSubTools('select-rect'));
    }
  });

  it('steps through the Liquify modes without leaving the tool', () => {
    const modes = LIQUIFY_MODE_OPTIONS.map((o) => o.value);
    activateToolMode(items('liquify')[0].target);
    for (const direction of [1, -1] as const) {
      const visited = new Set<string>();
      for (let i = 0; i < modes.length; i++) {
        stepSubTool(direction, []);
        expect(useToolStore.getState().tool).toBe('liquify');
        visited.add(useToolStore.getState().liquifySettings.mode);
      }
      expect([...visited].sort()).toEqual([...modes].sort());
    }
  });

  it('steps through the tabs of Fill, back to the mode last used in each one', () => {
    const [bucket, smart] = getToolSubTools('fill');
    subToolGroupStoreActions.resetAllGroups();
    // Chosen in Tool Property, which knows nothing of the tabs
    toolStoreActions.selectTool('fill');
    toolStoreActions.updateFillSettings({ method: 'lasso' });
    toolStoreActions.updateFillSettings({ method: 'refer-reference' });
    const steps = ([1, 1, 1, -1] as const).map((direction) => {
      const { groupName, activatedBrushName } = stepSubToolGroup(direction, [])!;
      return [groupName, activatedBrushName, getShownModeTab('fill')];
    });
    const inBucket = ['Bucket Fill', FILL_METHOD_LABELS['refer-reference'], bucket.id];
    const inSmart = ['Smart Line Fill', FILL_METHOD_LABELS.lasso, smart.id];
    expect(steps).toEqual([inBucket, inSmart, inBucket, inSmart]);
    expect(useToolStore.getState()).toMatchObject({ tool: 'fill', fillSettings: { method: 'lasso' } });
  });

  it('steps only through the modes of the open tab of Fill, and through all of them in "All"', () => {
    const groups = getToolSubTools('fill');
    for (const tab of ['all', ...groups.map((group) => group.id!)]) {
      const modes = groups.filter((g) => tab === 'all' || g.id === tab).flatMap((g) => g.items);
      subToolGroupStoreActions.setModeTab('fill', tab);
      activateToolMode(modes[0].target);
      const names = modes.map(() => stepSubTool(1, [])?.name);
      expect(names).toEqual([...modes.slice(1), modes[0]].map((mode) => mode.label));
    }
  });

  it('stays put when stepping groups with a tool that has only one', () => {
    activateToolMode({ tool: 'retouch', settings: { mode: 'burn' } });
    expect(stepSubToolGroup(1, [])).toBeNull();
    expect(useToolStore.getState()).toMatchObject({ tool: 'retouch', retouchSettings: { mode: 'burn' } });
  });
});

describe('commands of menu items and Auto Actions', () => {
  it('gives a command only to menu items that have none', () => {
    const commands = buildMenuShortcutCommands(sections);
    expect(commands.map((c) => c.id)).toEqual(['menu:filter-gaussian-blur', 'menu:layer-mask-add']);
    expect(commands[0]).toMatchObject({
      label: 'Gaussian Blur',
      description: 'Filter › Blur › Gaussian Blur',
      defaultShortcut: '',
    });
  });

  it('maps menu items only to commands that exist', () => {
    const ids = new Set(DEFAULT_COMMANDS.map((c) => c.id));
    expect(Object.values(MENU_ITEM_TO_SHORTCUT_ID).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('disables an item inside a disabled submenu', () => {
    expect(findMenuItem(sections, 'layer-mask-add')?.disabled).toBe(true);
    expect(findMenuItem(sections, 'filter-gaussian-blur')?.disabled).toBeFalsy();
    expect(findMenuItem(sections, 'missing')).toBeUndefined();
  });

  it('matches the key of a menu item and shows it in Search Commands', () => {
    const mgr = new ShortcutManager(DEFAULT_COMMANDS);
    mgr.setDynamicCommands(buildMenuShortcutCommands(sections));
    const key = parseShortcut('Ctrl+Alt+B')!;
    const match = mgr.matchEvent(
      { key: 'b', code: key.code, ctrlKey: true, altKey: true },
      { 'menu:filter-gaussian-blur': 'Ctrl+Alt+B' }
    );
    expect(match?.id).toBe('menu:filter-gaussian-blur');
    expect(catalog().find((e) => e.id === 'menu.filter-gaussian-blur')?.shortcut).toBe('Ctrl+Alt+B');
  });

  it('lists Auto Actions and runs them by command', () => {
    const sets = createDefaultAutoActionSets();
    const command = buildAutoActionShortcutCommands(sets)[0];
    expect(command).toMatchObject({ id: 'auto-action:action-lineart-prep', category: 'Auto Actions' });
    expect(findAutoAction(sets, 'action-lineart-prep')?.name).toBe('Lineart Prep');
    const run = vi.fn(() => true);
    catalog(run)
      .find((e) => e.id === command.id)!
      .execute();
    expect(run).toHaveBeenCalledWith(command.id);
  });

  it('keeps their keys when a built-in preset is chosen', () => {
    const preset = BUILTIN_SHORTCUT_PRESETS.find((p) => p.id === 'builtin:krita')!;
    const { shortcuts } = resolvePresetSetup(preset, {
      'menu:filter-gaussian-blur': 'Ctrl+Alt+B',
      'auto-action:x': 'Alt+9',
    });
    expect(shortcuts['menu:filter-gaussian-blur']).toBe('Ctrl+Alt+B');
    expect(shortcuts['auto-action:x']).toBe('Alt+9');
  });

  it('registers layer.applyMask and layer.clear and maps layer-mask-apply', () => {
    const ids = new Set(DEFAULT_COMMANDS.map((c) => c.id));
    expect(ids.has('layer.applyMask')).toBe(true);
    expect(ids.has('layer.clear')).toBe(true);
    expect(MENU_ITEM_TO_SHORTCUT_ID['layer-mask-apply']).toBe('layer.applyMask');
  });
});
