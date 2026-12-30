import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayerItem, TransformSession } from '../../types/editor';
import { documentStoreActions, useUiStore } from '../../stores';
import { shortcutManager } from '../shortcutManager';

const mockBridge = vi.hoisted(() => ({
  nativeSelectLayerAlpha: vi.fn(async () => ({
    active: true,
    bounds: { x: 10, y: 10, width: 32, height: 32 },
    version: 1,
    hasFloating: false,
  })),
  subscribeNativeSelectionChanged: vi.fn(() => () => {}),
}));

const mockDocStore = vi.hoisted(() => ({
  getActiveDocumentId: vi.fn(() => 'doc-select-mask'),
}));

vi.mock('../nativeEngineBridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../nativeEngineBridge')>();
  return {
    ...actual,
    nativeSelectLayerAlpha: mockBridge.nativeSelectLayerAlpha,
    subscribeNativeSelectionChanged: mockBridge.subscribeNativeSelectionChanged,
  };
});

vi.mock('../documentStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../documentStore')>();
  return {
    ...actual,
    documentStore: {
      ...actual.documentStore,
      getActiveDocumentId: mockDocStore.getActiveDocumentId,
    },
  };
});

import { RightSidebar } from '../../components/RightSidebar';
import { GlobalShortcutListener } from '../../components/GlobalShortcutListener';
import { useAppMenuSections } from '../../hooks/useAppMenuSections';
import { useSelectionTools } from '../../hooks/drawing/useSelectionTools';

class MiniText {
  public nodeType = 3;
  public nodeName = '#text';
  public parentNode: MiniEl | null = null;
  constructor(
    public nodeValue: string,
    public ownerDocument: MiniDoc
  ) {}
}

class MiniEl extends EventTarget {
  public nodeType = 1;
  public nodeName: string;
  public tagName: string;
  public namespaceURI = 'http://www.w3.org/1999/xhtml';
  public parentNode: MiniEl | null = null;
  public childNodes: Array<MiniEl | MiniText> = [];
  public style: Record<string, string> = {};
  public attributes = new Map<string, string>();
  public className = '';
  public disabled = false;
  public checked = false;
  public value = '';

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
    const idx = this.parentNode.childNodes.indexOf(this);
    return idx >= 0 ? (this.parentNode.childNodes[idx + 1] ?? null) : null;
  }
  get textContent(): string {
    return this.childNodes
      .map((n) => (n instanceof MiniText ? n.nodeValue : n.textContent))
      .join('');
  }
  set textContent(value: string) {
    this.childNodes = value ? [new MiniText(value, this.ownerDocument)] : [];
  }

  appendChild<T extends MiniEl | MiniText>(child: T): T {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  removeChild<T extends MiniEl | MiniText>(child: T): T {
    const idx = this.childNodes.indexOf(child);
    if (idx >= 0) this.childNodes.splice(idx, 1);
    child.parentNode = null;
    return child;
  }
  insertBefore<T extends MiniEl | MiniText>(node: T, ref: MiniEl | MiniText | null): T {
    if (!ref) return this.appendChild(node);
    if (node.parentNode) node.parentNode.removeChild(node);
    const idx = this.childNodes.indexOf(ref);
    node.parentNode = this;
    if (idx >= 0) this.childNodes.splice(idx, 0, node);
    else this.childNodes.push(node);
    return node;
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, String(value));
    if (name === 'class') this.className = String(value);
  }
  getAttribute(name: string): string | null {
    if (name === 'class') return this.className || null;
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
  }
  contains(node: unknown): boolean {
    if (node === this) return true;
    return this.childNodes.some((c) => c === node || (c instanceof MiniEl && c.contains(node)));
  }
  focus() {}
  blur() {}
  getBoundingClientRect() {
    return {
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 120,
      bottom: 40,
      width: 120,
      height: 40,
      toJSON: () => ({}),
    };
  }
}

class MiniDoc extends EventTarget {
  public nodeType = 9;
  public documentElement: MiniEl;
  public body: MiniEl;
  public head: MiniEl;
  public activeElement: MiniEl | null = null;
  public defaultView: unknown = null;
  constructor() {
    super();
    this.documentElement = new MiniEl('html', this);
    this.head = new MiniEl('head', this);
    this.body = new MiniEl('body', this);
    this.documentElement.appendChild(this.head);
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
  createComment(text: string) {
    return new MiniText(text, this);
  }
}

function installMiniDom() {
  const doc = new MiniDoc();
  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const winListeners = new Map<string, Set<EventListener>>();
  const win = {
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    navigator: { platform: 'Win32', userAgent: 'Windows' },
    addEventListener(type: string, fn: EventListener) {
      let set = winListeners.get(type);
      if (!set) {
        set = new Set();
        winListeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type: string, fn: EventListener) {
      winListeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt: Event) {
      winListeners.get(evt.type)?.forEach((fn) => fn(evt));
      return true;
    },
    requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id: number) => clearTimeout(id),
    setTimeout,
    clearTimeout,
    HTMLElement: MiniEl,
    Element: MiniEl,
    Node: MiniEl,
    HTMLIFrameElement: class {},
  };
  doc.defaultView = win;

  const prev = {
    window: (globalThis as Record<string, unknown>).window,
    document: (globalThis as Record<string, unknown>).document,
    HTMLElement: (globalThis as Record<string, unknown>).HTMLElement,
    Element: (globalThis as Record<string, unknown>).Element,
    Node: (globalThis as Record<string, unknown>).Node,
    HTMLIFrameElement: (globalThis as Record<string, unknown>).HTMLIFrameElement,
    IS_REACT_ACT_ENVIRONMENT: (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT,
  };
  Object.assign(globalThis, {
    window: win,
    document: doc,
    HTMLElement: MiniEl,
    Element: MiniEl,
    Node: MiniEl,
    HTMLIFrameElement: win.HTMLIFrameElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  return {
    doc,
    container,
    dispatchKeyDown(init: {
      key: string;
      code: string;
      ctrlKey?: boolean;
      shiftKey?: boolean;
      altKey?: boolean;
    }) {
      const evt = {
        type: 'keydown',
        key: init.key,
        code: init.code,
        ctrlKey: Boolean(init.ctrlKey),
        metaKey: false,
        shiftKey: Boolean(init.shiftKey),
        altKey: Boolean(init.altKey),
        repeat: false,
        target: doc.body,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      } as unknown as KeyboardEvent;
      win.dispatchEvent(evt);
    },
    restore() {
      Object.assign(globalThis, prev);
    },
  };
}

function findByAttr(node: MiniEl, attr: string, val: string): MiniEl | null {
  if (node.getAttribute(attr) === val) return node;
  for (const c of node.childNodes) {
    if (c instanceof MiniEl) {
      const hit = findByAttr(c, attr, val);
      if (hit) return hit;
    }
  }
  return null;
}

function getReactProps<T extends Record<string, unknown>>(el: MiniEl): T {
  const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'));
  return (key ? (el as unknown as Record<string, T>)[key] : {}) as T;
}

function makeLayer(overrides: Partial<LayerItem> & { id: string; name: string }): LayerItem {
  return {
    type: 'raster',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    parentId: null,
    hasMask: false,
    ...overrides,
  } as LayerItem;
}

describe('Select Mask Pixels across RightSidebar, Menus, useSelectionTools, and Shortcuts', () => {
  let dom: ReturnType<typeof installMiniDom>;
  let root: Root | null = null;

  beforeEach(() => {
    dom = installMiniDom();
    mockBridge.nativeSelectLayerAlpha.mockClear();
    mockBridge.nativeSelectLayerAlpha.mockResolvedValue({
      active: true,
      bounds: { x: 10, y: 10, width: 32, height: 32 },
      version: 1,
      hasFloating: false,
    });
    documentStoreActions.setActiveEditTarget('layer');
  });

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    dom.restore();
    shortcutManager.setOverrides({});
    useUiStore.setState((s) => ({
      appSettings: { ...s.appSettings, shortcuts: {} },
    }));
  });

  it('RightSidebar: Ctrl+Click (+Shift/+Alt) on mask thumbnail selects mask pixels without switching active layer or edit target, and context menu exposes Select Mask Pixels', () => {
    const onSelectLayer = vi.fn();
    const onSelectEditTarget = vi.fn();
    const onSelectLayerPixels = vi.fn();

    const raster = makeLayer({ id: 'r1', name: 'Layer 1', hasMask: true, maskEnabled: true });
    const adj = makeLayer({
      id: 'a1',
      name: 'Levels 1',
      type: 'adjustment',
      hasMask: true,
      maskEnabled: false,
    });

    root = createRoot(dom.container as unknown as Element);
    act(() => {
      root!.render(
        <RightSidebar
          dockedMode="layers"
          hideColorPanel
          hasOpenDocument
          layers={[raster, adj]}
          activeLayerId="r1"
          selectedLayerIds={['r1']}
          activeEditTarget="mask"
          onSelectEditTarget={onSelectEditTarget}
          onSelectLayerPixels={onSelectLayerPixels}
          historyList={[]}
          historyIndex={-1}
          onJumpToHistory={vi.fn()}
          canUndo={false}
          canRedo={false}
          onUndo={vi.fn()}
          onRedo={vi.fn()}
          onSelectLayer={onSelectLayer}
          onAddLayer={vi.fn()}
          onDuplicateLayer={vi.fn()}
          onDeleteLayer={vi.fn()}
          onToggleVisibility={vi.fn()}
          onToggleLock={vi.fn()}
          onToggleAlphaLock={vi.fn()}
          onToggleClipping={vi.fn()}
          onToggleCollapse={vi.fn()}
          onSetOpacity={vi.fn()}
          onSetBlendMode={vi.fn()}
          onRenameLayer={vi.fn()}
          onMoveLayerToFolder={vi.fn()}
          onSetLayerColorLabel={vi.fn()}
          onSoloLayer={vi.fn()}
          onRemoveLayerMask={vi.fn()}
          onToggleLayerMask={vi.fn()}
          onToggleMaskLinked={vi.fn()}
          onAddLayerMask={vi.fn()}
          onOpenAdjustmentModal={vi.fn()}
          onOpenLayerStylesModal={vi.fn()}
        />
      );
    });

    const adjMaskThumb = findByAttr(dom.container, 'data-testid', 'layer-mask-thumb-a1')!;
    expect(adjMaskThumb).not.toBeNull();
    const maskOnClick = getReactProps<{ onClick?: (e: unknown) => void }>(adjMaskThumb).onClick!;

    act(() => {
      maskOnClick({ stopPropagation: () => {}, ctrlKey: true, shiftKey: false, altKey: false });
      maskOnClick({ stopPropagation: () => {}, ctrlKey: true, shiftKey: true, altKey: false });
      maskOnClick({ stopPropagation: () => {}, ctrlKey: true, shiftKey: false, altKey: true });
      maskOnClick({ stopPropagation: () => {}, ctrlKey: true, shiftKey: true, altKey: true });
    });

    expect(onSelectLayerPixels).toHaveBeenNthCalledWith(1, 'a1', 'replace', 'mask');
    expect(onSelectLayerPixels).toHaveBeenNthCalledWith(2, 'a1', 'add', 'mask');
    expect(onSelectLayerPixels).toHaveBeenNthCalledWith(3, 'a1', 'subtract', 'mask');
    expect(onSelectLayerPixels).toHaveBeenNthCalledWith(4, 'a1', 'intersect', 'mask');
    expect(onSelectLayer).not.toHaveBeenCalled();
    expect(onSelectEditTarget).not.toHaveBeenCalled();

    // Ctrl+Click on layer thumbnail explicitly passes 'layer' even while activeEditTarget === 'mask'
    const rasterThumb = findByAttr(dom.container, 'data-testid', 'layer-thumb-r1')!;
    const layerOnClick = getReactProps<{ onClick?: (e: unknown) => void }>(rasterThumb).onClick!;
    act(() => {
      layerOnClick({ stopPropagation: () => {}, ctrlKey: true, shiftKey: false, altKey: false });
    });
    expect(onSelectLayerPixels).toHaveBeenNthCalledWith(5, 'r1', 'replace', 'layer');

    // Right-click mask thumbnail -> context menu has Select Mask Pixels
    const maskOnContextMenu = getReactProps<{ onContextMenu?: (e: unknown) => void }>(
      adjMaskThumb
    ).onContextMenu!;
    act(() => {
      maskOnContextMenu({
        preventDefault: () => {},
        stopPropagation: () => {},
        clientX: 40,
        clientY: 40,
      });
    });

    const selectMaskBtn = findByAttr(
      dom.doc.body,
      'data-testid',
      'context-menu-select-mask-pixels'
    );
    expect(selectMaskBtn).not.toBeNull();
    expect(selectMaskBtn!.textContent).toContain('Select Mask Pixels');
    act(() => {
      getReactProps<{ onClick?: () => void }>(selectMaskBtn!).onClick?.();
    });
    expect(onSelectLayerPixels).toHaveBeenNthCalledWith(6, 'a1', 'replace', 'mask');
  });

  it('useAppMenuSections: adapts Select menu label & enabled state for masked adjustment layer, and does not add to Layer -> Layer Mask', () => {
    const adj = makeLayer({
      id: 'a1',
      name: 'Curves',
      type: 'adjustment',
      hasMask: true,
      maskEnabled: false,
    });
    let sections: ReturnType<typeof useAppMenuSections> = [];

    function Harness() {
      sections = useAppMenuSections({
        onOpenCollabModal: vi.fn(),
        hasOpenDocument: true,
        dimensions: { width: 512, height: 512, dpi: 72 },
        layers: [adj],
        activeLayer: adj,
        activeLayerId: adj.id,
        selectedLayerIds: [adj.id],
        selection: null,
        canUndo: false,
        canRedo: false,
        flipX: false,
        flipY: false,
        perspectiveRuler: null,
        softProofSettings: {
          enabled: false,
          gamutWarning: false,
          gamutWarningColor: '#808080',
          standard: 'japan-color-2001',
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
        handleSelectLayerPixels: vi.fn(),
        handleExpandSelection: vi.fn(),
        handleContractSelection: vi.fn(),
        handleFeatherSelection: vi.fn(),
        handleAddLayer: vi.fn(),
        handleOpenAdjustmentModal: vi.fn(),
        addLayerMask: vi.fn(),
        removeLayerMask: vi.fn(),
        toggleLayerMask: vi.fn(),
        toggleMaskLinked: vi.fn(),
        duplicateLayer: vi.fn(),
        handleMergeDown: vi.fn(),
        handleOpenLayerStylesModal: vi.fn(),
        toggleLayerColor: vi.fn(),
        handleConvertLayer: vi.fn(),
        deleteLayer: vi.fn(),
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
      documentStoreActions.setActiveEditTarget('layer');
      root!.render(<Harness />);
    });

    const getSelectItem = () =>
      sections.find((s) => s.id === 'select')?.items.find((i) => i.id === 'select-layer-pixels');
    const getMaskSubmenu = () =>
      sections.find((s) => s.id === 'layer')?.items.find((i) => i.id === 'layer-mask-submenu')
        ?.submenu ?? [];

    expect(getSelectItem()?.label).toBe('Select Layer Pixels');
    expect(getSelectItem()?.disabled).toBe(true);

    act(() => {
      documentStoreActions.setActiveEditTarget('mask');
    });

    expect(getSelectItem()?.label).toBe('Select Mask Pixels');
    expect(getSelectItem()?.disabled).toBe(false);
    expect(getMaskSubmenu().some((i) => i.label === 'Select Mask Pixels')).toBe(false);
  });

  it('useSelectionTools: forwards targetMask, allows disabled/adjustment masks, shows Mask is empty toast, and guards active transform', async () => {
    const showToast = vi.fn();
    const adj = makeLayer({
      id: 'a1',
      name: 'Curves',
      type: 'adjustment',
      hasMask: true,
      maskEnabled: false,
    });
    let api: ReturnType<typeof useSelectionTools> | null = null;

    function Harness() {
      api = useSelectionTools({
        dimensions: { width: 512, height: 512, dpi: 72 },
        colorMode: 'color',
        layers: [adj],
        activeLayerId: adj.id,
        activeLayer: adj,
        selectedLayerIds: [adj.id],
        pushHistoryStep: vi.fn(),
        updateLayerThumbnail: vi.fn(),
        showToast,
      });
      return null;
    }

    root = createRoot(dom.container as unknown as Element);
    act(() => {
      documentStoreActions.setActiveEditTarget('mask');
      root!.render(<Harness />);
    });

    // Active edit target is mask on a disabled-mask adjustment layer -> allowed
    await act(async () => {
      api!.handleSelectLayerPixels();
    });
    expect(mockBridge.nativeSelectLayerAlpha).toHaveBeenCalledWith({
      docId: 'doc-select-mask',
      layerId: 'a1',
      mode: 'replace',
      targetMask: true,
    });

    // Empty mask replace -> shows "Mask is empty" toast
    mockBridge.nativeSelectLayerAlpha.mockResolvedValueOnce({
      active: false,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
      version: 2,
      hasFloating: false,
    });
    await act(async () => {
      api!.handleSelectLayerPixels('a1', 'replace', 'mask');
    });
    expect(showToast).toHaveBeenCalledWith('Mask is empty');

    // Guard when transformSession is active
    mockBridge.nativeSelectLayerAlpha.mockClear();
    showToast.mockClear();
    act(() => {
      api!.setTransformSession({ active: true } as unknown as TransformSession);
    });
    await act(async () => {
      api!.handleSelectLayerPixels('a1', 'replace', 'mask');
    });
    expect(mockBridge.nativeSelectLayerAlpha).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith('Finish or cancel the current transform first');
  });

  it('GlobalShortcutListener: blocks layer.selectPixels during active transform and dispatches otherwise', () => {
    shortcutManager.setOverrides({ 'layer.selectPixels': 'Ctrl+Alt+Shift+P' });
    useUiStore.setState((s) => ({
      appSettings: {
        ...s.appSettings,
        shortcuts: { 'layer.selectPixels': 'Ctrl+Alt+Shift+P' },
      },
    }));

    const onSelectPixels = vi.fn();
    const isFalseRef = { current: false };
    const layer = makeLayer({ id: 'l1', name: 'Layer 1', hasMask: true, maskEnabled: true });

    const renderListener = (transformActive: boolean) => (
      <GlobalShortcutListener
        hasOpenDocument={true}
        dimensions={{ width: 512, height: 512, dpi: 72 }}
        layers={[layer]}
        activeLayer={layer}
        activeLayerId={layer.id}
        selection={null}
        transformSession={
          transformActive ? ({ active: true } as unknown as TransformSession) : null
        }
        textSession={null}
        activeAnimationTimeline={null}
        isSpaceDown={false}
        isHostModalOpen={false}
        isDrawingRef={isFalseRef}
        isSelectionPenDrawingRef={isFalseRef}
        isPipetteSamplingRef={isFalseRef}
        handleUndo={() => {}}
        redo={() => {}}
        handleAddLayer={() => {}}
        handleTriggerOpenFile={() => {}}
        handleSave={() => {}}
        handleSaveAs={() => {}}
        duplicateLayer={() => {}}
        handleCutSelection={() => {}}
        handleCopySelection={() => {}}
        handleCopySelectedLayer={() => {}}
        handlePasteSelectedLayer={() => {}}
        handleMoveSelectionToNewLayer={() => {}}
        handleCopySelectionToNewLayer={() => {}}
        handleGroupSelectedLayers={() => {}}
        handleStartTransform={() => {}}
        handleSelectAll={() => {}}
        handleDeselect={() => {}}
        handleInvertSelection={() => {}}
        handleApplyReverseGradient={() => {}}
        handleOpenTonalModal={() => {}}
        handleSelectLayerPixels={onSelectPixels}
        handleUpdateAnimationTimeline={() => {}}
        handleAddAnimationCel={() => {}}
        toggleFlipHorizontal={() => {}}
        toggleFlipVertical={() => {}}
        handleClearSelection={() => {}}
        handleDeleteSelectedLayer={() => {}}
        handleCancelTransform={() => {}}
        handleCancelText={() => {}}
        handleApplyTransform={() => {}}
        handleProcessFile={() => {}}
        showToast={() => {}}
      />
    );

    root = createRoot(dom.container as unknown as Element);
    act(() => {
      root!.render(renderListener(true));
    });
    act(() => {
      dom.dispatchKeyDown({ key: 'p', code: 'KeyP', ctrlKey: true, altKey: true, shiftKey: true });
    });
    expect(onSelectPixels).not.toHaveBeenCalled();

    act(() => {
      root!.render(renderListener(false));
    });
    act(() => {
      dom.dispatchKeyDown({ key: 'p', code: 'KeyP', ctrlKey: true, altKey: true, shiftKey: true });
    });
    expect(onSelectPixels).toHaveBeenCalledTimes(1);
  });
});
