import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayerItem } from '../../types/editor';
import { toolStoreActions, uiStoreActions, useUiStore } from '../../stores';
import { shortcutManager } from '../shortcutManager';

const mockBridge = vi.hoisted(() => ({
  nativeLayerHistogram: vi.fn(async () => ({
    rgb: new Array(256).fill(10),
    luminance: new Array(256).fill(10),
    r: new Array(256).fill(10),
    g: new Array(256).fill(10),
    b: new Array(256).fill(10),
    totalOpaquePixels: 256,
  })),
}));

const mockDocStore = vi.hoisted(() => ({
  getActiveDocumentId: vi.fn(() => 'doc-mask-hist'),
}));

vi.mock('../nativeEngineBridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../nativeEngineBridge')>();
  return {
    ...actual,
    nativeLayerHistogram: mockBridge.nativeLayerHistogram,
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

import { AdjustmentModal } from '../../components/AdjustmentModal';
import { GlobalShortcutListener } from '../../components/GlobalShortcutListener';

class TestTextNode {
  public nodeType = 3;
  public nodeName = '#text';
  public parentNode: TestElement | null = null;
  constructor(
    public nodeValue: string,
    public ownerDocument: TestDocument
  ) {}
}

class TestElement extends EventTarget {
  public nodeType = 1;
  public nodeName: string;
  public tagName: string;
  public namespaceURI = 'http://www.w3.org/1999/xhtml';
  public parentNode: TestElement | null = null;
  public childNodes: Array<TestElement | TestTextNode> = [];
  public style: Record<string, string> = {};
  public attributes = new Map<string, string>();
  public className = '';
  public disabled = false;
  public checked = false;
  public value = '';

  constructor(
    tagName: string,
    public ownerDocument: TestDocument
  ) {
    super();
    this.tagName = tagName.toUpperCase();
    this.nodeName = this.tagName;
  }

  get children(): TestElement[] {
    return this.childNodes.filter((n): n is TestElement => n instanceof TestElement);
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get lastChild() {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  get nextSibling(): TestElement | TestTextNode | null {
    if (!this.parentNode) return null;
    const idx = this.parentNode.childNodes.indexOf(this);
    return idx >= 0 ? (this.parentNode.childNodes[idx + 1] ?? null) : null;
  }
  get textContent(): string {
    return this.childNodes
      .map((n) => (n instanceof TestTextNode ? n.nodeValue : n.textContent))
      .join('');
  }
  set textContent(value: string) {
    this.childNodes = value ? [new TestTextNode(value, this.ownerDocument)] : [];
  }

  appendChild<T extends TestElement | TestTextNode>(child: T): T {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  removeChild<T extends TestElement | TestTextNode>(child: T): T {
    const idx = this.childNodes.indexOf(child);
    if (idx >= 0) this.childNodes.splice(idx, 1);
    child.parentNode = null;
    return child;
  }
  insertBefore<T extends TestElement | TestTextNode>(
    node: T,
    ref: TestElement | TestTextNode | null
  ): T {
    if (!ref) return this.appendChild(node);
    if (node.parentNode) node.parentNode.removeChild(node);
    const idx = this.childNodes.indexOf(ref);
    node.parentNode = this;
    if (idx >= 0) this.childNodes.splice(idx, 0, node);
    else this.childNodes.push(node);
    return node;
  }
  setAttribute(name: string, value: string) {
    const v = String(value);
    this.attributes.set(name, v);
    if (name === 'class') this.className = v;
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
    if (name === 'class') this.className = '';
  }
  closest() {
    return null;
  }
  getBoundingClientRect() {
    return {
      left: 0,
      top: 0,
      right: 100,
      bottom: 30,
      width: 100,
      height: 30,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    };
  }
  dispatchEvent(ev: Event): boolean {
    const res = super.dispatchEvent(ev);
    if (ev.bubbles && this.parentNode) {
      Object.defineProperty(ev, 'target', { value: ev.target ?? this, configurable: true });
      this.parentNode.dispatchEvent(ev);
    }
    return res;
  }
}

class TestDocument extends EventTarget {
  public nodeType = 9;
  public documentElement: TestElement;
  public head: TestElement;
  public body: TestElement;
  public defaultView: unknown = null;

  constructor() {
    super();
    this.documentElement = new TestElement('html', this);
    this.head = new TestElement('head', this);
    this.body = new TestElement('body', this);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
  }
  createElement(tag: string) {
    return new TestElement(tag, this);
  }
  createElementNS(_ns: string, tag: string) {
    return new TestElement(tag, this);
  }
  createTextNode(text: string) {
    return new TestTextNode(text, this);
  }
}

function installMiniDom() {
  const doc = new TestDocument();
  const win = new EventTarget() as EventTarget & Record<string, unknown>;
  win.document = doc;
  win.navigator = { userAgent: 'Mozilla/5.0 (Windows NT 10.0)', platform: 'Win32' };
  win.innerWidth = 1280;
  win.innerHeight = 800;
  win.setTimeout = globalThis.setTimeout.bind(globalThis);
  win.clearTimeout = globalThis.clearTimeout.bind(globalThis);
  win.requestAnimationFrame = (cb: FrameRequestCallback) =>
    globalThis.setTimeout(() => cb(Date.now()), 0);
  win.cancelAnimationFrame = (id: number) => globalThis.clearTimeout(id);
  win.HTMLElement = TestElement;
  win.Element = TestElement;
  win.Node = TestElement;
  win.HTMLIFrameElement = class HTMLIFrameElement {};
  win.CustomEvent =
    globalThis.CustomEvent ??
    class CustomEvent<T = unknown> extends Event {
      detail: T;
      constructor(type: string, params?: CustomEventInit<T>) {
        super(type, params);
        this.detail = params?.detail as T;
      }
    };
  doc.defaultView = win;

  const container = doc.createElement('div');
  doc.body.appendChild(container);

  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevDocument = (globalThis as Record<string, unknown>).document;
  const prevHTMLElement = (globalThis as Record<string, unknown>).HTMLElement;
  const prevElement = (globalThis as Record<string, unknown>).Element;
  const prevHTMLIFrameElement = (globalThis as Record<string, unknown>).HTMLIFrameElement;
  const prevActEnv = (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT;

  (globalThis as Record<string, unknown>).window = win;
  (globalThis as Record<string, unknown>).document = doc;
  (globalThis as Record<string, unknown>).HTMLElement = TestElement;
  (globalThis as Record<string, unknown>).Element = TestElement;
  (globalThis as Record<string, unknown>).HTMLIFrameElement = win.HTMLIFrameElement;
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

  return {
    doc,
    win,
    container,
    dispatchKeyDown(init: {
      key: string;
      code: string;
      ctrlKey?: boolean;
      shiftKey?: boolean;
      altKey?: boolean;
      metaKey?: boolean;
    }) {
      const ev = new Event('keydown', { bubbles: true, cancelable: true }) as Event &
        Record<string, unknown>;
      ev.key = init.key;
      ev.code = init.code;
      ev.ctrlKey = Boolean(init.ctrlKey);
      ev.shiftKey = Boolean(init.shiftKey);
      ev.altKey = Boolean(init.altKey);
      ev.metaKey = Boolean(init.metaKey);
      ev.repeat = false;
      ev.isComposing = false;
      Object.defineProperty(ev, 'target', { value: doc.body });
      win.dispatchEvent(ev);
      return ev;
    },
    cleanup() {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
      (globalThis as Record<string, unknown>).HTMLElement = prevHTMLElement;
      (globalThis as Record<string, unknown>).Element = prevElement;
      (globalThis as Record<string, unknown>).HTMLIFrameElement = prevHTMLIFrameElement;
      (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = prevActEnv;
    },
  };
}

describe('AdjustmentModal mask histogram and GlobalShortcutListener mask shortcuts', () => {
  let dom: ReturnType<typeof installMiniDom>;
  let root: Root | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    dom = installMiniDom();
    shortcutManager.setOverrides({});
    toolStoreActions.selectTool('brush');
    uiStoreActions.updateAppSettings({ ...useUiStore.getState().appSettings, shortcuts: {} });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    dom.cleanup();
  });

  it('requests mask histogram with targetLayerId/docId/targetMask in curves filter mode and skips non-curves tabs', async () => {
    act(() => {
      root = createRoot(dom.container as unknown as Element);
      root.render(
        <AdjustmentModal
          isOpen
          mode="filter"
          initialType="curves"
          targetLayerId="folder-1"
          targetMask={true}
          onClose={vi.fn()}
          onApply={vi.fn()}
        />
      );
    });
    expect(mockBridge.nativeLayerHistogram).toHaveBeenCalledWith('folder-1', 'doc-mask-hist', true);

    mockBridge.nativeLayerHistogram.mockClear();
    act(() => {
      root!.render(
        <AdjustmentModal
          isOpen
          mode="filter"
          initialType="curves"
          targetLayerId="raster-1"
          targetMask={false}
          onClose={vi.fn()}
          onApply={vi.fn()}
        />
      );
    });
    expect(mockBridge.nativeLayerHistogram).toHaveBeenCalledWith('raster-1', 'doc-mask-hist', false);

    mockBridge.nativeLayerHistogram.mockClear();
    act(() => {
      root!.render(
        <AdjustmentModal
          key="gradient-map"
          isOpen
          mode="filter"
          initialType="gradient-map"
          targetLayerId="folder-1"
          targetMask={true}
          onClose={vi.fn()}
          onApply={vi.fn()}
        />
      );
    });
    expect(mockBridge.nativeLayerHistogram).not.toHaveBeenCalled();
  });

  it('dispatches edit.invertColors (Ctrl+I) and edit.hueSaturation (Ctrl+U) on a masked Folder', () => {
    const onReverse = vi.fn();
    const onOpenTonal = vi.fn();
    const isFalseRef = { current: false };
    const folder: LayerItem = {
      id: 'grp-1',
      name: 'Masked Group',
      type: 'folder',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      parentId: null,
      hasMask: true,
      maskEnabled: true,
    } as LayerItem;

    act(() => {
      root = createRoot(dom.container as unknown as Element);
      root.render(
        <GlobalShortcutListener
          hasOpenDocument={true}
          dimensions={{ width: 512, height: 512, dpi: 72 }}
          layers={[folder]}
          activeLayer={folder}
          activeLayerId={folder.id}
          selection={null}
          transformSession={null}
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
          handleApplyReverseGradient={onReverse}
          handleOpenTonalModal={onOpenTonal}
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
    });

    act(() => {
      dom.dispatchKeyDown({ key: 'i', code: 'KeyI', ctrlKey: true });
      dom.dispatchKeyDown({ key: 'u', code: 'KeyU', ctrlKey: true });
    });

    expect(onReverse).toHaveBeenCalledTimes(1);
    expect(onOpenTonal).toHaveBeenCalledWith('hue-saturation');
  });
});
