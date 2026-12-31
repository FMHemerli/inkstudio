import React, { useEffect, useRef } from 'react';
import type {
  AnimationTimeline,
  CanvasDimensions,
  CanvasSelection,
  LayerItem,
  Point2D,
  TextLayerData,
} from '../../types/editor';
import { documentStoreActions, useDocumentStore, useToolStore } from '../../stores';
import { documentStore } from '../../utils/documentStore';
import { guardCollabEdit } from '../../utils/collabEditGuard';
import {
  startLayerMoveDrag,
  type LayerMoveDrag,
  type LayerMoveSteps,
} from '../../utils/layerMoveDrag';
import {
  nativeSelectionLiftFloating,
  nativeSelectionMoveFloating,
  nativeTransformBegin,
  nativeTransformCancel,
  nativeTransformCommit,
  nativeTransformUpdate,
  whenNativeVectorRasterIdle,
  type NativeTransformUpdatePayload,
} from '../../utils/nativeEngineBridge';
import { findLayerAt } from '../../utils/motionHitTest';
import { selectionMetaToCanvasSelection } from '../../utils/selectionUtils';
import { measureDrawnText } from '../../utils/vectorLayerRenderer';
import {
  getEffectiveLockReason,
  getLockToastMessage,
  isLayerMaskDisabled,
  isMaskEditTargetActive,
  layerHasMask,
} from '../layerManager/layerTreeOps';
import { t } from '../../i18n';

/** Screen pixels between a click and the paint it selects. */
const CLICK_RADIUS_PX = 3;
/** Screen pixels the pointer must travel before a press becomes a drag. */
const DRAG_THRESHOLD_PX = 3;

export interface UseMoveToolParams {
  dimensions: CanvasDimensions;
  layers: LayerItem[];
  activeLayer: LayerItem | undefined;
  activeLayerId: string;
  selectedLayerIds: string[];
  selection: CanvasSelection | null;
  setSelection: React.Dispatch<React.SetStateAction<CanvasSelection | null>>;
  handleCommitFloatingSelection?: () => Promise<void> | void;
  flushPendingHistoryTasks?: () => void;
  updateLayerThumbnail: (layerId: string, immediate?: boolean) => void;
  upsertTextLayer: (
    textData: TextLayerData,
    editingLayerId?: string | null,
    layerName?: string
  ) => LayerItem;
  showToast: (msg: string) => void;
  animationTimeline?: AnimationTimeline | null;
  isLayerEffectivelyVisible: (layer: LayerItem) => boolean;
  setActiveLayerId: (id: string) => void;
  zoomRef: React.RefObject<number>;
}

export interface UseMoveToolResult {
  handleMovePointerDown: (e: React.PointerEvent<HTMLElement>, pt: Point2D) => void;
  handleMovePointerMove: (e: React.PointerEvent<HTMLElement>, pt: Point2D) => void;
  handleMovePointerUp: () => void;
}

/** Whole pixels, so nothing is resampled. Shift keeps to the longer axis. */
export function computeMoveOffset(from: Point2D, to: Point2D, isStraight: boolean): Point2D {
  const x = Math.round(to.x - from.x);
  const y = Math.round(to.y - from.y);
  if (!isStraight) return { x, y };
  return Math.abs(x) >= Math.abs(y) ? { x, y: 0 } : { x: 0, y };
}

/** Moves whole layers, or the selected pixels of a raster layer, by dragging on the canvas. */
export function useMoveTool({
  dimensions,
  layers,
  activeLayer,
  activeLayerId,
  selectedLayerIds,
  selection,
  setSelection,
  handleCommitFloatingSelection,
  flushPendingHistoryTasks,
  updateLayerThumbnail,
  upsertTextLayer,
  showToast,
  animationTimeline,
  isLayerEffectivelyVisible,
  setActiveLayerId,
  zoomRef,
}: UseMoveToolParams): UseMoveToolResult {
  // A drag may wait for the one before it, which changes both
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const activeLayerIdRef = useRef(activeLayerId);
  activeLayerIdRef.current = activeLayerId;
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const commitFloatingSelectionRef = useRef(handleCommitFloatingSelection);
  commitFloatingSelectionRef.current = handleCommitFloatingSelection;
  const pressRef = useRef<{
    start: Point2D;
    clientX: number;
    clientY: number;
    /** What the drag does, or null if it is not possible. Says why. */
    getSteps: () => LayerMoveSteps | null;
    drag: LayerMoveDrag | null;
  } | null>(null);

  /** The pixels keep floating after the drag, like when a selection tool drags them. */
  const selectionSteps = (): LayerMoveSteps => {
    const docId = documentStore.getActiveDocumentId();
    let origin: Point2D = { x: 0, y: 0 };
    const moveTo = async (dx: number, dy: number) => {
      const x = origin.x + dx;
      const y = origin.y + dy;
      await nativeSelectionMoveFloating(x, y, docId);
      setSelection((prev) =>
        prev?.floating
          ? { ...prev, bounds: { ...prev.bounds, x, y }, floating: { ...prev.floating, x, y } }
          : prev
      );
    };
    return {
      begin: async () => {
        const current = selectionRef.current;
        if (current?.floating) {
          origin = current.floating;
          return true;
        }
        const meta = await nativeSelectionLiftFloating(activeLayerId, docId);
        const lifted = selectionMetaToCanvasSelection(meta);
        if (!lifted?.floating) {
          showToast(t('Nothing to move on this layer'));
          return false;
        }
        origin = lifted.floating;
        setSelection(lifted);
        return true;
      },
      moveTo,
      finish: async () => {},
      cancel: () => moveTo(0, 0),
    };
  };

  const layerSteps = (targets: string[], targetMask: boolean): LayerMoveSteps => {
    const docId = documentStore.getActiveDocumentId();
    let payloadAt: (dx: number, dy: number) => NativeTransformUpdatePayload;
    let movedText: LayerItem | null = null;
    return {
      begin: async () => {
        if (selectionRef.current?.floating) {
          await commitFloatingSelectionRef.current?.();
        }
        // A text on its way to the engine has to be there first
        await whenNativeVectorRasterIdle();
        const snap = await (
          targetMask
            ? nativeTransformBegin('affine', targets, true, true)
            : nativeTransformBegin('affine', targets, true)
        ).catch(() => null);
        if (!snap?.active) {
          showToast(t('Nothing to move on this layer'));
          return false;
        }
        const { affine, sourceBounds } = snap;
        payloadAt = (dx, dy) => ({
          mode: 'affine',
          affine: { ...affine, x: affine.x + dx, y: affine.y + dy },
        });
        // Text that still looks as its data says is drawn again at the new place, so it can be
        // edited there. Imported, transformed, or linked-mask text (and direct mask drags) commit
        // through nativeTransformCommit so mask alignment stays atomic.
        const single = targets.length === 1 ? layersRef.current.find((l) => l.id === targets[0]) : undefined;
        const hasLinkedMask = Boolean(single && layerHasMask(single) && single.maskLinked !== false);
        const drawn =
          !targetMask && !hasLinkedMask && single?.type === 'text' && single.textData
            ? measureDrawnText(single.textData, dimensions)
            : null;
        const isSame = (key: 'x' | 'y' | 'width' | 'height') =>
          drawn !== null && Math.abs(drawn[key] - sourceBounds[key]) <= 1;
        if (single && isSame('x') && isSame('y') && isSame('width') && isSame('height')) {
          movedText = single;
        }
        return true;
      },
      moveTo: (dx, dy) => nativeTransformUpdate(payloadAt(dx, dy)),
      finish: async (dx, dy) => {
        // Another participant may have locked a layer during the drag
        if (!guardCollabEdit(targets)) {
          await nativeTransformCancel();
          return;
        }
        if (movedText?.textData) {
          const { id, name, textData } = movedText;
          await nativeTransformCancel();
          // The cancel is only queued. This answers after it, so it cannot undo the new drawing.
          await nativeTransformUpdate(payloadAt(0, 0)).catch(() => {});
          upsertTextLayer({ ...textData, x: textData.x + dx, y: textData.y + dy }, id, name);
          await whenNativeVectorRasterIdle();
        } else {
          const res = await nativeTransformCommit(docId);
          for (const id of res?.layerIds?.length ? res.layerIds : targets) {
            updateLayerThumbnail(id, true);
          }
        }
        if (docId) documentStoreActions.markDocumentDirty(docId, true);
      },
      cancel: () => nativeTransformCancel(),
    };
  };

  const getMoveSteps = (): LayerMoveSteps | null => {
    if (!activeLayer) {
      showToast(t('Select a layer to move'));
      return null;
    }
    const targetMask = isMaskEditTargetActive(
      useDocumentStore.getState().activeEditTarget,
      activeLayer,
      selectedLayerIds
    );
    const movesSelection =
      !targetMask &&
      Boolean(selection && !selection.isDraftPreview && (selection.floating || activeLayer.type === 'raster'));
    const targets = movesSelection
      ? [selection!.floating?.layerId || activeLayerId]
      : targetMask
        ? [activeLayerId]
        : selectedLayerIds.length > 1
          ? selectedLayerIds
          : [activeLayerId];
    const lockReason = getEffectiveLockReason(layers, movesSelection ? targets[0] : activeLayerId);
    if (lockReason) {
      showToast(getLockToastMessage(lockReason));
      return null;
    }
    if (targetMask && isLayerMaskDisabled(activeLayer)) {
      showToast(t('Layer mask is disabled'));
      return null;
    }
    if (!guardCollabEdit(targets)) return null;
    return movesSelection ? selectionSteps() : layerSteps(targets, targetMask);
  };

  const handleMovePointerDown = (e: React.PointerEvent<HTMLElement>, pt: Point2D) => {
    e.preventDefault();
    pressRef.current?.drag?.finish();
    pressRef.current = {
      start: pt,
      clientX: e.clientX,
      clientY: e.clientY,
      getSteps: getMoveSteps,
      drag: null,
    };
  };

  const selectLayerAt = async (point: Point2D) => {
    // Floating pixels belong to the layer they were taken from
    if (!useToolStore.getState().moveClickSelectsLayer || selectionRef.current?.floating) return;
    const docId = documentStore.getActiveDocumentId();
    const activeBefore = activeLayerIdRef.current;
    const radius = CLICK_RADIUS_PX / Math.max(0.01, zoomRef.current ?? 1);
    const found = await findLayerAt(
      animationTimeline,
      layersRef.current,
      docId,
      point,
      radius,
      isLayerEffectivelyVisible
    ).catch(() => null);
    // Another layer or document was selected in the meantime
    if (activeLayerIdRef.current !== activeBefore || documentStore.getActiveDocumentId() !== docId) return;
    if (!found) return;
    documentStoreActions.setActiveEditTarget('layer');
    setActiveLayerId(found);
  };

  const handleMovePointerMove = (e: React.PointerEvent<HTMLElement>, pt: Point2D) => {
    const press = pressRef.current;
    if (!press) return;
    if (!press.drag) {
      const distance = Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY);
      if (distance < DRAG_THRESHOLD_PX) return;
      const steps = press.getSteps();
      if (!steps) {
        pressRef.current = null;
        return;
      }
      flushPendingHistoryTasks?.();
      press.drag = startLayerMoveDrag(steps);
    }
    const offset = computeMoveOffset(press.start, pt, e.shiftKey);
    press.drag.setOffset(offset.x, offset.y);
  };

  const handleMovePointerUp = () => {
    const press = pressRef.current;
    pressRef.current = null;
    if (press?.drag) press.drag.finish();
    else if (press) void selectLayerAt(press.start);
  };

  // Escape puts everything back while the button is still down
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || !pressRef.current?.drag) return;
      ev.preventDefault();
      ev.stopPropagation();
      pressRef.current.drag.cancel();
      pressRef.current = null;
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  return { handleMovePointerDown, handleMovePointerMove, handleMovePointerUp };
}
