import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type React from 'react';
import type { LayerItem } from '../../../types/editor';

vi.mock('react', async (importOriginal) =>
  (await import('../../../utils/__tests__/hookRunner')).mockReact(await importOriginal())
);

const {
  nativeFloodFillDocMock,
  nativeEncloseFillDocMock,
  nativePaintUnfilledDocMock,
  nativeEasyFillDocMock,
  nativeEasyFillPreviewMock,
  nativeShapeCommitMock,
  nativeShapePreviewMock,
  nativeGradientCommitMock,
  nativeGradientPreviewMock,
  nativeRetouchStepMock,
  nativeRetouchCommitMock,
  nativeRasterizeBezierMock,
  nativeEditVectorLayerMock,
  nativeLiquifyBeginMock,
  nativeLiquifyStepMock,
} = vi.hoisted(() => ({
  nativeFloodFillDocMock: vi.fn(),
  nativeEncloseFillDocMock: vi.fn(),
  nativePaintUnfilledDocMock: vi.fn(),
  nativeEasyFillDocMock: vi.fn(),
  nativeEasyFillPreviewMock: vi.fn(),
  nativeShapeCommitMock: vi.fn(),
  nativeShapePreviewMock: vi.fn(),
  nativeGradientCommitMock: vi.fn(),
  nativeGradientPreviewMock: vi.fn(),
  nativeRetouchStepMock: vi.fn(),
  nativeRetouchCommitMock: vi.fn(),
  nativeRasterizeBezierMock: vi.fn(),
  nativeEditVectorLayerMock: vi.fn(),
  nativeLiquifyBeginMock: vi.fn(),
  nativeLiquifyStepMock: vi.fn(async () => null),
}));

vi.mock('../../../utils/nativeEngineBridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/nativeEngineBridge')>();
  return {
    ...actual,
    nativeFloodFillDoc: nativeFloodFillDocMock,
    nativeEncloseFillDoc: nativeEncloseFillDocMock,
    nativePaintUnfilledDoc: nativePaintUnfilledDocMock,
    nativeEasyFillDoc: nativeEasyFillDocMock,
    nativeEasyFillPreview: nativeEasyFillPreviewMock,
    nativeShapeCommit: nativeShapeCommitMock,
    nativeShapePreview: nativeShapePreviewMock,
    nativeGradientCommit: nativeGradientCommitMock,
    nativeGradientPreview: nativeGradientPreviewMock,
    nativeRetouchStep: nativeRetouchStepMock,
    nativeRetouchCommit: nativeRetouchCommitMock,
    nativeRasterizeBezier: nativeRasterizeBezierMock,
    nativeEditVectorLayer: nativeEditVectorLayerMock,
    nativeLiquifyBegin: nativeLiquifyBeginMock,
    nativeLiquifyStepGpu: nativeLiquifyStepMock,
    nativeClearToolPreview: vi.fn(async () => {}),
  };
});

import { documentStoreActions, useToolStore } from '../../../stores';
import { renderHook, resetHooks } from '../../../utils/__tests__/hookRunner';
import { useShapeAndFillTools, type UseShapeAndFillToolsParams } from '../useShapeAndFillTools';
import { useGradientTool } from '../useGradientTool';
import { useRetouchTool } from '../useRetouchTool';
import { usePenTool } from '../usePenTool';

type PtEvent = React.PointerEvent<HTMLElement> & { x: number; y: number };
const ev = (x: number, y: number, type = 'pointerdown', extra: Record<string, unknown> = {}) =>
  ({
    type,
    x,
    y,
    pointerId: 1,
    pressure: 1,
    altKey: false,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    preventDefault() {},
    target: {},
    currentTarget: {},
    ...extra,
  }) as unknown as PtEvent;

const maskedRasterLayer = {
  id: 'art',
  name: 'Art',
  type: 'raster',
  visible: true,
  locked: false,
  opacity: 1,
  hasMask: true,
  maskEnabled: true,
} as LayerItem;

const maskedVectorLayer = {
  id: 'vec-1',
  name: 'Vector',
  type: 'vector',
  visible: true,
  locked: false,
  opacity: 1,
  blendMode: 'normal',
  parentId: null,
  hasMask: true,
  maskEnabled: true,
  vectorStrokes: [],
} as LayerItem;

const maskedFolder = {
  id: 'folder-1',
  name: 'Folder',
  type: 'folder',
  visible: true,
  locked: false,
  opacity: 1,
  hasMask: true,
  maskEnabled: true,
} as LayerItem;

describe('Layer Mask routing (Fill, Gradient, Shape, Bézier) and hard block (Retouch, Easy Fill)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetHooks();
    vi.stubGlobal('window', {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });
    documentStoreActions.setActiveEditTarget('mask');
    nativeFloodFillDocMock.mockResolvedValue({ modified: true, layerId: 'art', dirtyRect: { x: 0, y: 0, width: 10, height: 10 }, filledPixels: 100 });
    nativeEncloseFillDocMock.mockResolvedValue({ modified: true, layerId: 'art', dirtyRect: { x: 0, y: 0, width: 10, height: 10 }, filledPixels: 100 });
    nativePaintUnfilledDocMock.mockResolvedValue({ modified: true, layerId: 'art', dirtyRect: { x: 0, y: 0, width: 10, height: 10 }, filledPixels: 100 });
    nativeEasyFillDocMock.mockResolvedValue({ modified: true, layerId: 'art', dirtyRect: { x: 0, y: 0, width: 10, height: 10 }, filledPixels: 100 });
    nativeEasyFillPreviewMock.mockResolvedValue(null);
    nativeShapeCommitMock.mockResolvedValue({ modified: true, layerId: 'art', dirtyRect: { x: 0, y: 0, width: 10, height: 10 } });
    nativeShapePreviewMock.mockResolvedValue({ x: 0, y: 0, width: 10, height: 10 });
    nativeGradientCommitMock.mockResolvedValue({ modified: true, layerId: 'art', dirtyRect: { x: 0, y: 0, width: 10, height: 10 } });
    nativeGradientPreviewMock.mockResolvedValue({ x: 0, y: 0, width: 10, height: 10 });
    nativeRetouchStepMock.mockResolvedValue({ x: 0, y: 0, width: 10, height: 10 });
    nativeRetouchCommitMock.mockResolvedValue({ modified: true, layerId: 'art', dirtyRect: { x: 0, y: 0, width: 10, height: 10 } });
    nativeRasterizeBezierMock.mockResolvedValue({ modified: true, layerId: 'vec-1', dirtyRect: { x: 0, y: 0, width: 10, height: 10 } });
    nativeEditVectorLayerMock.mockResolvedValue({ modified: true, layerId: 'vec-1', dirtyRect: { x: 0, y: 0, width: 10, height: 10 } });
  });

  afterEach(() => {
    documentStoreActions.setActiveEditTarget('layer');
    vi.unstubAllGlobals();
  });

  function renderShapeFill(activeLayer: LayerItem = maskedRasterLayer, showToast = vi.fn()) {
    return renderHook(() =>
      useShapeAndFillTools({
        dimensions: { width: 200, height: 200, dpi: 300 },
        colorMode: 'color',
        layers: [activeLayer],
        activeLayer,
        activeLayerId: activeLayer.id,
        selectedLayerIds: [activeLayer.id],
        selection: null,
        isLayerEffectivelyVisible: () => true,
        getEffectiveOpacity: () => 1,
        getCanvasCoords: (e) => ({ x: (e as PtEvent).x, y: (e as PtEvent).y }),
        setActiveLayerId: vi.fn(),
        upsertTextLayer: vi.fn() as unknown as UseShapeAndFillToolsParams['upsertTextLayer'],
        createFrameFolder: vi.fn() as unknown as UseShapeAndFillToolsParams['createFrameFolder'],
        divideFrameFolder: vi.fn() as unknown as UseShapeAndFillToolsParams['divideFrameFolder'],
        updateLayerThumbnail: vi.fn(),
        pushHistoryStep: vi.fn(),
        showToast,
      })
    );
  }

  it('absolutely blocks Retouch (all modes + Alt+Click clone source) on enabled and disabled Layer Masks', () => {
    for (const maskEnabled of [true, false]) {
      const layer = { ...maskedRasterLayer, maskEnabled } as LayerItem;
      const showToast = vi.fn();
      useToolStore.setState({
        tool: 'retouch',
        retouchSettings: { ...useToolStore.getState().retouchSettings, mode: 'clone-stamp' },
      });
      const hook = renderHook(() =>
        useRetouchTool({
          dimensions: { width: 200, height: 200, dpi: 300 },
          colorMode: 'color',
          layers: [layer],
          activeLayer: layer,
          activeLayerId: layer.id,
          selectedLayerIds: [layer.id],
          selection: null,
          isLayerEffectivelyVisible: () => true,
          getEffectiveOpacity: () => 1,
          getCanvasCoords: (e) => ({ x: (e as PtEvent).x, y: (e as PtEvent).y }),
          updateLayerThumbnail: vi.fn(),
          pushHistoryStep: vi.fn(),
          showToast,
        })
      );

      // Even Alt+Click source picking is blocked on a mask (silently, without toast)
      hook.handleRetouchPointerDown(ev(40, 40, 'pointerdown', { altKey: true }), { x: 40, y: 40 });
      expect(showToast).not.toHaveBeenCalled();
      expect(nativeRetouchStepMock).not.toHaveBeenCalled();
      resetHooks();
    }
  });

  it('absolutely blocks Easy Fill on enabled and disabled Layer Masks without starting preview or commit', () => {
    for (const maskEnabled of [true, false]) {
      const layer = { ...maskedRasterLayer, maskEnabled } as LayerItem;
      const showToast = vi.fn();
      useToolStore.setState({ tool: 'easy-fill', primaryColor: '#000000', isTransparentColor: false });
      const hook = renderShapeFill(layer, showToast);
      hook.handleShapeFillPointerDown(ev(40, 40, 'pointerdown'), { x: 40, y: 40 });
      expect(showToast).not.toHaveBeenCalled();
      expect(nativeEasyFillPreviewMock).not.toHaveBeenCalled();
      expect(nativeEasyFillDocMock).not.toHaveBeenCalled();
      resetHooks();
    }
  });

  it('routes Flood Fill, Enclose & Fill, and Paint Unfilled to the Layer Mask (including on Folders) and blocks disabled masks', () => {
    // 1. Flood Fill on a masked Folder
    useToolStore.setState({
      tool: 'fill',
      primaryColor: '#000000',
      isTransparentColor: false,
      fillSettings: { ...useToolStore.getState().fillSettings, method: 'refer-active' },
    });
    const showToast = vi.fn();
    renderShapeFill(maskedFolder, showToast).handleShapeFillPointerDown(ev(50, 50, 'pointerdown'), { x: 50, y: 50 });
    expect(showToast).not.toHaveBeenCalled();
    expect(nativeFloodFillDocMock).toHaveBeenCalledTimes(1);
    expect(nativeFloodFillDocMock.mock.calls[0][0]).toMatchObject({
      layerId: 'folder-1',
      targetMask: true,
    });

    // 2. Enclose & Fill on masked raster layer
    resetHooks();
    useToolStore.setState({
      tool: 'fill',
      primaryColor: '#000000',
      isTransparentColor: false,
      fillSettings: { ...useToolStore.getState().fillSettings, method: 'enclose-and-fill' },
    });
    renderShapeFill().handleShapeFillPointerDown(ev(10, 10, 'pointerdown'), { x: 10, y: 10 });
    renderShapeFill().handleShapeFillPointerMove(ev(80, 10, 'pointermove'));
    renderShapeFill().handleShapeFillPointerMove(ev(50, 80, 'pointermove'));
    renderShapeFill().handleShapeFillPointerUp(ev(50, 80, 'pointerup'), { x: 50, y: 80 });
    expect(nativeEncloseFillDocMock).toHaveBeenCalledTimes(1);
    expect(nativeEncloseFillDocMock.mock.calls[0][0]).toMatchObject({
      layerId: 'art',
      targetMask: true,
    });

    // 3. Paint Unfilled with Transparent Ink on masked raster layer
    resetHooks();
    useToolStore.setState({
      tool: 'fill',
      primaryColor: '#ff0000',
      isTransparentColor: true,
      fillSettings: { ...useToolStore.getState().fillSettings, method: 'paint-unfilled' },
    });
    renderShapeFill().handleShapeFillPointerDown(ev(20, 20, 'pointerdown'), { x: 20, y: 20 });
    renderShapeFill().handleShapeFillPointerMove(ev(40, 20, 'pointermove'));
    renderShapeFill().handleShapeFillPointerUp(ev(40, 20, 'pointerup'), { x: 40, y: 20 });
    expect(nativePaintUnfilledDocMock).toHaveBeenCalledTimes(1);
    expect(nativePaintUnfilledDocMock.mock.calls[0][0]).toMatchObject({
      layerId: 'art',
      targetMask: true,
      color: '#00000000',
    });

    // 4. Disabled mask blocks Flood Fill
    resetHooks();
    nativeFloodFillDocMock.mockClear();
    const disToast = vi.fn();
    useToolStore.setState({
      tool: 'fill',
      fillSettings: { ...useToolStore.getState().fillSettings, method: 'refer-all' },
    });
    renderShapeFill({ ...maskedRasterLayer, maskEnabled: false }, disToast).handleShapeFillPointerDown(
      ev(50, 50, 'pointerdown'),
      { x: 50, y: 50 }
    );
    expect(disToast).toHaveBeenCalledWith('Layer mask is disabled');
    expect(nativeFloodFillDocMock).not.toHaveBeenCalled();
  });

  it('routes Shape to the Layer Mask (including on Folders) and blocks disabled masks', () => {
    useToolStore.setState({
      tool: 'shape',
      primaryColor: '#ff0000',
      isTransparentColor: false,
    });
    const showToast = vi.fn();
    renderShapeFill(maskedFolder, showToast).handleShapeFillPointerDown(ev(10, 10, 'pointerdown'), { x: 10, y: 10 });
    renderShapeFill(maskedFolder, showToast).handleShapeFillPointerUp(ev(80, 80, 'pointerup'), { x: 80, y: 80 });
    expect(showToast).not.toHaveBeenCalled();
    expect(nativeShapeCommitMock).toHaveBeenCalledTimes(1);
    expect(nativeShapeCommitMock.mock.calls[0][0]).toMatchObject({
      layerId: 'folder-1',
      targetMask: true,
    });

    // Disabled mask blocks Shape
    resetHooks();
    nativeShapeCommitMock.mockClear();
    const disToast = vi.fn();
    renderShapeFill({ ...maskedRasterLayer, maskEnabled: false }, disToast).handleShapeFillPointerDown(
      ev(10, 10, 'pointerdown'),
      { x: 10, y: 10 }
    );
    expect(disToast).toHaveBeenCalledWith('Layer mask is disabled');
    expect(nativeShapeCommitMock).not.toHaveBeenCalled();
  });

  it('routes Gradient (Linear) to the Layer Mask (including on Folders) and blocks disabled masks', () => {
    useToolStore.setState({
      tool: 'gradient',
      primaryColor: '#000000',
      secondaryColor: '#ffffff',
      gradientSettings: { ...useToolStore.getState().gradientSettings, type: 'linear' },
    });
    const showToast = vi.fn();
    const renderGrad = (layer: LayerItem, toast = showToast) =>
      renderHook(() =>
        useGradientTool({
          dimensions: { width: 200, height: 200, dpi: 300 },
          colorMode: 'color',
          layers: [layer],
          activeLayer: layer,
          activeLayerId: layer.id,
          selectedLayerIds: [layer.id],
          selection: null,
          zoomRef: { current: 1 },
          isLayerEffectivelyVisible: () => true,
          getCanvasCoords: (e) => ({ x: (e as PtEvent).x, y: (e as PtEvent).y }),
          updateLayerThumbnail: vi.fn(),
          pushHistoryStep: vi.fn(),
          showToast: toast,
        })
      );

    renderGrad(maskedFolder).handleGradientPointerDown(ev(10, 10, 'pointerdown'), { x: 10, y: 10 });
    renderGrad(maskedFolder).handleGradientPointerUp(ev(100, 10, 'pointerup'), { x: 100, y: 10 });
    expect(showToast).not.toHaveBeenCalled();
    expect(nativeGradientCommitMock).toHaveBeenCalledTimes(1);
    expect(nativeGradientCommitMock.mock.calls[0][0]).toMatchObject({
      layerId: 'folder-1',
      targetMask: true,
    });

    // Disabled mask blocks Gradient
    resetHooks();
    nativeGradientCommitMock.mockClear();
    const disToast = vi.fn();
    renderGrad({ ...maskedRasterLayer, maskEnabled: false }, disToast).handleGradientPointerDown(
      ev(10, 10, 'pointerdown'),
      { x: 10, y: 10 }
    );
    expect(disToast).toHaveBeenCalledWith('Layer mask is disabled');
    expect(nativeGradientCommitMock).not.toHaveBeenCalled();

    // Disabled mask blocks handleInitGradientMesh without initializing mesh or preview
    resetHooks();
    nativeGradientPreviewMock.mockClear();
    const meshDisToast = vi.fn();
    useToolStore.setState({
      gradientSettings: { ...useToolStore.getState().gradientSettings, type: 'mesh' },
    });
    const disabledGradHook = renderGrad(
      { ...maskedRasterLayer, maskEnabled: false },
      meshDisToast
    );
    disabledGradHook.handleInitGradientMesh();
    const afterDisabledInit = renderGrad(
      { ...maskedRasterLayer, maskEnabled: false },
      meshDisToast
    );
    expect(meshDisToast).toHaveBeenCalledWith('Layer mask is disabled');
    expect(afterDisabledInit.gradientMesh).toBeNull();
    expect(nativeGradientPreviewMock).not.toHaveBeenCalled();

    // Enabled mask allows handleInitGradientMesh to initialize the mesh
    resetHooks();
    const meshEnToast = vi.fn();
    renderGrad(maskedRasterLayer, meshEnToast).handleInitGradientMesh();
    const afterEnabledInit = renderGrad(maskedRasterLayer, meshEnToast);
    expect(meshEnToast).not.toHaveBeenCalled();
    expect(afterEnabledInit.gradientMesh).not.toBeNull();
  });

  it('routes Bézier Pen on a Vector Layer Mask into nativeRasterizeBezier (targetMask: true) instead of vectorStrokes', () => {
    useToolStore.setState({
      tool: 'pen',
      primaryColor: '#000000',
      isTransparentColor: false,
      penSettings: {
        ...useToolStore.getState().penSettings,
        mode: 'draw',
        strokeEnabled: true,
        fillEnabled: false,
      },
    });
    const vecLayer = { ...maskedVectorLayer, vectorStrokes: [] } as LayerItem;
    const showToast = vi.fn();
    const renderPen = (layer: LayerItem = vecLayer, toast = showToast) =>
      renderHook(() =>
        usePenTool({
          dimensions: { width: 200, height: 200, dpi: 300 },
          colorMode: 'color',
          layers: [layer],
          activeLayer: layer,
          activeLayerId: layer.id,
          selectedLayerIds: [layer.id],
          selection: null,
          zoomRef: { current: 1 },
          isLayerEffectivelyVisible: () => true,
          getCanvasCoords: (e) => ({ x: (e as PtEvent).x, y: (e as PtEvent).y }),
          updateLayerThumbnail: vi.fn(),
          showToast: toast,
        })
      );

    renderPen().handlePenPointerDown(ev(10, 10, 'pointerdown'), { x: 10, y: 10 });
    renderPen().handlePenPointerDown(ev(80, 80, 'pointerdown'), { x: 80, y: 80 });
    renderPen().handleCommitPenPath();

    expect(showToast).not.toHaveBeenCalled();
    expect(nativeEditVectorLayerMock).not.toHaveBeenCalled();
    expect(vecLayer.vectorStrokes).toHaveLength(0);
    expect(nativeRasterizeBezierMock).toHaveBeenCalledTimes(1);
    expect(nativeRasterizeBezierMock.mock.calls[0][0]).toMatchObject({
      layerId: 'vec-1',
      targetMask: true,
    });

    // Disabled mask blocks Bézier Pen
    resetHooks();
    nativeRasterizeBezierMock.mockClear();
    const disToast = vi.fn();
    renderPen({ ...vecLayer, maskEnabled: false }, disToast).handlePenPointerDown(
      ev(10, 10, 'pointerdown'),
      { x: 10, y: 10 }
    );
    expect(disToast).toHaveBeenCalledWith('Layer mask is disabled');
    expect(nativeRasterizeBezierMock).not.toHaveBeenCalled();
  });

  it('never warps the layer when Liquify could not start on its mask', async () => {
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    useToolStore.setState((s) => ({
      tool: 'liquify',
      liquifySettings: { ...s.liquifySettings, mode: 'expand' },
    }));
    const press = async () => {
      resetHooks();
      nativeLiquifyStepMock.mockClear();
      renderShapeFill().handleShapeFillPointerDown(ev(50, 50, 'pointerdown'), { x: 50, y: 50 });
      await new Promise((resolve) => setTimeout(resolve, 0));
    };

    nativeLiquifyBeginMock.mockResolvedValue(['art']);
    await press();
    expect(nativeLiquifyBeginMock).toHaveBeenCalledWith(false, ['art'], true);
    expect(nativeLiquifyStepMock).toHaveBeenCalledTimes(1);

    nativeLiquifyBeginMock.mockRejectedValue('No editable layer mask available for Liquify');
    await press();
    expect(nativeLiquifyStepMock).not.toHaveBeenCalled();
    vi.mocked(console.warn).mockRestore();
  });
});
