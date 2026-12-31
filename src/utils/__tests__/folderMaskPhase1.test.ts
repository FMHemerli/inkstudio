import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { LayerItem } from '../../types/editor';
import { resolveLiquifyTargetLayers } from '../../hooks/layerManager/layerTreeOps';
import { useLayerCrud } from '../../hooks/layerManager/useLayerCrud';
import { matchesLayerFilter } from '../layerOrganization';

const syncNativeLayersMock = vi.fn().mockResolvedValue(null);

vi.mock('../nativeEngineBridge', () => ({
  addNativeLayer: vi.fn().mockResolvedValue(null),
  deleteNativeLayer: vi.fn().mockResolvedValue(null),
  duplicateNativeLayer: vi.fn().mockResolvedValue(null),
  reorderNativeLayers: vi.fn().mockResolvedValue(null),
  syncNativeLayers: (...args: unknown[]) => syncNativeLayersMock(...args),
  updateNativeLayer: vi.fn().mockResolvedValue(null),
}));

const makeLayer = (
  overrides: Partial<LayerItem> & { id: string; type: LayerItem['type'] }
): LayerItem => ({
  name: overrides.id,
  visible: true,
  opacity: 1,
  blendMode: 'normal',
  locked: false,
  parentId: null,
  ...overrides,
});

describe('Folder Mask Phase 1 foundations', () => {
  it('resolveLiquifyTargetLayers includes folder ID with linked mask in current and selected modes', () => {
    const layers: LayerItem[] = [
      makeLayer({
        id: 'folder-linked',
        type: 'folder',
        hasMask: true,
        maskEnabled: true,
        maskLinked: true,
      }),
      makeLayer({ id: 'child-1', type: 'raster', parentId: 'folder-linked' }),
      makeLayer({
        id: 'folder-unlinked',
        type: 'folder',
        hasMask: true,
        maskEnabled: true,
        maskLinked: false,
      }),
      makeLayer({ id: 'child-2', type: 'raster', parentId: 'folder-unlinked' }),
    ];
    const isVisible = () => true;

    const currentLinked = resolveLiquifyTargetLayers(
      'current',
      layers,
      'folder-linked',
      ['folder-linked'],
      isVisible
    );
    expect(currentLinked).toEqual({
      ok: true,
      multiLayer: true,
      layerIds: ['folder-linked', 'child-1'],
    });

    const selectedUnlinked = resolveLiquifyTargetLayers(
      'selected',
      layers,
      'folder-unlinked',
      ['folder-unlinked'],
      isVisible
    );
    expect(selectedUnlinked).toEqual({
      ok: true,
      multiLayer: false,
      layerIds: ['child-2'],
    });
  });

  it('duplicateLayer includes masked folder in native duplicates pairs', () => {
    syncNativeLayersMock.mockClear();
    const initialLayers: LayerItem[] = [
      makeLayer({
        id: 'folder-1',
        type: 'folder',
        name: 'Group 1',
        hasMask: true,
        maskEnabled: true,
        maskLinked: true,
      }),
      makeLayer({ id: 'child-1', type: 'raster', name: 'Child', parentId: 'folder-1' }),
      makeLayer({ id: 'layer-bg', type: 'raster', name: 'Background' }),
    ];
    let layersState = initialLayers;
    const layersRef = { current: initialLayers };
    const activeLayerIdRef = { current: 'folder-1' };
    const selectedLayerIdsRef = { current: ['folder-1'] };
    const activeSessionIdRef = { current: 'doc-1' };

    let duplicateLayerFn: ((id: string) => void) | null = null;
    function Harness() {
      const crud = useLayerCrud({
        activeSessionIdRef,
        thumbDebounceTimersRef: { current: new Map() },
        layers: layersState,
        setLayers: (next: LayerItem[] | ((prev: LayerItem[]) => LayerItem[])) => {
          layersState = typeof next === 'function' ? next(layersState) : next;
          layersRef.current = layersState;
        },
        layersRef,
        setActiveLayerId: (id: string | ((prev: string) => string)) => {
          activeLayerIdRef.current =
            typeof id === 'function' ? id(activeLayerIdRef.current) : id;
        },
        activeLayerIdRef,
        setSelectedLayerIds: (ids: string[] | ((prev: string[]) => string[])) => {
          selectedLayerIdsRef.current =
            typeof ids === 'function' ? ids(selectedLayerIdsRef.current) : ids;
        },
        selectedLayerIdsRef,
        recordLayerHistory: vi.fn(),
        dimensions: { width: 256, height: 256, dpi: 72 },
        activeLayerId: 'folder-1',
        selectedLayerIds: ['folder-1'],
        updateLayerThumbnail: vi.fn(),
      } as never);
      duplicateLayerFn = crud.duplicateLayer;
      return null;
    }

    renderToStaticMarkup(React.createElement(Harness));
    const runDuplicate = duplicateLayerFn as ((id: string) => void) | null;
    runDuplicate?.('folder-1');

    expect(syncNativeLayersMock).toHaveBeenCalledTimes(1);
    const [, , , options] = syncNativeLayersMock.mock.calls[0] as [
      string,
      LayerItem[],
      string,
      { duplicates?: Array<[string, string]> },
    ];
    expect(options.duplicates).toBeDefined();
    expect(options.duplicates?.some(([src]) => src === 'folder-1')).toBe(true);
    expect(options.duplicates?.some(([src]) => src === 'child-1')).toBe(true);
  });

  it('matchesLayerFilter treats folders with hasMask=true as masked', () => {
    const folder = makeLayer({ id: 'folder-1', type: 'folder', hasMask: true });
    expect(
      matchesLayerFilter(folder, { query: '', colorLabel: 'all', kind: 'masked' })
    ).toBe(true);
  });
});
