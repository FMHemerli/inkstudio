import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayerItem } from '../../types/editor';
import { documentStoreActions, INITIAL_FILTER_MODAL_STATE, uiStoreActions, useUiStore } from '../../stores';
import { renderHook, resetHooks } from './hookRunner';

vi.mock('react', async (importOriginal) =>
  (await import('./hookRunner')).mockReact(await importOriginal())
);

const {
  nativeImageOpPreviewMock,
  nativeImageOpApplyMock,
  nativeLayerHistogramMock,
  nativeClearToolPreviewMock,
} = vi.hoisted(() => ({
  nativeImageOpPreviewMock: vi.fn(),
  nativeImageOpApplyMock: vi.fn(),
  nativeLayerHistogramMock: vi.fn(),
  nativeClearToolPreviewMock: vi.fn(),
}));

vi.mock('../nativeEngineBridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../nativeEngineBridge')>();
  return {
    ...actual,
    nativeImageOpPreview: nativeImageOpPreviewMock,
    nativeImageOpApply: nativeImageOpApplyMock,
    nativeLayerHistogram: nativeLayerHistogramMock,
    nativeClearToolPreview: nativeClearToolPreviewMock,
  };
});

import { useTonalAndFilterActions } from '../../hooks/useTonalAndFilterActions';
import { useAppMenuSections, type UseAppMenuSectionsParams } from '../../hooks/useAppMenuSections';

const DIMS = { width: 256, height: 256, dpi: 72 };

function makeLayer(over: Partial<LayerItem> & { id: string }): LayerItem {
  return {
    name: over.id,
    type: 'raster',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    parentId: null,
    ...over,
  } as LayerItem;
}

function renderTonalActions(options: {
  layers: LayerItem[];
  activeLayer: LayerItem | undefined;
  selectedLayerIds?: string[];
  showToast?: (msg: string) => void;
}) {
  const showToast = options.showToast ?? vi.fn<(msg: string) => void>();
  const updateLayerThumbnail = vi.fn();
  const hook = renderHook(() =>
    useTonalAndFilterActions({
      hasOpenDocument: true,
      dimensions: DIMS,
      colorMode: 'color',
      layers: options.layers,
      activeLayer: options.activeLayer,
      activeLayerId: options.activeLayer?.id ?? '',
      selectedLayerIds: options.selectedLayerIds ?? (options.activeLayer ? [options.activeLayer.id] : []),
      selection: null,
      setActiveLayerId: vi.fn(),
      updateLayerThumbnail,
      handleCommitFloatingSelection: vi.fn(),
      pushHistoryStepRef: { current: null },
      addLayer: vi.fn() as never,
      pasteLayerFromCanvas: vi.fn(),
      addAdjustmentLayer: vi.fn(),
      updateAdjustmentData: vi.fn(),
      updateLayerStyles: vi.fn(),
      previewLayerStyles: vi.fn(),
      fillScreentoneSelection: vi.fn() as never,
      applyExpressionColorOfPreview: vi.fn(),
      applyLayerColorPermanently: vi.fn(),
      convertLayer: vi.fn(),
      showToast,
    })
  );
  return { hook, showToast, updateLayerThumbnail };
}

function getMenuItems(layers: LayerItem[], activeLayer: LayerItem, selectedLayerIds = [activeLayer.id]) {
  const params = new Proxy(
    {
      hasOpenDocument: true,
      layers,
      activeLayer,
      activeLayerId: activeLayer.id,
      selectedLayerIds,
      selection: null,
      colorMode: 'color',
      dimensions: DIMS,
      activeAnimationTimeline: null,
    } as unknown as UseAppMenuSectionsParams,
    {
      get(target, key: string) {
        if (key in target) return (target as unknown as Record<string, unknown>)[key];
        return vi.fn();
      },
    }
  );
  return renderHook(() => useAppMenuSections(params));
}

describe('Layer Mask filter & tonal routing and lock/disabled guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetHooks();
    documentStoreActions.setActiveEditTarget('layer');
    useUiStore.setState({
      filterModalState: { ...INITIAL_FILTER_MODAL_STATE },
      tonalModalState: {
        isOpen: false,
        type: 'brightness-contrast',
        targetLayerId: '',
        targetMask: false,
        beforeTileSnapshot: null,
        histograms: null,
        selectionMask: null,
        bounds: { x0: 0, y0: 0, x1: 0, y1: 0 },
      },
    });
    nativeImageOpPreviewMock.mockResolvedValue({ x: 0, y: 0, width: 256, height: 256 });
    nativeImageOpApplyMock.mockResolvedValue({
      modified: true,
      layerId: 'art',
      dirtyRect: { x: 0, y: 0, width: 256, height: 256 },
    });
    nativeLayerHistogramMock.mockResolvedValue({
      rgb: new Array(256).fill(1),
      luminance: new Array(256).fill(1),
      r: new Array(256).fill(1),
      g: new Array(256).fill(1),
      b: new Array(256).fill(1),
      totalOpaquePixels: 256,
    });
    nativeClearToolPreviewMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    documentStoreActions.setActiveEditTarget('layer');
  });

  it('routes filter preview, apply, tonal ops, and Levels histogram to Mask when activeEditTarget is mask', async () => {
    const masked = makeLayer({ id: 'art', hasMask: true, maskEnabled: true });
    documentStoreActions.setActiveEditTarget('mask');
    const { hook } = renderTonalActions({ layers: [masked], activeLayer: masked });

    // Open + preview + apply Gaussian Blur
    hook.handleOpenFilter('gaussian-blur');
    expect(useUiStore.getState().filterModalState).toMatchObject({
      isOpen: true,
      type: 'gaussian-blur',
      targetLayerId: 'art',
      targetMask: true,
    });

    hook.handleFilterPreviewChange('gaussian-blur', { radius: 8 }, true);
    expect(nativeImageOpPreviewMock).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'filter' }),
      'art',
      null,
      true
    );

    hook.handleApplyFilter('gaussian-blur', { radius: 8 });
    await new Promise((r) => setTimeout(r, 0));
    expect(nativeImageOpApplyMock).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'filter' }),
      'art',
      null,
      true
    );

    // Levels requests mask histogram
    hook.handleOpenTonalModal('level-correction');
    expect(nativeLayerHistogramMock).toHaveBeenCalledWith('art', null, true);

    // Reverse Gradient (Ctrl+I) targets mask
    nativeImageOpApplyMock.mockClear();
    hook.handleApplyReverseGradient();
    await new Promise((r) => setTimeout(r, 0));
    expect(nativeImageOpApplyMock).toHaveBeenCalledWith(
      { category: 'tonal', tonal: { kind: 'reverse-gradient' } },
      'art',
      null,
      true
    );
  });

  it('allows filters on masks of non-raster layers (Folder, Vector, Text, Adjustment) and blocks them in Layer mode', async () => {
    for (const type of ['folder', 'vector', 'text', 'adjustment'] as const) {
      const layer = makeLayer({ id: `l-${type}`, type, hasMask: true, maskEnabled: true });

      // Layer mode: blocked
      documentStoreActions.setActiveEditTarget('layer');
      const layerRun = renderTonalActions({ layers: [layer], activeLayer: layer });
      layerRun.hook.handleOpenFilter('edge-detect');
      expect(useUiStore.getState().filterModalState.isOpen).toBe(false);
      expect(layerRun.showToast).toHaveBeenCalled();

      // Mask mode: allowed
      resetHooks();
      documentStoreActions.setActiveEditTarget('mask');
      const maskRun = renderTonalActions({ layers: [layer], activeLayer: layer });
      maskRun.hook.handleOpenFilter('edge-detect');
      expect(useUiStore.getState().filterModalState).toMatchObject({
        isOpen: true,
        type: 'edge-detect',
        targetLayerId: layer.id,
        targetMask: true,
      });
      uiStoreActions.closeFilterModal();
      resetHooks();
    }
  });

  it('blocks filters on locked layers, locked groups, and disabled masks (both actions and menus)', () => {
    const lockedLayer = makeLayer({ id: 'locked', locked: true, hasMask: true, maskEnabled: true });
    const lockedGroup = makeLayer({ id: 'grp', type: 'folder', locked: true });
    const childInLockedGroup = makeLayer({
      id: 'child',
      parentId: 'grp',
      hasMask: true,
      maskEnabled: true,
    });
    const disabledMaskLayer = makeLayer({ id: 'dis', hasMask: true, maskEnabled: false });

    // 1. Locked layer in mask mode
    documentStoreActions.setActiveEditTarget('mask');
    const r1 = renderTonalActions({ layers: [lockedLayer], activeLayer: lockedLayer });
    r1.hook.handleOpenFilter('gaussian-blur');
    expect(useUiStore.getState().filterModalState.isOpen).toBe(false);
    expect(r1.showToast).toHaveBeenCalledWith('Layer is locked');

    // 2. Layer inside locked group in mask mode
    resetHooks();
    const r2 = renderTonalActions({
      layers: [lockedGroup, childInLockedGroup],
      activeLayer: childInLockedGroup,
    });
    r2.hook.handleOpenFilter('gaussian-blur');
    expect(useUiStore.getState().filterModalState.isOpen).toBe(false);
    expect(r2.showToast).toHaveBeenCalledWith('Group is locked');

    // 3. Disabled mask in mask mode
    resetHooks();
    const r3 = renderTonalActions({ layers: [disabledMaskLayer], activeLayer: disabledMaskLayer });
    r3.hook.handleOpenFilter('gaussian-blur');
    expect(useUiStore.getState().filterModalState.isOpen).toBe(false);
    expect(r3.showToast).toHaveBeenCalledWith('Layer mask is disabled');

    // Menu disabled states match
    resetHooks();
    const disMenus = getMenuItems([disabledMaskLayer], disabledMaskLayer);
    const filterSection = disMenus.find((s) => s.id === 'filter');
    expect(filterSection?.items.every((item) => item.disabled)).toBe(true);

    // Enabled mask on a Folder enables Filter and Tonal menus
    resetHooks();
    const folderMask = makeLayer({ id: 'f', type: 'folder', hasMask: true, maskEnabled: true });
    const folderMenus = getMenuItems([folderMask], folderMask);
    const folderFilter = folderMenus.find((s) => s.id === 'filter');
    expect(folderFilter?.items.every((item) => !item.disabled)).toBe(true);
    const editSection = folderMenus.find((s) => s.id === 'edit');
    const tonalItem = editSection?.items.find((i) => i.id === 'edit-tonal-correction');
    expect(tonalItem?.disabled).toBe(false);
  });

  it('ignores alphaLocked for Color to Alpha on a Mask, but enforces it on a Layer', () => {
    const alphaLocked = makeLayer({
      id: 'al',
      alphaLocked: true,
      hasMask: true,
      maskEnabled: true,
    });

    // Layer mode: blocked
    documentStoreActions.setActiveEditTarget('layer');
    const layerRun = renderTonalActions({ layers: [alphaLocked], activeLayer: alphaLocked });
    layerRun.hook.handleOpenFilter('color-to-alpha');
    expect(useUiStore.getState().filterModalState.isOpen).toBe(false);
    expect(layerRun.showToast).toHaveBeenCalledWith('Unlock transparent pixels to use Color to Alpha');

    // Mask mode: allowed
    resetHooks();
    documentStoreActions.setActiveEditTarget('mask');
    const maskRun = renderTonalActions({ layers: [alphaLocked], activeLayer: alphaLocked });
    maskRun.hook.handleOpenFilter('color-to-alpha');
    expect(useUiStore.getState().filterModalState).toMatchObject({
      isOpen: true,
      type: 'color-to-alpha',
      targetMask: true,
    });
  });

  it('falls back to Layer target when multiple layers are selected, and blocks mid-dialog lock', async () => {
    const l1 = makeLayer({ id: 'l1', hasMask: true, maskEnabled: true });
    const l2 = makeLayer({ id: 'l2', hasMask: true, maskEnabled: true });
    documentStoreActions.setActiveEditTarget('mask');

    const multiRun = renderTonalActions({
      layers: [l1, l2],
      activeLayer: l1,
      selectedLayerIds: ['l1', 'l2'],
    });
    multiRun.hook.handleOpenFilter('gaussian-blur');
    expect(useUiStore.getState().filterModalState).toMatchObject({
      isOpen: true,
      targetLayerId: 'l1',
      targetMask: false,
    });

    // Mid-dialog lock blocks Apply
    resetHooks();
    useUiStore.setState({
      filterModalState: {
        isOpen: true,
        type: 'gaussian-blur',
        targetLayerId: 'l1',
        targetMask: true,
      },
    });
    const lockedL1 = { ...l1, locked: true };
    const midLockRun = renderTonalActions({ layers: [lockedL1], activeLayer: lockedL1 });
    expect(midLockRun.hook.handleApplyFilter('gaussian-blur', { radius: 5 })).toBe(false);
    await Promise.resolve();
    expect(nativeImageOpApplyMock).not.toHaveBeenCalled();
    expect(midLockRun.showToast).toHaveBeenCalledWith('Layer is locked');
  });

  it('ignores stale Levels histogram responses when switching from Layer to Mask on the same layer', async () => {
    const masked = makeLayer({ id: 'art', hasMask: true, maskEnabled: true });
    const layerHist = {
      rgb: new Array(256).fill(11),
      luminance: new Array(256).fill(11),
      r: new Array(256).fill(11),
      g: new Array(256).fill(11),
      b: new Array(256).fill(11),
      totalOpaquePixels: 11,
    };
    const maskHist = {
      rgb: new Array(256).fill(77),
      luminance: new Array(256).fill(77),
      r: new Array(256).fill(77),
      g: new Array(256).fill(77),
      b: new Array(256).fill(77),
      totalOpaquePixels: 77,
    };

    let resolveLayer!: (v: typeof layerHist) => void;
    let resolveMask!: (v: typeof maskHist) => void;
    nativeLayerHistogramMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveLayer = resolve;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveMask = resolve;
          })
      );

    documentStoreActions.setActiveEditTarget('layer');
    const rLayer = renderTonalActions({ layers: [masked], activeLayer: masked });
    rLayer.hook.handleOpenTonalModal('level-correction');

    // Close and immediately reopen in Mask mode on the same layer
    rLayer.hook.handleTonalCancel();
    resetHooks();
    documentStoreActions.setActiveEditTarget('mask');
    const rMask = renderTonalActions({ layers: [masked], activeLayer: masked });
    rMask.hook.handleOpenTonalModal('level-correction');

    // Resolve Mask first, then stale Layer response arrives late
    resolveMask(maskHist);
    await Promise.resolve();
    await Promise.resolve();
    expect(useUiStore.getState().tonalModalState.histograms?.rgb[0]).toBe(77);

    resolveLayer(layerHist);
    await Promise.resolve();
    await Promise.resolve();
    expect(useUiStore.getState().tonalModalState.histograms?.rgb[0]).toBe(77);
  });

  it('guards handleTonalApply mid-dialog and returns boolean dispatch status from all apply handlers', async () => {
    const masked = makeLayer({ id: 'art', hasMask: true, maskEnabled: true });

    // 1. Mid-dialog disabled mask blocks handleTonalApply and returns false
    useUiStore.setState({
      tonalModalState: {
        isOpen: true,
        type: 'brightness-contrast',
        targetLayerId: 'art',
        targetMask: true,
        beforeTileSnapshot: null,
        histograms: null,
        selectionMask: null,
        bounds: { x0: 0, y0: 0, x1: 256, y1: 256 },
      },
    });
    const disabledMask = { ...masked, maskEnabled: false };
    const disRun = renderTonalActions({ layers: [disabledMask], activeLayer: disabledMask });
    expect(disRun.hook.handleTonalApply('brightness-contrast', { brightness: 10, contrast: 0 })).toBe(
      false
    );
    expect(nativeImageOpApplyMock).not.toHaveBeenCalled();
    expect(disRun.showToast).toHaveBeenCalledWith('Layer mask is disabled');
    expect(useUiStore.getState().tonalModalState.isOpen).toBe(true);

    // 2. Mid-dialog lock blocks handleTonalApply and returns false
    resetHooks();
    const lockedLayer = { ...masked, locked: true };
    const lockRun = renderTonalActions({ layers: [lockedLayer], activeLayer: lockedLayer });
    expect(lockRun.hook.handleTonalApply('brightness-contrast', { brightness: 10, contrast: 0 })).toBe(
      false
    );
    expect(nativeImageOpApplyMock).not.toHaveBeenCalled();
    expect(lockRun.showToast).toHaveBeenCalledWith('Layer is locked');

    // 3. Enabled mask allows handleTonalApply, handleApplyFilter, and handleApplyReverseGradient (all return true)
    resetHooks();
    documentStoreActions.setActiveEditTarget('mask');
    const okRun = renderTonalActions({ layers: [masked], activeLayer: masked });
    expect(okRun.hook.handleTonalApply('brightness-contrast', { brightness: 10, contrast: 0 })).toBe(
      true
    );
    expect(okRun.hook.handleApplyFilter('gaussian-blur', { radius: 4 })).toBe(true);
    expect(okRun.hook.handleApplyReverseGradient()).toBe(true);

    // 4. Disabled mask blocks handleApplyReverseGradient and returns false
    resetHooks();
    const revDisRun = renderTonalActions({ layers: [disabledMask], activeLayer: disabledMask });
    expect(revDisRun.hook.handleApplyReverseGradient()).toBe(false);
    expect(revDisRun.showToast).toHaveBeenCalledWith('Layer mask is disabled');
  });
});
