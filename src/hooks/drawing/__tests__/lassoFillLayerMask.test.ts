import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type React from 'react';
import type { LayerItem } from '../../../types/editor';

vi.mock('react', async (importOriginal) =>
  (await import('../../../utils/__tests__/hookRunner')).mockReact(await importOriginal())
);

const { nativeLassoFillDocMock } = vi.hoisted(() => ({
  nativeLassoFillDocMock: vi.fn(),
}));

vi.mock('../../../utils/nativeEngineBridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/nativeEngineBridge')>();
  return {
    ...actual,
    nativeLassoFillDoc: nativeLassoFillDocMock,
  };
});

import { documentStoreActions, useToolStore } from '../../../stores';
import { renderHook, resetHooks } from '../../../utils/__tests__/hookRunner';
import {
  resolveLassoPreviewColor,
  useShapeAndFillTools,
  type UseShapeAndFillToolsParams,
} from '../useShapeAndFillTools';

type PtEvent = React.PointerEvent<HTMLElement> & { x: number; y: number };
const ev = (x: number, y: number, type = 'pointerdown') =>
  ({
    type,
    x,
    y,
    pointerId: 1,
    preventDefault() {},
    currentTarget: {},
  }) as unknown as PtEvent;

const maskedRasterLayer = {
  id: 'art',
  name: 'Art',
  type: 'raster',
  visible: true,
  locked: false,
  opacity: 0.4,
  hasMask: true,
  maskEnabled: true,
} as LayerItem;

function renderTool(opts: {
  layers?: LayerItem[];
  activeLayer?: LayerItem;
  selectedLayerIds?: string[];
  showToast?: (msg: string) => void;
  updateLayerThumbnail?: (id: string, immediate?: boolean) => void;
} = {}) {
  const activeLayer = opts.activeLayer ?? maskedRasterLayer;
  const layers = opts.layers ?? [activeLayer];
  return renderHook(() =>
    useShapeAndFillTools({
      dimensions: { width: 200, height: 200, dpi: 300 },
      colorMode: 'color',
      layers,
      activeLayer,
      activeLayerId: activeLayer.id,
      selectedLayerIds: opts.selectedLayerIds ?? [activeLayer.id],
      selection: null,
      isLayerEffectivelyVisible: () => true,
      getCanvasCoords: (e: PtEvent) => ({ x: e.x, y: e.y }),
      updateLayerThumbnail: opts.updateLayerThumbnail ?? vi.fn(),
      showToast: opts.showToast ?? vi.fn(),
    } as unknown as UseShapeAndFillToolsParams)
  );
}

function setLassoFill(
  method: 'lasso' | 'lasso-erase',
  primaryColor = '#000000',
  isTransparentColor = false,
  opacity = 0.5
) {
  useToolStore.setState((s) => ({
    tool: 'fill',
    primaryColor,
    isTransparentColor,
    fillSettings: { ...s.fillSettings, method, opacity, antiAlias: true },
  }));
}

function drawTriangle(renderOpts?: Parameters<typeof renderTool>[0]) {
  renderTool(renderOpts).handleShapeFillPointerDown(ev(10, 10, 'pointerdown'), { x: 10, y: 10 });
  const afterDown = renderTool(renderOpts);
  afterDown.handleShapeFillPointerMove(ev(50, 10, 'pointermove'));
  const afterMove1 = renderTool(renderOpts);
  afterMove1.handleShapeFillPointerMove(ev(30, 50, 'pointermove'));
  const afterMove2 = renderTool(renderOpts);
  afterMove2.handleShapeFillPointerUp(ev(30, 50, 'pointerup'), { x: 30, y: 50 });
  return { afterDown, afterMove2 };
}

describe('Lasso Fill on Layer Mask', () => {
  const initialTool = useToolStore.getState();

  beforeEach(() => {
    resetHooks();
    nativeLassoFillDocMock.mockReset();
    nativeLassoFillDocMock.mockResolvedValue({
      modified: true,
      layerId: 'art',
      dirtyRect: { x: 10, y: 10, width: 40, height: 40 },
    });
    documentStoreActions.setActiveEditTarget('layer');
    vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    useToolStore.setState(initialTool);
    documentStoreActions.setActiveEditTarget('layer');
  });

  it('converts preview color to Rec.601 grayscale luminance when targeting a mask', () => {
    expect(resolveLassoPreviewColor('#ff0000', false)).toBe('#ff0000');
    expect(resolveLassoPreviewColor('#ffffff', true)).toBe('#ffffff');
    expect(resolveLassoPreviewColor('#000000', true)).toBe('#000000');
    // Rec.601 luminance of #ff0000 is floor((255*299 + 500)/1000) = 76 = 0x4c
    expect(resolveLassoPreviewColor('#ff0000', true)).toBe('#4c4c4c');
  });

  it('routes Lasso Fill to targetMask: true with grayscale preview and full tool opacity when mask is active', () => {
    documentStoreActions.setActiveEditTarget('mask');
    setLassoFill('lasso', '#ff0000', false, 0.5);

    const { afterDown, afterMove2 } = drawTriangle();
    expect(afterDown.lassoFillPreview?.color).toBe('#4c4c4c');
    expect(afterDown.lassoFillPreview?.opacity).toBeCloseTo(0.5);
    expect(afterMove2.lassoFillPreview?.color).toBe('#4c4c4c');
    expect(afterMove2.lassoFillPreview?.opacity).toBeCloseTo(0.5);

    expect(nativeLassoFillDocMock).toHaveBeenCalledTimes(1);
    expect(nativeLassoFillDocMock.mock.calls[0][0]).toMatchObject({
      color: '#ff0000',
      opacity: 0.5,
      layerId: 'art',
      targetMask: true,
    });
  });

  it.each([
    ['lasso-erase', 'lasso-erase' as const, false],
    ['transparent ink', 'lasso' as const, true],
  ])('routes %s on an active Layer Mask with #00000000 and targetMask: true', (_label, method, transparent) => {
    documentStoreActions.setActiveEditTarget('mask');
    setLassoFill(method, '#ffffff', transparent, 0.75);

    drawTriangle();
    expect(nativeLassoFillDocMock).toHaveBeenCalledTimes(1);
    expect(nativeLassoFillDocMock.mock.calls[0][0]).toMatchObject({
      color: '#00000000',
      opacity: 0.75,
      layerId: 'art',
      targetMask: true,
    });
  });

  it('allows Lasso Fill on a non-raster Folder or Adjustment layer that has a Layer Mask', () => {
    documentStoreActions.setActiveEditTarget('mask');
    setLassoFill('lasso', '#000000', false, 1.0);
    const showToast = vi.fn();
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

    drawTriangle({ activeLayer: maskedFolder, layers: [maskedFolder], showToast });
    expect(showToast).not.toHaveBeenCalled();
    expect(nativeLassoFillDocMock).toHaveBeenCalledTimes(1);
    expect(nativeLassoFillDocMock.mock.calls[0][0]).toMatchObject({
      layerId: 'folder-1',
      targetMask: true,
    });
  });

  it('targets the raster layer (targetMask: false) when activeEditTarget is layer or multi-select is active', () => {
    setLassoFill('lasso', '#22ccdd', false, 1.0);
    drawTriangle();
    expect(nativeLassoFillDocMock).toHaveBeenCalledTimes(1);
    expect(nativeLassoFillDocMock.mock.calls[0][0]).toMatchObject({
      layerId: 'art',
      targetMask: false,
    });

    nativeLassoFillDocMock.mockClear();
    documentStoreActions.setActiveEditTarget('mask');
    const secondLayer = {
      id: 'art-2',
      name: 'Art 2',
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 1,
    } as LayerItem;
    drawTriangle({
      layers: [maskedRasterLayer, secondLayer],
      activeLayer: maskedRasterLayer,
      selectedLayerIds: ['art', 'art-2'],
    });
    expect(nativeLassoFillDocMock).toHaveBeenCalledTimes(1);
    expect(nativeLassoFillDocMock.mock.calls[0][0]).toMatchObject({
      layerId: 'art',
      targetMask: false,
    });
  });

  it('rejects Lasso Fill on a mask inside a locked parent folder', () => {
    documentStoreActions.setActiveEditTarget('mask');
    setLassoFill('lasso', '#000000', false, 1.0);
    const showToast = vi.fn();
    const lockedFolder = {
      id: 'locked-folder',
      name: 'Locked Folder',
      type: 'folder',
      visible: true,
      locked: true,
      opacity: 1,
    } as LayerItem;
    const child = {
      ...maskedRasterLayer,
      id: 'child-masked',
      parentId: 'locked-folder',
    } as LayerItem;

    drawTriangle({
      layers: [lockedFolder, child],
      activeLayer: child,
      selectedLayerIds: ['child-masked'],
      showToast,
    });
    expect(showToast).toHaveBeenCalled();
    expect(nativeLassoFillDocMock).not.toHaveBeenCalled();
  });

  it('safely aborts on pointerUp if the mask was removed mid-drag instead of writing to the raster layer', () => {
    documentStoreActions.setActiveEditTarget('mask');
    setLassoFill('lasso', '#000000', false, 1.0);

    renderTool().handleShapeFillPointerDown(ev(10, 10, 'pointerdown'), { x: 10, y: 10 });
    renderTool().handleShapeFillPointerMove(ev(50, 10, 'pointermove'));
    renderTool().handleShapeFillPointerMove(ev(30, 50, 'pointermove'));

    const unmaskedLayer = {
      ...maskedRasterLayer,
      hasMask: false,
      maskEnabled: undefined,
    } as LayerItem;
    renderTool({ activeLayer: unmaskedLayer, layers: [unmaskedLayer] }).handleShapeFillPointerUp(
      ev(30, 50, 'pointerup'),
      { x: 30, y: 50 }
    );

    expect(nativeLassoFillDocMock).not.toHaveBeenCalled();
  });

  it('blocks Lasso Fill and Lasso Erase on a disabled Layer Mask with a toast notification', () => {
    documentStoreActions.setActiveEditTarget('mask');
    const disabledMaskLayer = {
      ...maskedRasterLayer,
      hasMask: true,
      maskEnabled: false,
    } as LayerItem;

    for (const method of ['lasso', 'lasso-erase'] as const) {
      nativeLassoFillDocMock.mockClear();
      const showToast = vi.fn();
      setLassoFill(method, '#000000', false, 1.0);
      drawTriangle({
        layers: [disabledMaskLayer],
        activeLayer: disabledMaskLayer,
        selectedLayerIds: [disabledMaskLayer.id],
        showToast,
      });
      expect(showToast).toHaveBeenCalledWith('Layer mask is disabled');
      expect(nativeLassoFillDocMock).not.toHaveBeenCalled();
    }
  });
});
