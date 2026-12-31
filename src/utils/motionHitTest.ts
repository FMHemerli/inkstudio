import { isFolderLikeLayer, type AnimationTimeline, type LayerItem } from '../types/editor';
import { buildCelVisibilityOverrides } from './animationEngine';
import { getMotionPose, undoMotionPose } from './layerMotion';
import { getDrawingVisibility } from './layerSymbols';
import { isBackgroundLayerId, isLayerMaskDisabled, layerHasMask } from '../hooks/layerManager/layerTreeOps';
import { buildLayerTree, groupTreeNodesForCompositing, type LayerTreeNode } from './layerTree';
import { getPaintedNativeLayers, type NativeLayerPoint } from './nativeEngineBridge';

type Point = { x: number; y: number };

interface PaintedLayer {
  id: string;
  /** Everything whose movement moves it, from the outside in */
  carriers: string[];
  /** Layers that it is clipped to: it can be seen only where one of each list is painted */
  clips: string[][];
}

/** Visible layers that can be painted on, from top to bottom. */
function getPaintedLayers(
  layers: LayerItem[],
  isVisible: (layer: LayerItem) => boolean
): PaintedLayer[] {
  const visit = (nodes: LayerTreeNode[], outer: string[], clips: string[][]): PaintedLayer[] =>
    groupTreeNodesForCompositing(nodes.slice().reverse())
      .reverse()
      .flatMap(({ baseNode, clippedNodes }) => {
        const getInside = (node: LayerTreeNode, path: string[], inside: string[][]) => {
          if (!isVisible(node.layer)) return [];
          const carriers = [...path, node.layer.id];
          return isFolderLikeLayer(node.layer)
            ? visit(node.children, carriers, inside)
            : [{ id: node.layer.id, carriers, clips: inside }];
        };
        const base = getInside(baseNode, outer, clips);
        const below = [...clips, base.map((layer) => layer.id)];
        const clipped = clippedNodes
          .slice()
          .reverse()
          .flatMap((node) => getInside(node, [...outer, baseNode.layer.id], below));
        return [...clipped, ...base];
      });
  return visit(buildLayerTree(layers), [], []);
}

/**
 * Everything painted at a point of the canvas, as the current frame shows it, from top to bottom.
 * `radius` is how far the paint may be away, in canvas pixels.
 */
async function findPaintedAt(
  timeline: AnimationTimeline | null | undefined,
  layers: LayerItem[],
  docId: string | null | undefined,
  point: Point,
  radius: number,
  isVisible: (layer: LayerItem) => boolean = (layer) => layer.visible
): Promise<PaintedLayer[]> {
  const frame = timeline?.currentFrame ?? 0;
  const visibility: Record<string, boolean> = timeline
    ? {
        ...buildCelVisibilityOverrides(timeline, frame),
        ...getDrawingVisibility(timeline, layers, frame),
      }
    : {};
  const painted = getPaintedLayers(
    layers,
    (layer) => isVisible(layer) && visibility[layer.id] !== false
  );
  const motions = new Map((timeline?.motions ?? []).map((motion) => [motion.layerId, motion]));
  const getPlace = (id: string, carriers: string[]): NativeLayerPoint => {
    let place = point;
    let scale = 1;
    for (const carrier of carriers) {
      const motion = motions.get(carrier);
      if (!motion) continue;
      const pose = getMotionPose(motion, frame);
      place = undoMotionPose(motion, pose, place);
      scale *= pose.scale;
    }
    return { layerId: id, ...place, radius: radius / scale };
  };
  // A folder with a mask is asked for too: it counts as painted where its mask shows something
  const masked = new Set(
    layers
      .filter((l) => isFolderLikeLayer(l) && layerHasMask(l) && !isLayerMaskDisabled(l))
      .map((l) => l.id)
  );
  const places = new Map<string, NativeLayerPoint>();
  for (const { id, carriers } of painted) {
    carriers.forEach((carrier, i) => {
      if (masked.has(carrier)) places.set(carrier, getPlace(carrier, carriers.slice(0, i + 1)));
    });
    places.set(id, getPlace(id, carriers));
  }
  const hits = new Set(await getPaintedNativeLayers([...places.values()], docId));
  return painted.filter(
    ({ id, carriers, clips }) =>
      hits.has(id) &&
      carriers.every((carrier) => !masked.has(carrier) || hits.has(carrier)) &&
      clips.every((clip) => clip.some((base) => hits.has(base)))
  );
}

/** The motion of the topmost moving drawing at a point of the canvas. */
export async function findMotionAt(
  timeline: AnimationTimeline,
  layers: LayerItem[],
  docId: string | null | undefined,
  point: Point,
  radius: number
): Promise<string | null> {
  const moving = new Set((timeline.motions ?? []).map((motion) => motion.layerId));
  for (const { carriers } of await findPaintedAt(timeline, layers, docId, point, radius)) {
    const motion = carriers.filter((carrier) => moving.has(carrier)).pop();
    if (motion) return motion;
  }
  return null;
}

/** The topmost layer with something painted at a point of the canvas. The background never counts. */
export async function findLayerAt(
  timeline: AnimationTimeline | null | undefined,
  layers: LayerItem[],
  docId: string | null | undefined,
  point: Point,
  radius: number,
  isVisible: (layer: LayerItem) => boolean
): Promise<string | null> {
  const drawn = layers.filter((layer) => !isBackgroundLayerId(layer.id));
  const [top] = await findPaintedAt(timeline, drawn, docId, point, radius, isVisible);
  return top?.id ?? null;
}
