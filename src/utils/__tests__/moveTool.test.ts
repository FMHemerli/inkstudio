import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CanvasSelection, LayerItem } from '../../types/editor';

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const overrides = {
    useCallback: <T>(fn: T) => fn,
    useEffect: () => {},
    useRef: <T>(v: T) => ({ current: v }),
  };
  return { ...actual, ...overrides, default: { ...actual, ...overrides } };
});

const engine = vi.hoisted(() => ({ calls: [] as unknown[][], isEmpty: false, painted: [] as string[] }));
const drawnText = vi.hoisted(() => ({ bounds: null as unknown }));

vi.mock('../nativeEngineBridge', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const bounds = { x: 10, y: 20, width: 30, height: 40 };
  const log =
    (name: string, answer: (...args: never[]) => unknown = () => null) =>
    async (...args: unknown[]) => {
      engine.calls.push([name, ...args]);
      await Promise.resolve();
      return answer(...(args as never[]));
    };
  return {
    ...actual,
    whenNativeVectorRasterIdle: async () => {},
    nativeTransformBegin: log('begin', () =>
      engine.isEmpty ? null : { active: true, sourceBounds: bounds, affine: { ...bounds, rotation: 0 } }
    ),
    nativeTransformUpdate: log('update'),
    nativeTransformCommit: log('commit', () => ({ modified: true, layerIds: ['ink'] })),
    nativeTransformCancel: log('cancel'),
    nativeSelectionLiftFloating: log('lift', () => ({
      active: true,
      bounds,
      floating: { layerId: 'ink', ...bounds },
    })),
    nativeSelectionMoveFloating: log('float'),
    getPaintedNativeLayers: async (points: { layerId: string; radius: number }[]) =>
      points.filter((p) => p.radius === 6 && engine.painted.includes(p.layerId)).map((p) => p.layerId),
  };
});

vi.mock('../selectionUtils', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  selectionMetaToCanvasSelection: (meta: unknown) => meta,
}));

vi.mock('../vectorLayerRenderer', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  measureDrawnText: () => drawnText.bounds,
}));

import { computeMoveOffset, useMoveTool } from '../../hooks/drawing/useMoveTool';
import { startLayerMoveDrag, whenLayerMoveIsDone } from '../layerMoveDrag';
import { documentStoreActions, toolStoreActions, useDocumentStore } from '../../stores';

const layer = (over: Partial<LayerItem> = {}) =>
  ({ id: 'ink', name: 'ink', type: 'raster', visible: true, locked: false, parentId: null, ...over }) as LayerItem;

function setup(
  active: LayerItem,
  selection: CanvasSelection | null = null,
  handleCommitFloatingSelection?: () => Promise<void> | void
) {
  const upsertTextLayer = vi.fn();
  const showToast = vi.fn();
  const setActiveLayerId = vi.fn();
  const tool = useMoveTool({
    dimensions: { width: 512, height: 512, dpi: 72 },
    layers: [layer({ id: 'layer-bg' }), layer({ id: 'other' }), active],
    activeLayer: active,
    activeLayerId: active.id,
    selectedLayerIds: [active.id],
    selection,
    setSelection: vi.fn(),
    handleCommitFloatingSelection,
    updateLayerThumbnail: vi.fn(),
    upsertTextLayer,
    showToast,
    isLayerEffectivelyVisible: () => true,
    setActiveLayerId,
    zoomRef: { current: 0.5 },
  });
  const at = (x: number, y: number, shiftKey = false) =>
    ({ clientX: x, clientY: y, shiftKey, preventDefault: () => {} }) as never;
  const drag = async (x: number, y: number, shiftKey = false) => {
    tool.handleMovePointerDown(at(0, 0), { x: 0, y: 0 });
    tool.handleMovePointerMove(at(x, y, shiftKey), { x, y });
    tool.handleMovePointerUp();
    await whenLayerMoveIsDone();
  };
  return { drag, upsertTextLayer, showToast, setActiveLayerId };
}

const names = () => engine.calls.map((c) => c[0]);

describe('Move tool', () => {
  beforeEach(() => {
    engine.calls = [];
    engine.isEmpty = false;
    engine.painted = [];
    toolStoreActions.setMoveClickSelectsLayer(true);
    drawnText.bounds = null;
    documentStoreActions.setActiveEditTarget('layer');
  });

  it('moves the whole layer by whole pixels in one step', async () => {
    await setup(layer()).drag(50.4, -7.6);
    expect(names()).toEqual(['begin', 'update', 'commit']);
    expect(engine.calls[0]).toEqual(['begin', 'affine', ['ink'], true]);
    expect(engine.calls[1][1]).toMatchObject({ affine: { x: 60, y: 12, width: 30, height: 40 } });
  });

  it('keeps to the longer axis with Shift', () => {
    expect(computeMoveOffset({ x: 0, y: 0 }, { x: 9, y: -4 }, true)).toEqual({ x: 9, y: 0 });
    expect(computeMoveOffset({ x: 0, y: 0 }, { x: 3, y: -4 }, true)).toEqual({ x: 0, y: -4 });
  });

  it('does nothing on a click', async () => {
    await setup(layer()).drag(1, 1);
    expect(engine.calls).toEqual([]);
  });

  it('selects the layer under a click, also when the active one is locked', async () => {
    const click = async (active = layer(), selection: CanvasSelection | null = null) => {
      const tool = setup(active, selection);
      await tool.drag(1, 1);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(tool.showToast).not.toHaveBeenCalled();
      return tool.setActiveLayerId.mock.calls.flat();
    };
    engine.painted = ['layer-bg', 'other'];
    documentStoreActions.setActiveEditTarget('mask');
    expect(await click()).toEqual(['other']);
    expect(useDocumentStore.getState().activeEditTarget).toBe('layer');
    expect(await click(layer({ locked: true }))).toEqual(['other']);

    const floating = { type: 'rect', bounds: {}, floating: { layerId: 'ink', x: 0, y: 0 } };
    expect(await click(layer(), floating as never)).toEqual([]);
    engine.painted = ['layer-bg'];
    expect(await click()).toEqual([]);
    engine.painted = ['other'];
    toolStoreActions.setMoveClickSelectsLayer(false);
    expect(await click()).toEqual([]);
    expect(engine.calls).toEqual([]);
  });

  it('refuses a locked layer and tells about an empty one', async () => {
    const locked = setup(layer({ locked: true }));
    await locked.drag(50, 0);
    expect(engine.calls).toEqual([]);
    expect(locked.showToast).toHaveBeenCalledOnce();

    engine.isEmpty = true;
    const empty = setup(layer());
    await empty.drag(50, 0);
    expect(names()).toEqual(['begin']);
    expect(empty.showToast).toHaveBeenCalledWith('Nothing to move on this layer');
  });

  it('moves only the selected pixels, which keep floating', async () => {
    const selection = { type: 'rect', bounds: { x: 10, y: 20, width: 30, height: 40 } } as CanvasSelection;
    await setup(layer(), selection).drag(5, 6);
    expect(names()).toEqual(['lift', 'float']);
    expect(engine.calls[1].slice(1, 3)).toEqual([15, 26]);
  });

  it('draws text again at the new place, but only text that looks as its data says', async () => {
    const text = layer({ id: 't', name: 'My title', type: 'text', textData: { text: 'Hi', x: 1, y: 2 } as never });
    drawnText.bounds = { x: 10, y: 20, width: 30, height: 40 };
    const plain = setup(text);
    await plain.drag(5, 6);
    expect(names()).toEqual(['begin', 'update', 'cancel', 'update']);
    expect(plain.upsertTextLayer).toHaveBeenCalledWith({ text: 'Hi', x: 6, y: 8 }, 't', 'My title');

    engine.calls = [];
    drawnText.bounds = { x: 10, y: 20, width: 60, height: 80 };
    const scaled = setup(text);
    await scaled.drag(5, 6);
    expect(names()).toEqual(['begin', 'update', 'commit']);
    expect(scaled.upsertTextLayer).not.toHaveBeenCalled();
  });

  it('targets the layer mask when activeEditTarget is mask, even with an active selection', async () => {
    documentStoreActions.setActiveEditTarget('mask');
    const masked = layer({ hasMask: true, maskEnabled: true, maskLinked: false });
    const selection = { type: 'rect', bounds: { x: 10, y: 20, width: 30, height: 40 } } as CanvasSelection;
    await setup(masked, selection).drag(12, -8);
    expect(names()).toEqual(['begin', 'update', 'commit']);
    expect(engine.calls[0]).toEqual(['begin', 'affine', ['ink'], true, true]);
    expect(engine.calls[1][1]).toMatchObject({ affine: { x: 22, y: 12, width: 30, height: 40 } });
  });

  it('blocks moving a disabled layer mask with a toast', async () => {
    documentStoreActions.setActiveEditTarget('mask');
    const disabledMask = layer({ hasMask: true, maskEnabled: false, maskLinked: false });
    const res = setup(disabledMask);
    await res.drag(20, 10);
    expect(engine.calls).toEqual([]);
    expect(res.showToast).toHaveBeenCalledWith('Layer mask is disabled');
  });

  it('preserves mask alignment on text layers: commits mask drags and linked-mask drags, redraws unlinked text in layer mode', async () => {
    drawnText.bounds = { x: 10, y: 20, width: 30, height: 40 };

    // 1. Direct drag on unlinked mask of a text layer commits transform on the mask without moving textData
    documentStoreActions.setActiveEditTarget('mask');
    const unlinkedText = layer({
      id: 't',
      name: 'My title',
      type: 'text',
      hasMask: true,
      maskEnabled: true,
      maskLinked: false,
      textData: { text: 'Hi', x: 1, y: 2 } as never,
    });
    const maskDrag = setup(unlinkedText);
    await maskDrag.drag(5, 6);
    expect(names()).toEqual(['begin', 'update', 'commit']);
    expect(engine.calls[0]).toEqual(['begin', 'affine', ['t'], true, true]);
    expect(maskDrag.upsertTextLayer).not.toHaveBeenCalled();

    // 2. Dragging a text layer with a linked mask commits via nativeTransformCommit so mask moves atomically
    engine.calls = [];
    documentStoreActions.setActiveEditTarget('layer');
    const linkedText = layer({
      id: 't',
      name: 'My title',
      type: 'text',
      hasMask: true,
      maskEnabled: true,
      maskLinked: true,
      textData: { text: 'Hi', x: 1, y: 2 } as never,
    });
    const linkedDrag = setup(linkedText);
    await linkedDrag.drag(5, 6);
    expect(names()).toEqual(['begin', 'update', 'commit']);
    expect(linkedDrag.upsertTextLayer).not.toHaveBeenCalled();

    // 3. Dragging a text layer with an unlinked mask in layer mode still redraws editable text
    engine.calls = [];
    const unlinkedLayerDrag = setup(unlinkedText);
    await unlinkedLayerDrag.drag(5, 6);
    expect(names()).toEqual(['begin', 'update', 'cancel', 'update']);
    expect(unlinkedLayerDrag.upsertTextLayer).toHaveBeenCalledWith(
      { text: 'Hi', x: 6, y: 8 },
      't',
      'My title'
    );
  });

  it('awaits floating selection commit strictly before nativeTransformBegin on mask drag', async () => {
    documentStoreActions.setActiveEditTarget('mask');
    const masked = layer({ hasMask: true, maskEnabled: true, maskLinked: true });
    const floatingSelection = {
      type: 'rect',
      bounds: { x: 10, y: 20, width: 30, height: 40 },
      floating: { layerId: 'ink', x: 10, y: 20, width: 30, height: 40 },
    } as unknown as CanvasSelection;

    const order: string[] = [];
    let resolveCommit!: () => void;
    const commitFloating = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          order.push('commit-start');
          resolveCommit = () => {
            order.push('commit-end');
            resolve();
          };
        })
    );

    const { drag } = setup(masked, floatingSelection, commitFloating);
    const dragPromise = drag(10, 5);
    await Promise.resolve();
    expect(commitFloating).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['commit-start']);
    expect(engine.calls).toEqual([]);

    resolveCommit();
    await dragPromise;
    expect(order).toEqual(['commit-start', 'commit-end']);
    expect(names()).toEqual(['begin', 'update', 'commit']);
    expect(engine.calls[0]).toEqual(['begin', 'affine', ['ink'], true, true]);
  });

  it('does not commit floating selection when attempting to drag a disabled mask', async () => {
    documentStoreActions.setActiveEditTarget('mask');
    const disabledMask = layer({ hasMask: true, maskEnabled: false, maskLinked: true });
    const floatingSelection = {
      type: 'rect',
      bounds: { x: 10, y: 20, width: 30, height: 40 },
      floating: { layerId: 'ink', x: 10, y: 20, width: 30, height: 40 },
    } as unknown as CanvasSelection;

    const commitFloating = vi.fn(async () => {});
    const res = setup(disabledMask, floatingSelection, commitFloating);
    await res.drag(15, 10);
    expect(commitFloating).not.toHaveBeenCalled();
    expect(engine.calls).toEqual([]);
    expect(res.showToast).toHaveBeenCalledWith('Layer mask is disabled');
  });
});

describe('drag of a layer', () => {
  const recorder = () => {
    const log: string[] = [];
    const step = (name: string) => async (...a: number[]) => {
      log.push([name, ...a].join(' '));
      await new Promise((r) => setTimeout(r, 0));
    };
    return {
      log,
      steps: {
        begin: async () => {
          await step('begin')();
          return true;
        },
        moveTo: step('move'),
        finish: step('finish'),
        cancel: step('cancel'),
      },
    };
  };

  it('sends only the newest offset, and starts after the drag before it', async () => {
    const { log, steps } = recorder();
    const first = startLayerMoveDrag(steps);
    for (let x = 1; x <= 5; x++) first.setOffset(x, 0);
    first.finish();
    const second = startLayerMoveDrag(steps);
    second.setOffset(0, 2);
    second.finish();
    await whenLayerMoveIsDone();
    expect(log).toEqual(['begin', 'move 5 0', 'finish 5 0', 'begin', 'move 0 2', 'finish 0 2']);
    expect(whenLayerMoveIsDone()).toBeNull();
  });

  it('records nothing when cancelled or back at the start', async () => {
    const { log, steps } = recorder();
    const cancelled = startLayerMoveDrag(steps);
    cancelled.setOffset(5, 5);
    cancelled.cancel();
    const back = startLayerMoveDrag(steps);
    back.finish();
    await whenLayerMoveIsDone();
    expect(log).toEqual(['begin', 'cancel', 'begin', 'cancel']);
  });
});
