import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayerItem } from '../../types/editor';
import {
  isMaskEditTargetActive,
  layerHasMask,
  useLayerManager,
} from '../../hooks/useLayerManager';
import { useCollabSync } from '../../hooks/useCollabSync';
import { useDrawingHistory } from '../../hooks/drawing/useDrawingHistory';
import { useAppMenuSections } from '../../hooks/useAppMenuSections';
import { RightSidebar } from '../../components/RightSidebar';
import { documentStoreActions, useDocumentStore } from '../../stores';
import { multiplayerService } from '../../services/multiplayerService';

const mockNative = vi.hoisted(() => ({
  clearNativeLayer: vi.fn(async () => ({ history: { entries: [], currentIndex: -1 } })),
  removeNativeLayerMask: vi.fn(async () => ({ history: { entries: [], currentIndex: -1 } })),
  requestNativeThumbnails: vi.fn(async () => {}),
  setNativeActiveLayer: vi.fn(async () => {}),
  deleteNativeLayer: vi.fn(async () => null),
  syncNativeLayers: vi.fn(async () => null),
}));

vi.mock('../../utils/nativeEngineBridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../utils/nativeEngineBridge')>();
  return {
    ...actual,
    clearNativeLayer: mockNative.clearNativeLayer,
    removeNativeLayerMask: mockNative.removeNativeLayerMask,
    requestNativeThumbnails: mockNative.requestNativeThumbnails,
    setNativeActiveLayer: mockNative.setNativeActiveLayer,
    deleteNativeLayer: mockNative.deleteNativeLayer,
    syncNativeLayers: mockNative.syncNativeLayers,
  };
});

class MiniText {
  nodeType = 3;
  nodeName = '#text';
  parentNode: MiniEl | null = null;
  constructor(
    public nodeValue: string,
    public ownerDocument: MiniDoc
  ) {}
}

class MiniEl extends EventTarget {
  nodeType = 1;
  nodeName: string;
  tagName: string;
  namespaceURI = 'http://www.w3.org/1999/xhtml';
  parentNode: MiniEl | null = null;
  childNodes: Array<MiniEl | MiniText> = [];
  style: Record<string, string> = {};
  attributes = new Map<string, string>();
  className = '';
  disabled = false;
  value = '';
  scrollTop = 0;
  clientHeight = 400;
  scrollHeight = 400;

  constructor(
    tagName: string,
    public ownerDocument: MiniDoc
  ) {
    super();
    this.tagName = tagName.toUpperCase();
    this.nodeName = this.tagName;
  }

  get children(): MiniEl[] {
    return this.childNodes.filter((n): n is MiniEl => n instanceof MiniEl);
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get lastChild() {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  get nextSibling(): MiniEl | MiniText | null {
    if (!this.parentNode) return null;
    const i = this.parentNode.childNodes.indexOf(this);
    return i >= 0 ? (this.parentNode.childNodes[i + 1] ?? null) : null;
  }
  get textContent(): string {
    return this.childNodes
      .map((n) => (n instanceof MiniText ? n.nodeValue : n.textContent))
      .join('');
  }
  set textContent(v: string) {
    this.childNodes = [];
    if (v) this.appendChild(new MiniText(String(v), this.ownerDocument));
  }
  appendChild<T extends MiniEl | MiniText>(child: T): T {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  insertBefore<T extends MiniEl | MiniText>(child: T, ref: MiniEl | MiniText | null): T {
    if (!ref) return this.appendChild(child);
    if (child.parentNode) child.parentNode.removeChild(child);
    const i = this.childNodes.indexOf(ref);
    if (i < 0) return this.appendChild(child);
    child.parentNode = this;
    this.childNodes.splice(i, 0, child);
    return child;
  }
  removeChild<T extends MiniEl | MiniText>(child: T): T {
    const i = this.childNodes.indexOf(child);
    if (i >= 0) {
      this.childNodes.splice(i, 1);
      child.parentNode = null;
    }
    return child;
  }
  setAttribute(name: string, val: string) {
    const s = String(val);
    this.attributes.set(name, s);
    if (name === 'class') this.className = s;
    if (name === 'disabled') this.disabled = true;
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
    if (name === 'disabled') this.disabled = false;
  }
  contains(other: unknown): boolean {
    if (other === this) return true;
    for (const c of this.childNodes) {
      if (c === other) return true;
      if (c instanceof MiniEl && c.contains(other)) return true;
    }
    return false;
  }
  focus() {}
  blur() {}
  getBoundingClientRect() {
    return { left: 0, top: 0, right: 100, bottom: 24, width: 100, height: 24, x: 0, y: 0 };
  }
  click() {
    if (this.disabled) return;
    const ev = new Event('click', { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'target', { value: this });
    let cur: MiniEl | MiniDoc | null = this;
    while (cur) {
      cur.dispatchEvent(ev);
      if (cur instanceof MiniEl) {
        cur = cur.parentNode ?? (cur === this.ownerDocument.documentElement ? this.ownerDocument : null);
      } else {
        cur = null;
      }
    }
  }
}

class MiniDoc extends EventTarget {
  nodeType = 9;
  nodeName = '#document';
  body: MiniEl;
  documentElement: MiniEl;
  activeElement: MiniEl | null = null;
  defaultView: unknown = null;
  constructor() {
    super();
    this.documentElement = new MiniEl('html', this);
    this.body = new MiniEl('body', this);
    this.documentElement.appendChild(this.body);
  }
  createElement(tag: string) {
    return new MiniEl(tag, this);
  }
  createElementNS(_ns: string, tag: string) {
    return new MiniEl(tag, this);
  }
  createTextNode(text: string) {
    return new MiniText(text, this);
  }
  createDocumentFragment() {
    return new MiniEl('#fragment', this);
  }
}

function installMiniDom() {
  const g = globalThis as unknown as Record<string, unknown>;
  const prevWin = g.window;
  const prevDoc = g.document;
  const prevNode = g.Node;
  const prevEl = g.Element;
  const prevHtmlEl = g.HTMLElement;
  const prevIFrame = g.HTMLIFrameElement;
  const prevActEnv = g.IS_REACT_ACT_ENVIRONMENT;

  class MiniIFrame extends MiniEl {}
  const doc = new MiniDoc();
  const win = Object.assign(new EventTarget(), {
    document: doc,
    location: { href: 'http://localhost/', origin: 'http://localhost', pathname: '/', search: '', hash: '' },
    Node: MiniEl,
    Element: MiniEl,
    HTMLElement: MiniEl,
    HTMLIFrameElement: MiniIFrame,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    navigator: { platform: 'Win32', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' },
    requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id: number) => clearTimeout(id),
    setTimeout,
    clearTimeout,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  });
  doc.defaultView = win;

  g.window = win;
  g.document = doc;
  g.Node = MiniEl;
  g.Element = MiniEl;
  g.HTMLElement = MiniEl;
  g.HTMLIFrameElement = MiniIFrame;
  g.IS_REACT_ACT_ENVIRONMENT = true;

  const container = doc.createElement('div');
  doc.body.appendChild(container);

  return {
    doc,
    win,
    container,
    cleanup: () => {
      g.window = prevWin;
      g.document = prevDoc;
      g.Node = prevNode;
      g.Element = prevEl;
      g.HTMLElement = prevHtmlEl;
      g.HTMLIFrameElement = prevIFrame;
      g.IS_REACT_ACT_ENVIRONMENT = prevActEnv;
    },
  };
}

function findButtons(root: MiniEl): MiniEl[] {
  const out: MiniEl[] = [];
  const walk = (el: MiniEl) => {
    if (el.tagName === 'BUTTON') out.push(el);
    for (const c of el.children) walk(c);
  };
  walk(root);
  return out;
}

function makeLayer(overrides: Partial<LayerItem> & { id: string; name: string }): LayerItem {
  return {
    type: 'raster',
    visible: true,
    opacity: 1,
    blendMode: 'normal',
    locked: false,
    parentId: null,
    thumbnailUrl: '',
    ...overrides,
  };
}

describe('Layer Mask Clear & Delete targeting', () => {
  let dom: ReturnType<typeof installMiniDom>;
  let root: Root | null = null;

  beforeEach(() => {
    dom = installMiniDom();
    vi.clearAllMocks();
    documentStoreActions.setActiveEditTarget('layer');
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    documentStoreActions.setActiveEditTarget('layer');
    dom.cleanup();
  });

  it('isMaskEditTargetActive distinguishes single masked layer, unmasked layer, and multi-select', () => {
    const masked = makeLayer({ id: 'l1', name: 'Layer 1', hasMask: true });
    const plain = makeLayer({ id: 'l2', name: 'Layer 2' });

    expect(layerHasMask(masked)).toBe(true);
    expect(layerHasMask(plain)).toBe(false);

    expect(isMaskEditTargetActive('mask', masked, ['l1'])).toBe(true);
    expect(isMaskEditTargetActive('layer', masked, ['l1'])).toBe(false);
    expect(isMaskEditTargetActive('mask', plain, ['l2'])).toBe(false);
    expect(isMaskEditTargetActive('mask', masked, ['l1', 'l2'])).toBe(false);
  });

  it('useLayerManager: toggleLayerSelection resets edit target on multi-select, clearActiveLayer targets mask, removeLayerMask resets target synchronously', () => {
    let api!: ReturnType<typeof useLayerManager>;
    function Harness() {
      api = useLayerManager({
        dimensions: { width: 256, height: 256, dpi: 72 },
        activeSessionId: 'doc-1',
      });
      return null;
    }

    root = createRoot(dom.container as unknown as Element);
    act(() => {
      root!.render(<Harness />);
    });

    const l1 = makeLayer({ id: 'l1', name: 'Layer 1', hasMask: true, maskEnabled: true });
    const l2 = makeLayer({ id: 'l2', name: 'Layer 2', hasMask: true, maskEnabled: true });
    act(() => {
      api.setLayers([l1, l2]);
      api.layersRef.current = [l1, l2];
      api.setActiveLayerId('l1');
      documentStoreActions.setActiveEditTarget('mask');
    });

    // Clear while mask is active passes targetMask = true
    act(() => {
      api.clearActiveLayer();
    });
    expect(mockNative.clearNativeLayer).toHaveBeenLastCalledWith('doc-1', 'l1', true, true);

    // Multi-selecting a second layer resets activeEditTarget back to 'layer'
    act(() => {
      api.toggleLayerSelection('l2', true, false);
    });
    expect(useDocumentStore.getState().activeEditTarget).toBe('layer');

    // Re-focus single layer's mask, then removeLayerMask synchronously resets edit target to 'layer'
    act(() => {
      api.setActiveLayerId('l1');
      documentStoreActions.setActiveEditTarget('mask');
      api.removeLayerMask('l1');
    });
    expect(useDocumentStore.getState().activeEditTarget).toBe('layer');
    expect(mockNative.removeNativeLayerMask).toHaveBeenCalledWith('doc-1', 'l1', false, true);
  });

  it('useCollabSync: Clear Mask preserves vector strokes & skips sendLayerClear; Delete Selected deletes mask instead of layer', () => {
    const clearActiveLayer = vi.fn();
    const deleteLayer = vi.fn();
    const deleteSelectedLayers = vi.fn();
    const removeLayerMask = vi.fn();
    const showToast = vi.fn();
    const sendLayerClearSpy = vi.spyOn(multiplayerService, 'sendLayerClear').mockImplementation(() => {});

    const vecLayer = makeLayer({
      id: 'vec-1',
      name: 'Vector 1',
      type: 'vector',
      hasMask: true,
      vectorStrokes: [{ id: 's1' } as never],
    });

    let collabApi!: ReturnType<typeof useCollabSync>;
    function Harness({ layers, activeLayerId, selectedLayerIds }: { layers: LayerItem[]; activeLayerId: string; selectedLayerIds: string[] }) {
      collabApi = useCollabSync({
        hasOpenDocument: true,
        dimensions: { width: 256, height: 256, dpi: 72 },
        colorMode: 'color',
        layers,
        activeLayerId,
        selectedLayerIds,
        pushHistoryStepRef: { current: null },
        selectiveUndoRef: { current: () => {} },
        resetZoomAndCenter: vi.fn(),
        navigation: {
          zoom: 1,
          rotation: 0,
          flipX: false,
          flipY: false,
          panX: 0,
          panY: 0,
          setPanAndZoom: vi.fn(),
        } as unknown as Parameters<typeof useCollabSync>[0]['navigation'],
        viewportRef: { current: null },
        resetHistory: vi.fn(),
        setLayers: vi.fn(),
        setActiveLayerId: vi.fn(),
        toggleLock: vi.fn(),
        addLayer: vi.fn(() => vecLayer),
        addRemoteLayer: vi.fn(),
        deleteLayer,
        deleteRemoteLayer: vi.fn(),
        applyRemoteLayerUpdate: vi.fn(),
        applyRemoteLayerTree: vi.fn(),
        applyRemoteMaskData: vi.fn(),
        deleteSelectedLayers,
        groupSelectedLayers: vi.fn(),
        syncRemoteDocument: vi.fn(),
        renameLayer: vi.fn(),
        toggleVisibility: vi.fn(),
        setOpacity: vi.fn(),
        clearActiveLayer,
        removeLayerMask,
        updateLayerThumbnail: vi.fn(),
        showToast,
      });
      return null;
    }

    root = createRoot(dom.container as unknown as Element);
    act(() => {
      root!.render(
        <Harness layers={[vecLayer]} activeLayerId="vec-1" selectedLayerIds={['vec-1']} />
      );
      documentStoreActions.setActiveEditTarget('mask');
    });

    // Clear with mask active: calls clearActiveLayer, preserves vectorStrokes, does NOT call sendLayerClear
    act(() => {
      collabApi.handleClearActiveLayer();
    });
    expect(clearActiveLayer).toHaveBeenCalledTimes(1);
    expect(vecLayer.vectorStrokes).toHaveLength(1);
    expect(sendLayerClearSpy).not.toHaveBeenCalled();

    // Delete with mask active: calls removeLayerMask, NOT deleteLayer / deleteSelectedLayers
    act(() => {
      collabApi.handleDeleteSelectedLayers();
    });
    expect(removeLayerMask).toHaveBeenCalledWith('vec-1');
    expect(deleteLayer).not.toHaveBeenCalled();
    expect(deleteSelectedLayers).not.toHaveBeenCalled();

    // Locked ancestor folder blocks mask delete with 'Group is locked'
    const lockedFolder = makeLayer({ id: 'f1', name: 'Folder', type: 'folder', locked: true });
    const child = makeLayer({ id: 'c1', name: 'Child', parentId: 'f1', hasMask: true });
    act(() => {
      root!.render(
        <Harness layers={[lockedFolder, child]} activeLayerId="c1" selectedLayerIds={['c1']} />
      );
      documentStoreActions.setActiveEditTarget('mask');
    });
    removeLayerMask.mockClear();
    act(() => {
      collabApi.handleDeleteSelectedLayers();
    });
    expect(removeLayerMask).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith('Group is locked');

    sendLayerClearSpy.mockRestore();
  });

  it('useDrawingHistory.clearCanvas (File > Clear Canvas) clears mask when mask is active and preserves vector strokes', async () => {
    const vecLayer = makeLayer({
      id: 'vec-1',
      name: 'Vector 1',
      type: 'vector',
      hasMask: true,
      vectorStrokes: [{ id: 's1' } as never],
    });
    const layersRef = { current: [vecLayer] as LayerItem[] | undefined };
    const dimsRef = { current: { width: 256, height: 256, dpi: 72 } };
    const activeIdRef = { current: 'vec-1' };
    const colorModeRef = { current: 'color' as const };
    const sendLayerClearSpy = vi.spyOn(multiplayerService, 'sendLayerClear').mockImplementation(() => {});

    let histApi!: ReturnType<typeof useDrawingHistory>;
    function Harness() {
      histApi = useDrawingHistory({
        activeSessionId: 'doc-1',
        activeLayerId: 'vec-1',
        activeLayerLocked: false,
        dimensions: dimsRef.current,
        dimensionsRef: dimsRef,
        activeLayerIdRef: activeIdRef,
        colorModeRef,
        layersRef,
        onUpdateLayerThumbnail: vi.fn(),
        onUpdateMaskThumbnailRef: { current: undefined },
        isDrawingRef: { current: false },
        lastStrokeEndRef: { current: null },
        abortActiveStrokeRef: { current: () => {} },
      });
      return null;
    }

    root = createRoot(dom.container as unknown as Element);
    act(() => {
      root!.render(<Harness />);
      documentStoreActions.setActiveEditTarget('mask');
    });

    await act(async () => {
      histApi.clearCanvas();
      await Promise.resolve();
    });

    expect(mockNative.clearNativeLayer).toHaveBeenLastCalledWith('doc-1', 'vec-1', true, true);
    expect(vecLayer.vectorStrokes).toHaveLength(1);
    expect(sendLayerClearSpy).not.toHaveBeenCalled();
    sendLayerClearSpy.mockRestore();
  });

  it('RightSidebar Trash icon deletes the Layer Mask when mask is active and deletes layer(s) otherwise', () => {
    const onDeleteLayer = vi.fn();
    const onDeleteSelectedLayers = vi.fn();
    const onRemoveLayerMask = vi.fn();

    const onlyLayer = makeLayer({ id: 'layer-1', name: 'Layer 1', hasMask: true, maskEnabled: true });
    const renderSidebar = (
      layers: LayerItem[],
      activeEditTarget: 'layer' | 'mask',
      selectedLayerIds: string[]
    ) => {
      act(() => {
        root!.render(
          <RightSidebar
            dockedMode="layers"
            hideColorPanel
            hasOpenDocument
            layers={layers}
            activeLayerId={layers[layers.length - 1].id}
            selectedLayerIds={selectedLayerIds}
            activeEditTarget={activeEditTarget}
            historyList={[]}
            historyIndex={-1}
            onJumpToHistory={vi.fn()}
            canUndo={false}
            canRedo={false}
            onUndo={vi.fn()}
            onRedo={vi.fn()}
            onSelectLayer={vi.fn()}
            onAddLayer={vi.fn()}
            onDuplicateLayer={vi.fn()}
            onDeleteLayer={onDeleteLayer}
            onDeleteSelectedLayers={onDeleteSelectedLayers}
            onRemoveLayerMask={onRemoveLayerMask}
            onToggleVisibility={vi.fn()}
            onSetOpacity={vi.fn()}
            onSetBlendMode={vi.fn()}
            onToggleLock={vi.fn()}
            onToggleAlphaLock={vi.fn()}
            onToggleClipping={vi.fn()}
            onToggleCollapse={vi.fn()}
            onRenameLayer={vi.fn()}
            onMoveLayerToFolder={vi.fn()}
            onAddLayerMask={vi.fn()}
            onOpenAdjustmentModal={vi.fn()}
            onOpenLayerStylesModal={vi.fn()}
          />
        );
      });
    };

    root = createRoot(dom.container as unknown as Element);

    // 1. Single layer with mask active -> Trash icon says "Delete Layer Mask" and calls onRemoveLayerMask
    renderSidebar([onlyLayer], 'mask', ['layer-1']);
    let trashBtn = findButtons(dom.container).find(
      (b) => b.getAttribute('title') === 'Delete Layer Mask'
    );
    expect(trashBtn).toBeDefined();
    expect(trashBtn?.disabled).toBe(false);
    act(() => {
      trashBtn!.click();
    });
    expect(onRemoveLayerMask).toHaveBeenCalledWith('layer-1');
    expect(onDeleteLayer).not.toHaveBeenCalled();

    // 2. Locked layer with mask active -> Trash icon disabled with "Unlock layer to delete"
    const lockedLayer = makeLayer({ id: 'layer-1', name: 'Layer 1', hasMask: true, locked: true });
    renderSidebar([lockedLayer], 'mask', ['layer-1']);
    trashBtn = findButtons(dom.container).find(
      (b) => b.getAttribute('title') === 'Unlock layer to delete'
    );
    expect(trashBtn).toBeDefined();
    expect(trashBtn?.disabled).toBe(true);

    // 3. Multi-select -> Trash icon targets layers (even if activeEditTarget were still 'mask')
    const l2 = makeLayer({ id: 'layer-2', name: 'Layer 2', hasMask: true });
    onRemoveLayerMask.mockClear();
    renderSidebar([onlyLayer, l2], 'mask', ['layer-1', 'layer-2']);
    trashBtn = findButtons(dom.container).find(
      (b) => b.getAttribute('title') === 'Delete Layer'
    );
    expect(trashBtn).toBeDefined();
    act(() => {
      trashBtn!.click();
    });
    expect(onDeleteSelectedLayers).toHaveBeenCalledTimes(1);
    expect(onRemoveLayerMask).not.toHaveBeenCalled();
  });

  it('useAppMenuSections reuses existing labels and enables Layer > Delete Layer on a single masked layer', () => {
    const removeLayerMask = vi.fn();
    const deleteLayer = vi.fn();
    const onlyLayer = makeLayer({ id: 'layer-1', name: 'Layer 1', hasMask: true });

    let sections!: ReturnType<typeof useAppMenuSections>;
    function Harness() {
      sections = useAppMenuSections({
        hasOpenDocument: true,
        dimensions: { width: 256, height: 256, dpi: 72 },
        layers: [onlyLayer],
        selectedLayerIds: ['layer-1'],
        activeLayer: onlyLayer,
        activeLayerId: 'layer-1',
        selection: null,
        canUndo: false,
        canRedo: false,
        flipX: false,
        flipY: false,
        perspectiveRuler: null,
        softProofSettings: {
          enabled: false,
          standard: 'japan-color-2001',
          gamutWarning: false,
          gamutWarningColor: '#00ff00',
        },
        activeAnimationTimeline: null,
        clearCanvas: vi.fn(),
        handleUndo: vi.fn(),
        redo: vi.fn(),
        handleTriggerOpenFile: vi.fn(),
        handleTriggerImport3DFile: vi.fn(),
        handleSave: vi.fn(),
        handleSaveAs: vi.fn(),
        handleExportImage: vi.fn(),
        handleCutSelection: vi.fn(),
        handleCopySelection: vi.fn(),
        handleMoveSelectionToNewLayer: vi.fn(),
        handleClearSelection: vi.fn(),
        handleDeleteOutsideSelection: vi.fn(),
        handleCopySelectedLayer: vi.fn(),
        handlePasteSelectedLayer: vi.fn(),
        handleTriggerPasteFromFile: vi.fn(),
        handleDeleteSelectedLayer: vi.fn(),
        handleClearActiveLayer: vi.fn(),
        handleStartTransform: vi.fn(),
        handleDeselect: vi.fn(),
        handleFillSelectionColor: vi.fn(),
        handleOpenTonalModal: vi.fn(),
        handleApplyReverseGradient: vi.fn(),
        handleSelectAll: vi.fn(),
        handleInvertSelection: vi.fn(),
        handleExpandSelection: vi.fn(),
        handleContractSelection: vi.fn(),
        handleFeatherSelection: vi.fn(),
        handleAddLayer: vi.fn(),
        handleOpenAdjustmentModal: vi.fn(),
        addLayerMask: vi.fn(),
        removeLayerMask,
        toggleLayerMask: vi.fn(),
        toggleMaskLinked: vi.fn(),
        duplicateLayer: vi.fn(),
        handleMergeDown: vi.fn(),
        handleOpenLayerStylesModal: vi.fn(),
        toggleLayerColor: vi.fn(),
        handleConvertLayer: vi.fn(),
        deleteLayer,
        handleOpenFilter: vi.fn(),
        zoomIn: vi.fn(),
        zoomOut: vi.fn(),
        resetZoomAndCenter: vi.fn(),
        resetZoomTo100: vi.fn(),
        resetRotation: vi.fn(),
        toggleFlipHorizontal: vi.fn(),
        toggleFlipVertical: vi.fn(),
        resetViewFlip: vi.fn(),
        handleUpdateAnimationTimeline: vi.fn(),
        handleAddAnimationCel: vi.fn(),
        showToast: vi.fn(),
      });
      return null;
    }

    root = createRoot(dom.container as unknown as Element);
    act(() => {
      documentStoreActions.setActiveEditTarget('mask');
      root!.render(<Harness />);
    });

    const editMenu = sections.find((s) => s.id === 'edit');
    const editClear = editMenu?.items.find((i) => i.id === 'edit-delete');
    expect(editClear?.label).toBe('Clear Active Layer');

    const layerMenu = sections.find((s) => s.id === 'layer');
    const layerDelete = layerMenu?.items.find((i) => i.id === 'layer-delete');
    expect(layerDelete?.label).toBe('Delete Layer');
    expect(layerDelete?.disabled).toBe(false);

    act(() => {
      layerDelete?.onClick?.();
    });
    expect(removeLayerMask).toHaveBeenCalledWith('layer-1');
    expect(deleteLayer).not.toHaveBeenCalled();
  });
});
