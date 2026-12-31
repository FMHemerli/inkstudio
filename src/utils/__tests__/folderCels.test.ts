import { describe, expect, it } from 'vitest';
import type { AnimationTimeline, LayerItem } from '../../types/editor';
import { createDefaultAnimationTimeline } from '../animationEngine';
import {
  copyLayerTrees,
  createCelFromLayers,
  duplicateFolderCel,
  expandOnionSkinFolders,
  getLayerToDrawOnCel,
  moveCelToTrack,
} from '../folderCels';

const layer = (id: string, parentId: string | null = null, patch: Partial<LayerItem> = {}) =>
  ({
    id,
    name: id,
    type: id.startsWith('folder') || id.startsWith('track') ? 'folder' : 'raster',
    visible: true,
    opacity: 1,
    blendMode: 'normal',
    locked: false,
    parentId,
    ...patch,
  }) as LayerItem;
const timeline = (patch: Partial<AnimationTimeline> = {}): AnimationTimeline => ({
  ...createDefaultAnimationTimeline(),
  totalFrames: 4,
  cels: {},
  ...patch,
});

describe('createCelFromLayers', () => {
  const layers = [layer('hair'), layer('face'), layer('body'), layer('paper')];

  it('puts several layers into one folder that is the cel', () => {
    const made = createCelFromLayers(layers, timeline(), ['body', 'hair'], 'body', 'Cel 1')!;
    const cel = made.timeline.cels[0];
    expect(made.layers.find((l) => l.id === cel)).toMatchObject({ type: 'folder', name: 'Cel 1' });
    expect(made.layers.filter((l) => l.parentId === cel).map((l) => l.id)).toEqual(['hair', 'body']);
    expect(made.layers.find((l) => l.id === 'face')!.parentId).toBeNull();
    expect(made.activeLayerId).toBe('body');
  });

  it('uses a single layer or folder as it is', () => {
    expect(createCelFromLayers(layers, timeline(), ['face'], 'face', 'Cel')).toMatchObject({
      layers,
      timeline: { cels: { 0: 'face' } },
    });
    const grouped = [layer('folder'), layer('ink', 'folder')];
    const made = createCelFromLayers(grouped, timeline(), ['folder', 'ink'], 'ink', 'Cel')!;
    expect(made.layers).toHaveLength(2);
    expect(made.timeline.cels[0]).toBe('folder');
  });

  it('replaces the cels that go into it', () => {
    const tl = timeline({ cels: { 0: 'hair', 1: 'hair', 2: 'face' } });
    const made = createCelFromLayers(layers, tl, ['hair', 'body'], 'hair', 'Cel')!;
    const cel = made.timeline.cels[0];
    expect(cel).not.toBe('hair');
    expect(Object.values(made.timeline.cels)).not.toContain('hair');
    expect(Object.values(made.timeline.cels)).toContain('face');
  });

  it('refuses locked layers, the paper and tracks', () => {
    const locked = [layer('a', null, { locked: true }), layer('b')];
    expect(createCelFromLayers(locked, timeline(), ['a', 'b'], 'a', 'Cel')).toBeNull();
    const tracks = [layer('track'), layer('a', 'track')];
    const tl = timeline({ trackId: 'track', cels: { 0: 'a' } });
    expect(createCelFromLayers(tracks, tl, ['track'], 'a', 'Cel')).toBeNull();
    expect(createCelFromLayers(layers, timeline(), [], 'a', 'Cel')).toBeNull();
  });

  it('moves the cel into the folder of the selected track', () => {
    const tracks = [layer('hair'), layer('body'), layer('track'), layer('a', 'track')];
    const tl = timeline({ trackId: 'track', cels: { 1: 'a' } });
    const made = createCelFromLayers(tracks, tl, ['hair', 'body'], 'hair', 'Cel')!;
    const cel = made.timeline.cels[0];
    expect(made.layers.map((l) => l.id)).toEqual(['track', cel, 'hair', 'body', 'a']);
    expect(made.layers[1].parentId).toBe('track');
  });
});

describe('getLayerToDrawOnCel', () => {
  const layers = [
    layer('folder-1'),
    layer('hair-1', 'folder-1', { name: 'hair' }),
    layer('body-1', 'folder-1', { name: 'body' }),
    layer('folder-2'),
    layer('hair-2', 'folder-2', { name: 'hair' }),
    layer('body-2', 'folder-2', { name: 'body' }),
    layer('drawing'),
  ];

  it('goes on with the layer of the same name', () => {
    expect(getLayerToDrawOnCel(layers, 'folder-2', 'body-1')).toBe('body-2');
    expect(getLayerToDrawOnCel(layers, 'folder-2', 'body-2')).toBe('body-2');
    expect(getLayerToDrawOnCel(layers, 'folder-2', 'drawing')).toBe('hair-2');
    expect(getLayerToDrawOnCel(layers, 'drawing', 'body-2')).toBe('drawing');
  });

  it('gives an onion skin for every layer of a folder, the lowest first', () => {
    const frames = [{ layerId: 'folder-1' }, { layerId: 'drawing' }] as Parameters<
      typeof expandOnionSkinFolders
    >[0];
    expect(expandOnionSkinFolders(frames, layers).map((f) => f.layerId)).toEqual([
      'body-1',
      'hair-1',
      'drawing',
    ]);
  });

  it('copies folders with everything in them', () => {
    const { copies, duplicates } = copyLayerTrees(layers, ['folder-1'], 'folder-2', (n) => n);
    expect(duplicates.map(([source]) => source)).toEqual(['folder-1', 'hair-1', 'body-1']);
    expect(copies.map((l) => l.parentId)).toEqual(['folder-2', copies[0].id, copies[0].id]);
    expect(new Set([...copies, ...layers].map((l) => l.id)).size).toBe(10);

    const made = duplicateFolderCel(layers, 'folder-2', (n) => `${n} copy`)!;
    expect(made.layers).toHaveLength(10);
    expect(made.layers.find((l) => l.id === made.celId)!.name).toBe('folder-2 copy');
  });
});

describe('moveCelToTrack', () => {
  const layers = [
    layer('track-2'),
    layer('c', 'track-2'),
    layer('track-1'),
    layer('shade', 'track-1', { clipped: true }),
    layer('a', 'track-1'),
    layer('b', 'track-1'),
  ];
  const tracks = timeline({
    trackId: 'track-1',
    cels: { 0: 'a', 1: 'b' },
    otherTracks: [{ id: 'track-2', cels: { 0: 'c', 1: 'c' } }],
  });

  it('moves the layer with what is clipped to it and selects the other row', () => {
    const made = moveCelToTrack(layers, tracks, 0, 'track-2', 3, 'a')!;
    expect(made.timeline).toMatchObject({
      trackId: 'track-2',
      currentFrame: 3,
      cels: { 0: 'c', 1: 'c', 3: 'a' },
      otherTracks: [{ id: 'track-1', cels: { 1: 'b' } }],
    });
    expect(made.layers.map((l) => l.id)).toEqual(['track-2', 'shade', 'a', 'c', 'track-1', 'b']);
    expect(made.layers.find((l) => l.id === 'shade')!.parentId).toBe('track-2');
    expect(made.activeLayerId).toBe('a');
    expect(made.duplicates).toBeUndefined();
  });

  it('pushes the cels in the way and never splits one', () => {
    const at = (frame: number) => moveCelToTrack(layers, tracks, 0, 'track-2', frame, 'a')!.timeline.cels;
    expect(at(0)).toEqual({ 0: 'a', 1: 'c', 2: 'c' });
    expect(at(1)).toEqual({ 0: 'c', 1: 'c', 2: 'a' });
  });

  it('copies a drawing that is still used in its old row', () => {
    const held = { ...tracks, cels: { 0: 'a', 1: 'b', 2: 'a' } };
    const made = moveCelToTrack(layers, held, 0, 'track-2', 3, 'a')!;
    const copy = made.duplicates!.find(([source]) => source === 'a')![1];
    expect(made.timeline.cels[3]).toBe(copy);
    expect(made.timeline.otherTracks![0].cels).toEqual({ 1: 'b', 2: 'a' });
    expect(made.layers.find((l) => l.id === copy)!.parentId).toBe('track-2');
    expect(made.layers.find((l) => l.id === 'a')!.parentId).toBe('track-1');
  });

  it('leaves locked layers and rows alone', () => {
    for (const locked of ['a', 'track-2']) {
      const some = layers.map((l) => (l.id === locked ? { ...l, locked: true } : l));
      expect(moveCelToTrack(some, tracks, 0, 'track-2', 3, 'a')).toBeNull();
    }
  });
});
