import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayerItem, TransformSession } from '../../types/editor';
import { documentStoreActions, useUiStore } from '../../stores';
import { shortcutManager } from '../shortcutManager';
import { positionContextSubmenu } from '../contextMenuPosition';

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

    const onToggleMaskLinked = vi.fn();
    const raster = makeLayer({
      id: 'r1',
      name: 'Layer 1',
      hasMask: true,
      maskEnabled: true,
      maskLinked: true,
    });
    const adj = makeLayer({
      id: 'a1',
      name: 'Levels 1',
      type: 'adjustment',
      hasMask: true,
      maskEnabled: false,
      maskLinked: false,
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
          onToggleMaskLinked={onToggleMaskLinked}
          onAddLayerMask={vi.fn()}
          onMergeDown={vi.fn()}
          onOpenAdjustmentModal={vi.fn()}
          onOpenLayerStylesModal={vi.fn()}
        />
      );
    });

    // Linked mask renders a link icon; unlinked mask renders no icon in the gap but remains clickable
    const linkedBtn = findByAttr(dom.container, 'data-testid', 'layer-mask-link-r1')!;
    const unlinkedBtn = findByAttr(dom.container, 'data-testid', 'layer-mask-link-a1')!;
    expect(linkedBtn).not.toBeNull();
    expect(unlinkedBtn).not.toBeNull();
    expect(linkedBtn.children.length).toBeGreaterThan(0);
    expect(unlinkedBtn.children.length).toBe(0);
    act(() => {
      getReactProps<{ onClick?: (e: unknown) => void }>(unlinkedBtn).onClick?.({
        stopPropagation: () => {},
      });
    });
    expect(onToggleMaskLinked).toHaveBeenCalledWith('a1');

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

    // Right-click mask thumbnail -> context menu has "Selection from Layer" flyout submenu
    const maskOnContextMenu = getReactProps<{ onContextMenu?: (e: unknown) => void }>(
      adjMaskThumb
    ).onContextMenu!;
    const maskModes: Array<['replace' | 'add' | 'subtract' | 'intersect', string]> = [
      ['replace', 'New Selection'],
      ['add', 'Add to Selection'],
      ['subtract', 'Subtract from Selection'],
      ['intersect', 'Intersect with Selection'],
    ];

    for (const [mode, expectedLabel] of maskModes) {
      act(() => {
        maskOnContextMenu({
          preventDefault: () => {},
          stopPropagation: () => {},
          clientX: 40,
          clientY: 40,
        });
      });

      const trigger = findByAttr(dom.doc.body, 'data-testid', 'context-menu-selection-from-layer');
      expect(trigger).not.toBeNull();
      expect(trigger!.textContent).toContain('Selection from Layer');
      // In the mask context menu, Selection from Layer sits below Delete Mask with a divider above it
      const maskMenu = findByAttr(dom.doc.body, 'role', 'menu')!;
      const maskMenuChildren = maskMenu.children;
      const triggerIdx = maskMenuChildren.indexOf(trigger!);
      expect(triggerIdx).toBeGreaterThan(1);
      expect(maskMenuChildren[triggerIdx - 1].tagName).toBe('DIV');
      expect(maskMenuChildren[triggerIdx - 2].textContent).toBe('Delete Mask');
      expect(
        findByAttr(dom.doc.body, 'data-testid', 'context-menu-selection-from-layer-submenu')
      ).toBeNull();

      act(() => {
        getReactProps<{ onMouseEnter?: () => void }>(trigger!).onMouseEnter?.();
      });

      const submenu = findByAttr(
        dom.doc.body,
        'data-testid',
        'context-menu-selection-from-layer-submenu'
      );
      expect(submenu).not.toBeNull();

      const itemBtn = findByAttr(
        dom.doc.body,
        'data-testid',
        `context-menu-select-from-layer-${mode}`
      );
      expect(itemBtn).not.toBeNull();
      expect(itemBtn!.textContent).toContain(expectedLabel);
      // Only New Selection shows Ctrl+Click hint in the right-click context menu
      if (mode === 'replace') {
        expect(itemBtn!.textContent).toContain('Ctrl+Click');
      } else {
        expect(itemBtn!.textContent).not.toContain('Ctrl+');
      }

      act(() => {
        getReactProps<{ onClick?: () => void }>(itemBtn!).onClick?.();
      });
      expect(onSelectLayerPixels).toHaveBeenLastCalledWith('a1', mode, 'mask');
      expect(
        findByAttr(dom.doc.body, 'data-testid', 'context-menu-selection-from-layer-submenu')
      ).toBeNull();
    }

    // Right-click raster layer row -> "Selection from Layer" submenu targets 'layer' and Escape closes submenu first
    const rasterRow = findByAttr(dom.container, 'data-layer-id', 'r1')!;
    const layerOnContextMenu = getReactProps<{ onContextMenu?: (e: unknown) => void }>(
      rasterRow
    ).onContextMenu!;
    act(() => {
      layerOnContextMenu({
        preventDefault: () => {},
        stopPropagation: () => {},
        clientX: 40,
        clientY: 40,
      });
    });

    const layerTrigger = findByAttr(
      dom.doc.body,
      'data-testid',
      'context-menu-selection-from-layer'
    );
    expect(layerTrigger).not.toBeNull();
    // In the layer context menu, Selection from Layer sits directly below Merge with Layer Below
    const layerMenu = findByAttr(dom.doc.body, 'role', 'menu')!;
    const mergeDownBtn = findByAttr(layerMenu, 'data-testid', 'context-menu-merge-down');
    expect(mergeDownBtn).not.toBeNull();
    expect(layerMenu.children.indexOf(layerTrigger!)).toBe(
      layerMenu.children.indexOf(mergeDownBtn!) + 1
    );
    act(() => {
      getReactProps<{ onClick?: () => void }>(layerTrigger!).onClick?.();
    });
    expect(
      findByAttr(dom.doc.body, 'data-testid', 'context-menu-selection-from-layer-submenu')
    ).not.toBeNull();

    // First Escape closes only the flyout submenu, leaving the parent context menu open
    act(() => {
      dom.dispatchKeyDown({ key: 'Escape', code: 'Escape' });
    });
    expect(
      findByAttr(dom.doc.body, 'data-testid', 'context-menu-selection-from-layer-submenu')
    ).toBeNull();
    expect(
      findByAttr(dom.doc.body, 'data-testid', 'context-menu-selection-from-layer')
    ).not.toBeNull();

    // Re-open via click and invoke Subtract from Selection on layer target
    act(() => {
      getReactProps<{ onClick?: () => void }>(
        findByAttr(dom.doc.body, 'data-testid', 'context-menu-selection-from-layer')!
      ).onClick?.();
    });
    act(() => {
      getReactProps<{ onClick?: () => void }>(
        findByAttr(dom.doc.body, 'data-testid', 'context-menu-select-from-layer-subtract')!
      ).onClick?.();
    });
    expect(onSelectLayerPixels).toHaveBeenLastCalledWith('r1', 'subtract', 'layer');
  });

  it('positionContextSubmenu: opens to the right when space permits and flips left near right edge', () => {
    const fakeSubmenu = {
      offsetWidth: 200,
      offsetHeight: 120,
      style: {} as CSSStyleDeclaration,
    } as unknown as HTMLElement;

    // Viewport width is 1280 in mini DOM; trigger near left -> opens right
    positionContextSubmenu(fakeSubmenu, {
      left: 100,
      right: 260,
      top: 120,
      bottom: 144,
      width: 160,
      height: 24,
      x: 100,
      y: 120,
      toJSON: () => ({}),
    });
    expect(fakeSubmenu.style.left).toBe('264px');
    expect(fakeSubmenu.style.top).toBe('116px');

    // Trigger near right edge -> flips left
    positionContextSubmenu(fakeSubmenu, {
      left: 1080,
      right: 1260,
      top: 120,
      bottom: 144,
      width: 180,
      height: 24,
      x: 1080,
      y: 120,
      toJSON: () => ({}),
    });
    expect(fakeSubmenu.style.left).toBe('876px');
  });

  it('useAppMenuSections: exposes Selection from Layer submenu in Select menu with all 4 modes & hints, adapts disabled state, and does not add to Layer menu', () => {
    const adj = makeLayer({
      id: 'a1',
      name: 'Curves',
      type: 'adjustment',
      hasMask: true,
      maskEnabled: false,
    });
    const handleSelectLayerPixels = vi.fn();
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
        changeLayerRulers: vi.fn(),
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
        handleSelectLayerPixels,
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

    const getSelectionFromLayer = () =>
      sections
        .find((s) => s.id === 'select')
        ?.items.find((i) => i.id === 'select-from-layer-submenu');
    const getLayerMenu = () => sections.find((s) => s.id === 'layer')?.items ?? [];
    const getMaskSubmenu = () =>
      getLayerMenu().find((i) => i.id === 'layer-mask-submenu')?.submenu ?? [];

    expect(getSelectionFromLayer()?.label).toBe('Selection from Layer');
    expect(getSelectionFromLayer()?.disabled).toBe(true);

    act(() => {
      documentStoreActions.setActiveEditTarget('mask');
    });

    const parent = getSelectionFromLayer();
    expect(parent?.label).toBe('Selection from Layer');
    expect(parent?.disabled).toBe(false);
    expect(parent?.submenu?.map((i) => [i.id, i.label, i.shortcutHint])).toEqual([
      ['select-layer-pixels', 'New Selection', 'Ctrl+Click'],
      ['select-layer-pixels-add', 'Add to Selection', 'Ctrl+Shift+Click'],
      ['select-layer-pixels-subtract', 'Subtract from Selection', 'Ctrl+Alt+Click'],
      ['select-layer-pixels-intersect', 'Intersect with Selection', 'Ctrl+Shift+Alt+Click'],
    ]);

    // Every submenu action forwards its combine mode
    for (const item of parent?.submenu ?? []) {
      item.onClick?.();
    }
    expect(handleSelectLayerPixels).toHaveBeenNthCalledWith(1, undefined, 'replace');
    expect(handleSelectLayerPixels).toHaveBeenNthCalledWith(2, undefined, 'add');
    expect(handleSelectLayerPixels).toHaveBeenNthCalledWith(3, undefined, 'subtract');
    expect(handleSelectLayerPixels).toHaveBeenNthCalledWith(4, undefined, 'intersect');

    // Only in Select menu, not added to Layer menu or Layer -> Layer Mask
    expect(getLayerMenu().some((i) => i.id === 'select-from-layer-submenu')).toBe(false);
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

  it('RightSidebar: enables folder & frame-folder layer masks, target switching, context menus, and keeps Alpha Lock hidden & Apply Mask disabled', () => {
    const folder = makeLayer({
      id: 'f1',
      name: 'Group 1',
      type: 'folder',
      hasMask: true,
      maskEnabled: true,
      maskLinked: true,
    });
    const frameFolder = makeLayer({
      id: 'ff1',
      name: 'Frame 1',
      type: 'frame-folder',
      hasMask: false,
    });
    const onSelectLayer = vi.fn();
    const onSelectEditTarget = vi.fn();
    const onToggleCollapse = vi.fn();
    const onToggleMaskLinked = vi.fn();
    const onAddLayerMask = vi.fn();
    const onSelectLayerPixels = vi.fn();

    root = createRoot(dom.container as unknown as Element);
    act(() => {
      root!.render(
        <RightSidebar
          dockedMode="layers"
          hideColorPanel
          hasOpenDocument
          layers={[folder, frameFolder]}
          activeLayerId="f1"
          selectedLayerIds={['f1']}
          activeEditTarget="mask"
          onSelectLayer={onSelectLayer}
          onSelectEditTarget={onSelectEditTarget}
          onSelectLayerPixels={onSelectLayerPixels}
          historyList={[]}
          historyIndex={-1}
          onJumpToHistory={vi.fn()}
          canUndo={false}
          canRedo={false}
          onUndo={vi.fn()}
          onRedo={vi.fn()}
          onAddLayer={vi.fn()}
          onDeleteLayer={vi.fn()}
          onDuplicateLayer={vi.fn()}
          onToggleVisibility={vi.fn()}
          onToggleLock={vi.fn()}
          onToggleCollapse={onToggleCollapse}
          onToggleAlphaLock={vi.fn()}
          onToggleClipping={vi.fn()}
          onToggleMaskLinked={onToggleMaskLinked}
          onAddLayerMask={onAddLayerMask}
          onToggleLayerMask={vi.fn()}
          onRemoveLayerMask={vi.fn()}
          onSetOpacity={vi.fn()}
          onSetBlendMode={vi.fn()}
          onRenameLayer={vi.fn()}
          onMoveLayerToFolder={vi.fn()}
          onSetLayerColorLabel={vi.fn()}
          onSoloLayer={vi.fn()}
          onMergeDown={vi.fn()}
          onOpenAdjustmentModal={vi.fn()}
          onOpenLayerStylesModal={vi.fn()}
        />
      );
    });

    // Alpha Lock button must NOT appear for a folder
    const findByTitle = (node: MiniEl, needle: string): MiniEl | null => {
      const title = getReactProps<{ title?: string }>(node).title;
      if (title && title.includes(needle)) return node;
      for (const ch of node.children) {
        const hit = findByTitle(ch, needle);
        if (hit) return hit;
      }
      return null;
    };
    expect(findByTitle(dom.container, 'Alpha Lock')).toBeNull();
    const maskToolbarBtn = findByTitle(dom.container, 'Toggle Layer Mask');
    expect(maskToolbarBtn).not.toBeNull();
    expect(getReactProps<{ disabled?: boolean }>(maskToolbarBtn!).disabled).toBe(false);

    // Folder row renders chevron, clickable folder icon badge, link button, and mask thumbnail
    const chevron = findByAttr(dom.container, 'data-testid', 'layer-folder-toggle-f1');
    const folderThumb = findByAttr(dom.container, 'data-testid', 'layer-thumb-f1');
    const linkBtn = findByAttr(dom.container, 'data-testid', 'layer-mask-link-f1');
    const maskThumb = findByAttr(dom.container, 'data-testid', 'layer-mask-thumb-f1');
    expect(chevron).not.toBeNull();
    expect(folderThumb).not.toBeNull();
    expect(linkBtn).not.toBeNull();
    expect(maskThumb).not.toBeNull();

    // Chevron toggles collapse without changing active layer/target
    act(() => {
      getReactProps<{ onClick?: (e: unknown) => void }>(chevron!).onClick?.({
        stopPropagation: () => {},
      });
    });
    expect(onToggleCollapse).toHaveBeenCalledWith('f1');
    expect(onSelectEditTarget).not.toHaveBeenCalled();

    // Clicking folder icon badge switches target back to 'layer'
    act(() => {
      getReactProps<{ onClick?: (e: unknown) => void }>(folderThumb!).onClick?.({
        stopPropagation: () => {},
      });
    });
    expect(onSelectLayer).toHaveBeenCalledWith('f1');
    expect(onSelectEditTarget).toHaveBeenCalledWith('layer');

    // Clicking link button toggles mask link
    act(() => {
      getReactProps<{ onClick?: (e: unknown) => void }>(linkBtn!).onClick?.({
        stopPropagation: () => {},
      });
    });
    expect(onToggleMaskLinked).toHaveBeenCalledWith('f1');

    // Ctrl+Click on folder mask thumbnail selects mask pixels
    act(() => {
      getReactProps<{ onClick?: (e: unknown) => void }>(maskThumb!).onClick?.({
        stopPropagation: () => {},
        ctrlKey: true,
        shiftKey: false,
        altKey: false,
      });
    });
    expect(onSelectLayerPixels).toHaveBeenCalledWith('f1', 'replace', 'mask');

    // Right-click folder mask thumbnail -> Apply Mask must be disabled
    act(() => {
      getReactProps<{ onContextMenu?: (e: unknown) => void }>(maskThumb!).onContextMenu?.({
        preventDefault: () => {},
        stopPropagation: () => {},
        clientX: 40,
        clientY: 40,
      });
    });
    const findButtonByText = (node: MiniEl, text: string): MiniEl | null => {
      if (node.tagName === 'BUTTON' && node.textContent.trim() === text) return node;
      for (const ch of node.children) {
        const hit = findButtonByText(ch, text);
        if (hit) return hit;
      }
      return null;
    };
    const applyMaskBtn = findButtonByText(dom.doc.body, 'Apply Mask');
    expect(applyMaskBtn).not.toBeNull();
    expect(getReactProps<{ disabled?: boolean }>(applyMaskBtn!).disabled).toBe(true);
    expect(findButtonByText(dom.doc.body, 'Delete Mask')).not.toBeNull();

    // Right-click unmasked frame-folder row -> Add Layer Mask is present and enabled
    const frameFolderRow = findByAttr(dom.container, 'data-layer-id', 'ff1')!;
    act(() => {
      getReactProps<{ onContextMenu?: (e: unknown) => void }>(frameFolderRow).onContextMenu?.({
        preventDefault: () => {},
        stopPropagation: () => {},
        clientX: 40,
        clientY: 40,
      });
    });
    const addMaskBtn = findButtonByText(dom.doc.body, 'Add Layer Mask');
    expect(addMaskBtn).not.toBeNull();
    expect(getReactProps<{ disabled?: boolean }>(addMaskBtn!).disabled).toBe(false);
    act(() => {
      getReactProps<{ onClick?: (e: unknown) => void }>(addMaskBtn!).onClick?.({
        altKey: false,
      });
    });
    expect(onAddLayerMask).toHaveBeenCalledWith('ff1', { invert: false });
  });

  it('useAppMenuSections: enables Layer Mask submenu on folder/frame-folder (Apply disabled) and enables Edit->Fill on enabled folder mask', () => {
    const folder = makeLayer({
      id: 'f1',
      name: 'Group 1',
      type: 'folder',
      hasMask: true,
      maskEnabled: true,
      maskLinked: true,
    });
    const frameFolder = makeLayer({
      id: 'ff1',
      name: 'Frame 1',
      type: 'frame-folder',
      hasMask: true,
      maskEnabled: false,
      maskLinked: true,
    });
    let sections: ReturnType<typeof useAppMenuSections> = [];

    function Harness({ active }: { active: LayerItem }) {
      sections = useAppMenuSections({
        onOpenCollabModal: vi.fn(),
        hasOpenDocument: true,
        dimensions: { width: 512, height: 512, dpi: 72 },
        layers: [folder, frameFolder],
        activeLayer: active,
        activeLayerId: active.id,
        selectedLayerIds: [active.id],
        selection: null,
        canUndo: false,
        canRedo: false,
        flipX: false,
        flipY: false,
        perspectiveRuler: null,
        changeLayerRulers: vi.fn(),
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

    // 1. Enabled mask on folder, activeEditTarget = 'mask'
    act(() => {
      documentStoreActions.setActiveEditTarget('mask');
      root!.render(<Harness active={folder} />);
    });
    const layerMenu = sections.find((s) => s.id === 'layer')!;
    const maskSub = layerMenu.items.find((i) => i.id === 'layer-mask-submenu')!;
    expect(maskSub.disabled).toBe(false);
    expect(maskSub.submenu?.find((i) => i.id === 'layer-mask-apply')?.disabled).toBe(true);
    expect(maskSub.submenu?.find((i) => i.id === 'layer-mask-delete')?.disabled).toBe(false);

    const editMenu = sections.find((s) => s.id === 'edit')!;
    expect(editMenu.items.find((i) => i.id === 'edit-fill-sel')?.disabled).toBe(false);

    // 2. Disabled mask on frame-folder -> Layer Mask submenu enabled (Apply still disabled), Edit->Fill disabled
    act(() => {
      root!.render(<Harness active={frameFolder} />);
    });
    const layerMenu2 = sections.find((s) => s.id === 'layer')!;
    const maskSub2 = layerMenu2.items.find((i) => i.id === 'layer-mask-submenu')!;
    expect(maskSub2.disabled).toBe(false);
    expect(maskSub2.submenu?.find((i) => i.id === 'layer-mask-apply')?.disabled).toBe(true);
    expect(sections.find((s) => s.id === 'edit')!.items.find((i) => i.id === 'edit-fill-sel')?.disabled).toBe(true);

    // 3. Targeting folder itself ('layer') -> Edit->Fill disabled
    act(() => {
      documentStoreActions.setActiveEditTarget('layer');
      root!.render(<Harness active={folder} />);
    });
    expect(sections.find((s) => s.id === 'edit')!.items.find((i) => i.id === 'edit-fill-sel')?.disabled).toBe(true);
  });
});
