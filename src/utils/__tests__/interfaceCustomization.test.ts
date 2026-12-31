import { beforeEach, describe, expect, it } from 'vitest';
import { uiStoreActions, useToolStore, useUiStore, useWorkspaceStore, workspaceStoreActions } from '../../stores';
import {
  DEFAULT_TOOL_STRIP_ORDER,
  createDefaultToolStripConfig,
  getHiddenToolIds,
  getVisibleToolIds,
  sanitizeToolStripConfig,
} from '../interfaceCustomization';
import {
  DEFAULT_ILLUSTRATION_LAYOUT,
  cloneLayout,
  detachPanelToFloatingInLayout,
  dockFloatingPanelInLayout,
  findPanelLocation,
  listVisiblePanelIds,
  mirrorWorkspaceLayout,
  movePanelInLayout,
  removePanelFromLayout,
  sanitizeInterfaceSetup,
  sanitizeLayout,
} from '../workspacePresets';
import { activateSubToolPreset } from '../subToolNavigation';
import { TOP_DOCK_COL_ID } from '../../types/workspace';

describe('top dock', () => {
  it('takes a panel from a side column and gives it back', () => {
    const top = movePanelInLayout(DEFAULT_ILLUSTRATION_LAYOUT, 'tools', { side: 'top' });
    expect(top.topDock?.cells.map((c) => c.panelIds)).toEqual([['tools']]);
    expect(findPanelLocation(top, 'tools')?.colId).toBe(TOP_DOCK_COL_ID);
    expect(listVisiblePanelIds(top)).toEqual(listVisiblePanelIds(DEFAULT_ILLUSTRATION_LAYOUT));

    const back = movePanelInLayout(top, 'tools', { side: 'left' });
    expect(back.topDock).toBeUndefined();
    expect(findPanelLocation(back, 'tools')?.colId).not.toBe(TOP_DOCK_COL_ID);
  });

  it('is independent of the bottom dock', () => {
    let layout = movePanelInLayout(DEFAULT_ILLUSTRATION_LAYOUT, 'tools', { side: 'top' });
    layout = movePanelInLayout(layout, 'layers', { side: 'bottom' });
    expect(layout.topDock?.cells).toHaveLength(1);
    expect(layout.bottomDock?.cells.flatMap((c) => c.panelIds)).toContain('layers');
    layout = removePanelFromLayout(layout, 'layers');
    expect(layout.topDock?.cells).toHaveLength(1);
  });

  it('survives cloning, mirroring, floating, and loading', () => {
    const top = movePanelInLayout(DEFAULT_ILLUSTRATION_LAYOUT, 'tools', { side: 'top' });
    expect(cloneLayout(top)).toEqual(top);
    expect(mirrorWorkspaceLayout(top).topDock?.cells[0].panelIds).toEqual(['tools']);
    expect(sanitizeLayout(JSON.parse(JSON.stringify(top)))?.topDock).toEqual(top.topDock);

    const floating = detachPanelToFloatingInLayout(top, 'tools', { x: 80, y: 80 });
    expect(floating.topDock).toBeUndefined();
    const id = floating.floatingPanels?.find((p) => p.panelIds.includes('tools'))?.id ?? '';
    const docked = dockFloatingPanelInLayout(floating, id, { side: 'top' });
    expect(docked.topDock?.cells[0].panelIds).toEqual(['tools']);
  });

  it('is not added to layouts that never had it', () => {
    const old = JSON.parse(JSON.stringify(DEFAULT_ILLUSTRATION_LAYOUT));
    expect(sanitizeLayout(old)).not.toHaveProperty('topDock');
  });
});

describe('sanitizers', () => {
  it('repairs a damaged toolbar without losing tools', () => {
    const config = sanitizeToolStripConfig({
      order: ['eraser', 'eraser', 'nonsense', 'brush'],
      hidden: ['fill', 7],
      size: 'enormous',
      labels: 'below',
      looks: { brush: { label: '  Ink  ', icon: 'no-such-icon', tint: 'plaid' } },
    });
    expect(config.order.indexOf('eraser')).toBeLessThan(config.order.indexOf('brush'));
    expect(new Set(config.order)).toEqual(new Set(DEFAULT_TOOL_STRIP_ORDER));
    expect(config.hidden).toEqual(['fill']);
    expect(config.size).toBe('standard');
    expect(config.labels).toBe('below');
    expect(config.looks.brush?.label).toBe('Ink');
    expect(config.looks.brush?.tint).toBeUndefined();
  });

  it('reads nothing from files made before there was anything to customize', () => {
    expect(
      Object.values(sanitizeInterfaceSetup({ name: 'Old', layout: {} })).filter((v) => v !== undefined)
    ).toEqual([]);
  });
});

describe('interface in the workspace store', () => {
  beforeEach(() => {
    workspaceStoreActions.resetWorkspace();
    workspaceStoreActions.resetToolStrip();
    workspaceStoreActions.resetCommandBar();
    workspaceStoreActions.resetQuickAccessItems();
    workspaceStoreActions.setQuickAccessTileSize('small');
    uiStoreActions.updateAppearance({ layerThumbSize: 'standard' });
  });

  it('starts with the toolbar as it always was', () => {
    const { toolStrip } = useWorkspaceStore.getState();
    expect(toolStrip).toEqual(createDefaultToolStripConfig());
    expect(getVisibleToolIds(toolStrip)).toEqual([...DEFAULT_TOOL_STRIP_ORDER]);
  });

  it('hides a tool, brings it back, and reorders', () => {
    workspaceStoreActions.setToolVisible('fill', false);
    let { toolStrip } = useWorkspaceStore.getState();
    expect(getVisibleToolIds(toolStrip)).not.toContain('fill');
    expect(getHiddenToolIds(toolStrip)).toContain('fill');

    workspaceStoreActions.setToolVisible('fill', true);
    workspaceStoreActions.moveTool('fill', 'brush');
    ({ toolStrip } = useWorkspaceStore.getState());
    expect(getVisibleToolIds(toolStrip).slice(0, 2)).toEqual(['fill', 'brush']);
  });

  it('undoes the last interface change', () => {
    workspaceStoreActions.setToolVisible('fill', false);
    expect(useWorkspaceStore.getState().canUndoInterface).toBe(true);
    workspaceStoreActions.undoInterfaceChange();
    expect(getVisibleToolIds(useWorkspaceStore.getState().toolStrip)).toContain('fill');
  });

  const customize = () => {
    workspaceStoreActions.movePanel('tools', { side: 'top' });
    workspaceStoreActions.updateToolStrip({ size: 'large', labels: 'below' });
    workspaceStoreActions.setToolLook('brush', { label: 'Ink' });
    workspaceStoreActions.setPanelLook('layers', { label: 'Stack' });
    workspaceStoreActions.setCommandBarLabels(true);
    workspaceStoreActions.toggleHeaderButton('appearance');
    workspaceStoreActions.setQuickAccessTileSize('large');
    workspaceStoreActions.addQuickAccessItem({
      id: 'my-liner',
      kind: 'brush-setup',
      label: 'My liner',
      brushPresetId: useToolStore.getState().activePresetId,
      brushSize: 12,
      brushOpacity: 0.8,
    });
    uiStoreActions.updateAppearance({ layerThumbSize: 'huge' });
  };
  const wipe = () => {
    workspaceStoreActions.resetWorkspace();
    workspaceStoreActions.resetToolStrip();
    workspaceStoreActions.resetCommandBar();
    workspaceStoreActions.resetQuickAccessItems();
    workspaceStoreActions.setQuickAccessTileSize('small');
    workspaceStoreActions.setPanelLook('layers', { label: undefined });
    uiStoreActions.updateAppearance({ layerThumbSize: 'standard' });
  };
  const expectCustomized = () => {
    const s = useWorkspaceStore.getState();
    expect(s.layout.topDock?.cells[0].panelIds).toEqual(['tools']);
    expect(s.toolStrip).toMatchObject({ size: 'large', labels: 'below' });
    expect(s.toolStrip.looks.brush?.label).toBe('Ink');
    expect(s.panelLooks.layers?.label).toBe('Stack');
    expect(s.commandBarLabels).toBe(true);
    expect(s.headerButtonIds).toContain('appearance');
    expect(s.quickAccessTileSize).toBe('large');
    expect(s.quickAccessItems.find((i) => i.id === 'my-liner')).toMatchObject({
      kind: 'brush-setup',
      brushSize: 12,
      brushOpacity: 0.8,
    });
    expect(useUiStore.getState().appSettings.appearance.layerThumbSize).toBe('huge');
  };

  it('keeps everything in a saved workspace', () => {
    customize();
    const saved = workspaceStoreActions.saveCustomWorkspace('Mine');
    wipe();
    workspaceStoreActions.loadCustomWorkspace(saved.id);
    expectCustomized();
  });

  it('keeps everything in an .inkworkspace file', () => {
    customize();
    const saved = workspaceStoreActions.saveCustomWorkspace('Mine');
    const json = workspaceStoreActions.exportWorkspaceBundleJson({ profileId: saved.id });
    wipe();
    expect(json).toBeTruthy();
    workspaceStoreActions.importWorkspaceBundleJson(json as string);
    expectCustomized();
  });
});

describe('brush, size, and opacity button', () => {
  it('selects the brush with its own size and opacity', () => {
    const id = useToolStore.getState().activePresetId;
    expect(activateSubToolPreset(id, [], { size: 33, opacity: 0.4 })).not.toBeNull();
    expect(useToolStore.getState().brushSettings).toMatchObject({ preset: id, size: 33, opacity: 0.4 });
  });
});
