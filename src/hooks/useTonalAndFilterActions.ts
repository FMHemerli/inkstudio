import React, { useCallback, useRef } from 'react';
import {
  AdjustmentType,
  AdjustmentLayerData,
  CanvasColorMode,
  CanvasDimensions,
  CanvasSelection,
  ExpressionColor,
  FilterType,
  LayerItem,
  LayerStyles,
  LayerTreeDelta,
  TileDelta,
} from '../types/editor';
import { documentStore } from '../utils/documentStore';
import { isAdjustmentType } from '../utils/adjustmentTypes';
import { guardCollabEdit } from '../utils/collabEditGuard';
import {
  FilmGrainParams,
  GaussianBlurParams,
  MotionBlurParams,
  UnsharpMaskParams,
  TonalCorrectionType,
  BrightnessContrastParams,
  BinarizationParams,
  HueSaturationParams,
  PosterizationParams,
  LevelCorrectionParams,
  toNativeImageOp,
  toNativeTonalSpec,
} from '../utils/toolConfigs';
import { FILTER_LABELS, type FilterParams } from '../utils/filterDefinitions';
import {
  applyImageOp,
  clearImageOpPreview,
  requestImageOpPreview,
} from '../utils/imageOpPreview';
import { nativeLayerHistogram, nativeSelectionFillColor } from '../utils/nativeEngineBridge';
import { findSameToneLayer } from '../utils/toneCatalog';
import { HalftoneDotShape } from '../utils/screentoneEngine';
import type { ToneLayerSettings } from '../types/editor';
import { SimpleToneSettings } from '../components/SimpleToneModal';
import { documentStoreActions, useDocumentStore, useUiStore, uiStoreActions } from '../stores';
import { t, tc, td } from '../i18n';
import {
  getEffectiveLockReason,
  getLockToastMessage,
  isLayerMaskDisabled,
  isMaskEditTargetActive,
  layerHasMask,
} from './layerManager/layerTreeOps';
import { PushHistoryStepFn } from './drawing';

export type AnyFilterParams =
  | GaussianBlurParams
  | MotionBlurParams
  | UnsharpMaskParams
  | FilmGrainParams
  | AdjustmentLayerData
  | FilterParams;

export type AnyTonalParams =
  | BrightnessContrastParams
  | BinarizationParams
  | HueSaturationParams
  | PosterizationParams
  | LevelCorrectionParams
  | Record<string, never>;

export interface UseTonalAndFilterActionsParams {
  hasOpenDocument: boolean;
  dimensions: CanvasDimensions;
  colorMode: CanvasColorMode;
  layers: LayerItem[];
  activeLayer: LayerItem | undefined;
  activeLayerId: string;
  selectedLayerIds?: readonly string[];
  selection: CanvasSelection | null;
  setActiveLayerId: (id: string) => void;
  updateLayerThumbnail: (layerId: string, immediate?: boolean) => void;
  handleCommitFloatingSelection: () => void;
  pushHistoryStepRef: React.MutableRefObject<PushHistoryStepFn | null>;
  addLayer: (
    type?: 'raster' | 'folder' | 'vector',
    parentId?: string | null,
    customName?: string,
    customId?: string
  ) => LayerItem;
  pasteLayerFromCanvas: (
    canvas: HTMLCanvasElement,
    name?: string,
    blendMode?: LayerItem['blendMode'],
    opacity?: number,
    customId?: string,
    extraProps?: Partial<LayerItem>
  ) => void;
  addAdjustmentLayer: (
    type: AdjustmentType,
    data: AdjustmentLayerData
  ) => void;
  updateAdjustmentData: (layerId: string, data: AdjustmentLayerData) => void;
  updateLayerStyles: (layerId: string, styles: LayerStyles) => void;
  previewLayerStyles: (layerId: string | undefined, styles: LayerStyles | null) => void;
  fillScreentoneSelection: (
    selection: CanvasSelection | null,
    density: number,
    frequency: number,
    angle: number,
    dotShape: HalftoneDotShape,
    densityType: 'specified' | 'image',
    extras?: ToneLayerSettings
  ) => { id: string; tileDeltas: TileDelta[]; layerTreeDelta?: LayerTreeDelta };
  applyExpressionColorOfPreview: (
    layerId: string
  ) => { tileDeltas: TileDelta[] } | null | undefined;
  applyLayerColorPermanently: (
    layerId: string
  ) => { tileDeltas: TileDelta[]; layerTreeDelta?: LayerTreeDelta } | null | undefined;
  convertLayer: (
    layerId: string,
    targetMode: ExpressionColor,
    options?: { threshold?: number; expressBlack?: boolean; expressWhite?: boolean }
  ) => { tileDeltas: TileDelta[]; layerTreeDelta?: LayerTreeDelta } | null | undefined;
  showToast: (msg: string) => void;
}

export function useTonalAndFilterActions({
  hasOpenDocument,
  dimensions,
  layers,
  activeLayer,
  activeLayerId,
  selectedLayerIds,
  selection,
  setActiveLayerId,
  updateLayerThumbnail,
  handleCommitFloatingSelection,
  pushHistoryStepRef,
  addLayer,
  pasteLayerFromCanvas,
  addAdjustmentLayer,
  updateAdjustmentData,
  updateLayerStyles,
  previewLayerStyles,
  fillScreentoneSelection,
  applyExpressionColorOfPreview,
  applyLayerColorPermanently,
  convertLayer,
  showToast,
}: UseTonalAndFilterActionsParams) {
  const handleOpenAdjustmentModal = useCallback(
    (
      layerId?: string,
      initialType: AdjustmentType = 'curves'
    ) => {
      // A layer of a newer app version can have a kind without a dialog
      if (!isAdjustmentType(initialType)) return;
      uiStoreActions.setAdjustmentModalState({
        isOpen: true,
        layerId: layerId || undefined,
        initialType,
      });
    },
    []
  );

  const handleApplyAdjustment = useCallback(
    (type: AdjustmentType, data: AdjustmentLayerData) => {
      const targetId = useUiStore.getState().adjustmentModalState.layerId;
      if (!guardCollabEdit(targetId ? [targetId] : [])) return;
      const adjTypeLabel = tc('adjustmentType', data.type);
      if (targetId) {
        updateAdjustmentData(targetId, data);
        showToast(t('Updated {type} adjustment layer', { type: adjTypeLabel }));
      } else {
        addAdjustmentLayer(type, data);
        showToast(t('Created new {type} adjustment layer', { type: adjTypeLabel }));
      }
      uiStoreActions.setAdjustmentModalState({ isOpen: false });
    },
    [updateAdjustmentData, addAdjustmentLayer, showToast]
  );

  const handleOpenLayerStylesModal = useCallback(
    (layerId?: string) => {
      const targetId = layerId || activeLayerId;
      if (targetId && guardCollabEdit(targetId)) {
        uiStoreActions.setLayerStylesModalState({
          isOpen: true,
          layerId: targetId,
        });
      }
    },
    [activeLayerId]
  );

  const handleApplyLayerStyles = useCallback(
    (styles: LayerStyles) => {
      const targetId = useUiStore.getState().layerStylesModalState.layerId;
      if (targetId && !guardCollabEdit(targetId)) return;
      if (targetId) {
        updateLayerStyles(targetId, styles);
        showToast(t('Updated Layer Styles'));
      }
      uiStoreActions.setLayerStylesModalState({ isOpen: false });
    },
    [updateLayerStyles, showToast]
  );

  const handlePreviewLayerStyles = useCallback(
    (styles: LayerStyles | null) => {
      previewLayerStyles(useUiStore.getState().layerStylesModalState.layerId, styles);
    },
    [previewLayerStyles]
  );

  const isMaskTargetOnActiveLayer = useCallback(
    () =>
      isMaskEditTargetActive(
        useDocumentStore.getState().activeEditTarget,
        activeLayer,
        selectedLayerIds
      ),
    [activeLayer, selectedLayerIds]
  );

  /** Tells the user what is wrong and returns false when an image op can't run on the target. */
  const canRunImageOpOnTarget = useCallback(
    (
      targetLayerId: string,
      targetMask: boolean,
      options?: { filterType?: FilterType; showTypeToast?: boolean }
    ): boolean => {
      const targetLayer = layers.find((l) => l.id === targetLayerId);
      const lockReason = getEffectiveLockReason(layers, targetLayerId);
      if (lockReason) {
        showToast(getLockToastMessage(lockReason));
        return false;
      }
      if (!hasOpenDocument || !targetLayer) {
        if (options?.showTypeToast) {
          showToast(t('Select an unlocked raster layer to apply filter'));
        }
        return false;
      }
      if (targetMask) {
        if (!layerHasMask(targetLayer)) {
          return false;
        }
        if (isLayerMaskDisabled(targetLayer)) {
          showToast(t('Layer mask is disabled'));
          return false;
        }
        return guardCollabEdit(targetLayerId);
      }
      if (targetLayer.type !== 'raster') {
        if (options?.showTypeToast) {
          showToast(t('Select an unlocked raster layer to apply filter'));
        }
        return false;
      }
      if (options?.filterType === 'color-to-alpha' && targetLayer.alphaLocked) {
        showToast(t('Unlock transparent pixels to use Color to Alpha'));
        return false;
      }
      return guardCollabEdit(targetLayerId);
    },
    [hasOpenDocument, layers, showToast]
  );

  const handleOpenFilter = useCallback(
    (type: FilterType) => {
      const targetMask = isMaskTargetOnActiveLayer();
      if (
        !canRunImageOpOnTarget(activeLayerId, targetMask, {
          filterType: type,
          showTypeToast: true,
        })
      ) {
        return;
      }
      if (selection?.floating) {
        handleCommitFloatingSelection();
      }
      uiStoreActions.openFilterModal(type, activeLayerId, targetMask);
    },
    [
      isMaskTargetOnActiveLayer,
      canRunImageOpOnTarget,
      activeLayerId,
      selection,
      handleCommitFloatingSelection,
    ]
  );

  const handleFilterPreviewChange = useCallback(
    (type: FilterType, params: AnyFilterParams, enabled: boolean) => {
      if (!enabled) {
        clearImageOpPreview();
        return;
      }
      const modal = useUiStore.getState().filterModalState;
      const targetLayerId = modal.targetLayerId ?? activeLayerId;
      const targetMask =
        modal.targetLayerId !== undefined
          ? Boolean(modal.targetMask)
          : isMaskTargetOnActiveLayer();
      requestImageOpPreview(
        toNativeImageOp(type, params as Record<string, unknown>),
        targetLayerId,
        documentStore.getActiveDocumentId(),
        targetMask
      );
    },
    [activeLayerId, isMaskTargetOnActiveLayer]
  );

  const handleFilterClose = useCallback(() => {
    clearImageOpPreview();
    uiStoreActions.closeFilterModal();
  }, []);

  const levelsHistogramReqIdRef = useRef(0);

  const handleApplyFilter = useCallback(
    (type: FilterType, params?: AnyFilterParams): boolean => {
      if (dimensions.width <= 0 || dimensions.height <= 0) return false;
      const modal = useUiStore.getState().filterModalState;
      const targetLayerId = modal.isOpen && modal.targetLayerId ? modal.targetLayerId : activeLayerId;
      const targetMask =
        modal.isOpen && modal.targetLayerId !== undefined
          ? Boolean(modal.targetMask)
          : isMaskTargetOnActiveLayer();
      if (
        !canRunImageOpOnTarget(targetLayerId, targetMask, {
          filterType: type,
          showTypeToast: true,
        })
      ) {
        return false;
      }

      const docId = documentStore.getActiveDocumentId();
      const op = toNativeImageOp(type, (params ?? {}) as Record<string, unknown>);
      const filterName = td(FILTER_LABELS[type] ?? type);

      void applyImageOp(op, targetLayerId, docId, targetMask)
        .then((res) => {
          if (res?.modified) {
            updateLayerThumbnail(targetLayerId, true);
          }
          showToast(t('Filter applied: {name}', { name: filterName }));
        })
        .catch((err) => {
          console.error('[NativeFilter] apply failed:', err);
          showToast(t('Failed to apply filter'));
        });
      return true;
    },
    [
      canRunImageOpOnTarget,
      isMaskTargetOnActiveLayer,
      activeLayerId,
      dimensions,
      updateLayerThumbnail,
      showToast,
    ]
  );

  const getTonalLabel = useCallback((type: TonalCorrectionType) => {
    switch (type) {
      case 'brightness-contrast':
        return t('Brightness/Contrast');
      case 'binarization':
        return t('Binarization');
      case 'hue-saturation':
        return t('Hue/Saturation/Luminosity');
      case 'posterization':
        return t('Posterization');
      case 'level-correction':
        return t('Level Correction');
      case 'reverse-gradient':
        return t('Reverse Gradient');
      default:
        return t('Tonal Correction');
    }
  }, []);

  const handleOpenTonalModal = useCallback(
    (type: TonalCorrectionType) => {
      const targetMask = isMaskTargetOnActiveLayer();
      if (!canRunImageOpOnTarget(activeLayerId, targetMask)) {
        return;
      }
      if (selection?.floating) {
        handleCommitFloatingSelection();
      }

      const targetLayerId = activeLayerId;
      const docId = documentStore.getActiveDocumentId();
      const bounds = selection
        ? {
            x0: Math.max(0, Math.floor(selection.bounds.x)),
            y0: Math.max(0, Math.floor(selection.bounds.y)),
            x1: Math.min(dimensions.width, Math.ceil(selection.bounds.x + selection.bounds.width)),
            y1: Math.min(dimensions.height, Math.ceil(selection.bounds.y + selection.bounds.height)),
          }
        : { x0: 0, y0: 0, x1: dimensions.width, y1: dimensions.height };

      uiStoreActions.setTonalModalState({
        isOpen: true,
        type,
        targetLayerId,
        targetMask,
        beforeTileSnapshot: null,
        histograms: null,
        selectionMask: null,
        bounds,
      });

      if (type === 'level-correction') {
        const reqId = ++levelsHistogramReqIdRef.current;
        void nativeLayerHistogram(targetLayerId, docId, targetMask)
          .then((h) => {
            if (!h || reqId !== levelsHistogramReqIdRef.current) return;
            const current = useUiStore.getState().tonalModalState;
            if (
              !current.isOpen ||
              current.type !== type ||
              current.targetLayerId !== targetLayerId ||
              Boolean(current.targetMask) !== targetMask
            ) {
              return;
            }
            uiStoreActions.setTonalModalState({
              ...current,
              histograms: {
                rgb: new Uint32Array(h.rgb ?? h.luminance),
                r: new Uint32Array(h.r),
                g: new Uint32Array(h.g),
                b: new Uint32Array(h.b),
              },
            });
          })
          .catch(() => {});
      }
    },
    [
      isMaskTargetOnActiveLayer,
      canRunImageOpOnTarget,
      activeLayerId,
      dimensions,
      selection,
      handleCommitFloatingSelection,
    ]
  );

  const handleTonalPreviewChange = useCallback(
    (type: TonalCorrectionType, params: AnyTonalParams, enabled: boolean) => {
      const state = useUiStore.getState().tonalModalState;
      if (!state.isOpen || !state.targetLayerId) return;
      if (!enabled) {
        clearImageOpPreview();
        return;
      }
      const docId = documentStore.getActiveDocumentId();
      const tonal = toNativeTonalSpec(type, (params ?? {}) as Record<string, unknown>);
      requestImageOpPreview(
        { category: 'tonal', tonal },
        state.targetLayerId,
        docId,
        Boolean(state.targetMask)
      );
    },
    []
  );

  const applyTonalToLayer = useCallback(
    (
      type: TonalCorrectionType,
      params: AnyTonalParams,
      targetLayerId: string,
      targetMask?: boolean
    ) => {
      const resolvedMask =
        targetMask !== undefined
          ? targetMask
          : targetLayerId === activeLayerId && isMaskTargetOnActiveLayer();
      if (!canRunImageOpOnTarget(targetLayerId, resolvedMask)) return;
      const docId = documentStore.getActiveDocumentId();
      const tonal = toNativeTonalSpec(type, (params ?? {}) as Record<string, unknown>);
      const label = getTonalLabel(type);
      void applyImageOp({ category: 'tonal', tonal }, targetLayerId, docId, resolvedMask)
        .then((res) => {
          if (res?.modified) {
            updateLayerThumbnail(targetLayerId, true);
          }
          showToast(t('Applied {label}', { label }));
        })
        .catch((err) => {
          console.error('[NativeTonal] apply failed:', err);
        });
    },
    [
      activeLayerId,
      isMaskTargetOnActiveLayer,
      canRunImageOpOnTarget,
      updateLayerThumbnail,
      getTonalLabel,
      showToast,
    ]
  );

  const handleTonalApply = useCallback(
    (type: TonalCorrectionType, params: AnyTonalParams): boolean => {
      const state = useUiStore.getState().tonalModalState;
      if (!state.isOpen || !state.targetLayerId) return false;
      const targetLayerId = state.targetLayerId;
      const targetMask = Boolean(state.targetMask);
      // Lock or mask state may have changed while the dialog was open.
      if (!canRunImageOpOnTarget(targetLayerId, targetMask)) return false;

      levelsHistogramReqIdRef.current += 1;
      uiStoreActions.setTonalModalState({
        isOpen: false,
        type,
        targetLayerId: '',
        targetMask: false,
        beforeTileSnapshot: null,
        histograms: null,
        selectionMask: null,
        bounds: { x0: 0, y0: 0, x1: 0, y1: 0 },
      });

      applyTonalToLayer(type, params, targetLayerId, targetMask);
      return true;
    },
    [canRunImageOpOnTarget, applyTonalToLayer]
  );

  const handleTonalCancel = useCallback(() => {
    const state = useUiStore.getState().tonalModalState;
    if (!state.isOpen) return;
    levelsHistogramReqIdRef.current += 1;
    clearImageOpPreview();
    uiStoreActions.setTonalModalState({
      isOpen: false,
      type: state.type,
      targetLayerId: '',
      targetMask: false,
      beforeTileSnapshot: null,
      histograms: null,
      selectionMask: null,
      bounds: { x0: 0, y0: 0, x1: 0, y1: 0 },
    });
  }, []);

  const handleApplyReverseGradient = useCallback((): boolean => {
    const targetMask = isMaskTargetOnActiveLayer();
    if (!canRunImageOpOnTarget(activeLayerId, targetMask)) {
      return false;
    }
    if (selection?.floating) {
      handleCommitFloatingSelection();
    }
    const targetLayerId = activeLayerId;
    const docId = documentStore.getActiveDocumentId();
    void applyImageOp(
      { category: 'tonal', tonal: { kind: 'reverse-gradient' } },
      targetLayerId,
      docId,
      targetMask
    )
      .then((res) => {
        if (res?.modified) {
          updateLayerThumbnail(targetLayerId, true);
        }
        showToast(t('Inverted colors (Reverse Gradient)'));
      })
      .catch(() => {});
    return true;
  }, [
    isMaskTargetOnActiveLayer,
    canRunImageOpOnTarget,
    activeLayerId,
    selection,
    handleCommitFloatingSelection,
    updateLayerThumbnail,
    showToast,
  ]);

  const handleInsert3DRasterLayer = useCallback(
    (layer: LayerItem, canvas: HTMLCanvasElement) => {
      if (layer.type === 'folder') {
        addLayer('folder', layer.parentId, layer.name, layer.id);
      } else {
        pasteLayerFromCanvas(canvas, layer.name, layer.blendMode, layer.opacity, layer.id, layer);
      }
      showToast(t('Added 3D layer "{name}".', { name: layer.name }));
    },
    [addLayer, pasteLayerFromCanvas, showToast]
  );

  const handleFillScreentone = useCallback(() => {
    uiStoreActions.setToneModalOpen(true);
  }, []);

  const handleConfirmTone = useCallback(
    (settings: SimpleToneSettings) => {
      uiStoreActions.setToneModalOpen(false);
      // Creates a new screentone layer: only the role matters.
      if (!guardCollabEdit([])) return;
      if (selection?.floating) {
        handleCommitFloatingSelection();
      }
      if (settings.combine && selection) {
        const same = findSameToneLayer(layers, {
          ...settings.extras,
          toneDotShape: settings.dotShape,
          toneFrequency: settings.frequency,
          toneAngle: settings.angle,
          toneDensity: settings.density,
        });
        if (same && guardCollabEdit(same.id)) {
          setActiveLayerId(same.id);
          const docId = documentStore.getActiveDocumentId();
          void nativeSelectionFillColor({ color: '#000000', layerId: same.id, docId })
            .then((res) => {
              if (!res?.modified) return;
              updateLayerThumbnail(same.id, true);
              if (docId) documentStoreActions.markDocumentDirty(docId, true);
            })
            .catch(() => {});
          showToast(t('Added to "{name}"', { name: same.name }));
          return;
        }
      }
      const { id, tileDeltas, layerTreeDelta } = fillScreentoneSelection(
        selection,
        settings.density,
        settings.frequency,
        settings.angle,
        settings.dotShape,
        settings.densityType,
        settings.extras
      );
      if (tileDeltas.length > 0 || layerTreeDelta) {
        pushHistoryStepRef.current?.(
          'screentone',
          t('Screentone ({density}%)', { density: settings.density }),
          null,
          null,
          id,
          selection?.bounds,
          tileDeltas,
          undefined,
          undefined,
          undefined,
          false,
          layerTreeDelta
        );
      }
      showToast(t('Created Screentone Layer ({density}%)', { density: settings.density }));
    },
    [
      layers,
      selection,
      setActiveLayerId,
      updateLayerThumbnail,
      handleCommitFloatingSelection,
      fillScreentoneSelection,
      pushHistoryStepRef,
      showToast,
    ]
  );

  const handleApplyExpressionColor = useCallback(
    (layerId: string) => {
      if (!guardCollabEdit(layerId)) return;
      const result = applyExpressionColorOfPreview(layerId);
      if (result) {
        if (result.tileDeltas.length > 0) {
          pushHistoryStepRef.current?.(
            'expression-color',
            t('Apply Expression Color'),
            null,
            null,
            layerId,
            undefined,
            result.tileDeltas
          );
        }
        showToast(t('Applied expression color to layer'));
      }
    },
    [applyExpressionColorOfPreview, pushHistoryStepRef, showToast]
  );

  const handleApplyLayerColor = useCallback(
    (layerId: string) => {
      if (!guardCollabEdit(layerId)) return;
      const result = applyLayerColorPermanently(layerId);
      if (result && (result.tileDeltas.length > 0 || result.layerTreeDelta)) {
        pushHistoryStepRef.current?.(
          'layer-color',
          t('Apply Layer Color Tint'),
          null,
          null,
          layerId,
          undefined,
          result.tileDeltas,
          undefined,
          undefined,
          undefined,
          false,
          result.layerTreeDelta
        );
        showToast(t('Applied tint to layer permanently'));
      }
    },
    [applyLayerColorPermanently, pushHistoryStepRef, showToast]
  );

  const handleConvertLayer = useCallback(
    (
      layerId: string,
      targetMode: ExpressionColor,
      options?: { threshold?: number; expressBlack?: boolean; expressWhite?: boolean }
    ) => {
      if (!guardCollabEdit(layerId)) return;
      const result = convertLayer(layerId, targetMode, options);
      if (result && (result.tileDeltas.length > 0 || result.layerTreeDelta)) {
        pushHistoryStepRef.current?.(
          'layer-convert',
          t('Convert to {mode}', { mode: tc('expressionColorUpper', targetMode.toUpperCase()) }),
          null,
          null,
          layerId,
          undefined,
          result.tileDeltas,
          undefined,
          undefined,
          undefined,
          false,
          result.layerTreeDelta
        );
        showToast(t('Converted layer to {mode}', { mode: tc('expressionColor', targetMode) }));
      }
    },
    [convertLayer, pushHistoryStepRef, showToast]
  );

  return {
    handleOpenAdjustmentModal,
    handleApplyAdjustment,
    handleOpenLayerStylesModal,
    handleApplyLayerStyles,
    handlePreviewLayerStyles,
    handleOpenFilter,
    handleFilterPreviewChange,
    handleFilterClose,
    handleApplyFilter,
    handleOpenTonalModal,
    handleTonalPreviewChange,
    applyTonalToLayer,
    getTonalLabel,
    handleTonalApply,
    handleTonalCancel,
    handleApplyReverseGradient,
    handleInsert3DRasterLayer,
    handleFillScreentone,
    handleConfirmTone,
    handleApplyExpressionColor,
    handleApplyLayerColor,
    handleConvertLayer,
  };
}
