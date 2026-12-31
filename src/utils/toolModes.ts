import {
  isSelectionTool,
  type FillSettings,
  type FrameSettings,
  type LineToolSettings,
  type LiquifySettings,
  type PenToolSettings,
  type RetouchSettings,
  type SelectionToolType,
  type ToolType,
} from '../types/editor';
import type { EyedropperOptionsState } from '../hooks/useEyedropperOptions';
import type { ShapeSettings } from './shapeEngine';
import type { GradientSettings } from './toolConfigs';
import {
  FILL_METHOD_LABELS,
  LINE_TOOL_MODE_OPTIONS,
  LIQUIFY_MODE_OPTIONS,
  RETOUCH_MODE_OPTIONS,
  SHAPE_KIND_OPTIONS,
} from './toolParams';

/** The tool and the setting that a tool mode command switches to. */
export type ToolModeTarget =
  | { tool: 'shape'; settings: Pick<ShapeSettings, 'shape'> }
  | { tool: 'fill'; settings: Pick<FillSettings, 'method'> }
  | { tool: 'gradient'; settings: Pick<GradientSettings, 'type'> }
  | { tool: 'retouch'; settings: Pick<RetouchSettings, 'mode'> }
  | { tool: 'liquify'; settings: Pick<LiquifySettings, 'mode'> }
  | { tool: 'edit-lines'; settings: Pick<LineToolSettings, 'mode'> }
  | { tool: 'pen'; settings: Pick<PenToolSettings, 'mode'> }
  | { tool: 'frame'; settings: Required<Pick<FrameSettings, 'mode'>> }
  | { tool: 'pipette'; settings: Pick<EyedropperOptionsState, 'sampleAllLayers'> };

/** What a sub tool of the palette activates: a mode, or one of the selection tools. */
export type ToolSubToolTarget = ToolModeTarget | { tool: SelectionToolType };

export interface ToolModeCommand {
  id: string;
  label: string;
  /** Extra words that find the command in Search Commands */
  keywords: readonly string[];
  target: ToolModeTarget;
}

export const TOOL_MODE_DESCRIPTIONS: Record<ToolModeTarget['tool'], string> = {
  shape: 'Switch to the shape tool with this shape',
  fill: 'Switch to the fill tool in this mode',
  gradient: 'Switch to the gradient tool with this type',
  retouch: 'Switch to the retouch tool in this mode',
  liquify: 'Switch to the liquify tool in this mode',
  'edit-lines': 'Switch to the Edit Lines tool in this mode',
  pen: 'Switch to the Bézier pen in this mode',
  frame: 'Switch to the frame tool in this mode',
  pipette: 'Switch to the eyedropper with this source',
};

const shape = (
  value: ShapeSettings['shape'],
  label: string,
  ...keywords: string[]
): ToolModeCommand => ({
  id: `tool.shape.${value}`,
  label,
  keywords: ['shape', 'figure', ...keywords],
  target: { tool: 'shape', settings: { shape: value } },
});

const fill = (
  value: FillSettings['method'],
  label: string,
  ...keywords: string[]
): ToolModeCommand => ({
  id: `tool.fill.${value}`,
  label,
  keywords: ['fill', ...keywords],
  target: { tool: 'fill', settings: { method: value } },
});

const gradient = (
  value: GradientSettings['type'],
  label: string,
  ...keywords: string[]
): ToolModeCommand => ({
  id: `tool.gradient.${value}`,
  label,
  keywords: ['gradient', 'fade', ...keywords],
  target: { tool: 'gradient', settings: { type: value } },
});

const retouch = (
  value: RetouchSettings['mode'],
  label: string,
  ...keywords: string[]
): ToolModeCommand => ({
  id: `tool.retouch.${value}`,
  label,
  keywords: ['retouch', ...keywords],
  target: { tool: 'retouch', settings: { mode: value } },
});

const liquify = (
  value: LiquifySettings['mode'],
  label: string,
  ...keywords: string[]
): ToolModeCommand => ({
  id: `tool.liquify.${value}`,
  label,
  keywords: ['liquify', 'warp', ...keywords],
  target: { tool: 'liquify', settings: { mode: value } },
});

const lines = (value: LineToolSettings['mode'], label: string, ...keywords: string[]): ToolModeCommand => ({
  id: `tool.editLines.${value}`,
  label,
  keywords: ['line', 'vector', 'stroke', ...keywords],
  target: { tool: 'edit-lines', settings: { mode: value } },
});

const pen = (
  value: PenToolSettings['mode'],
  label: string,
  ...keywords: string[]
): ToolModeCommand => ({
  id: `tool.pen.${value}`,
  label,
  keywords: ['bezier', 'vector', 'path', ...keywords],
  target: { tool: 'pen', settings: { mode: value } },
});

const frame = (
  value: NonNullable<FrameSettings['mode']>,
  label: string,
  ...keywords: string[]
): ToolModeCommand => ({
  id: `tool.frame.${value}`,
  label,
  keywords: ['frame', 'panel', 'comic', ...keywords],
  target: { tool: 'frame', settings: { mode: value } },
});

const pipette = (
  value: 'all' | 'current',
  label: string,
  ...keywords: string[]
): ToolModeCommand => ({
  id: `tool.pipette.${value}`,
  label,
  keywords: ['eyedropper', 'color picker', ...keywords],
  target: { tool: 'pipette', settings: { sampleAllLayers: value === 'all' } },
});

/** Every shape and mode of a tool that can be picked directly. Lasso Erase is `tool.lassoErase`. */
export const TOOL_MODE_COMMANDS: readonly ToolModeCommand[] = [
  shape('line', 'Line Shape', 'straight'),
  shape('rectangle', 'Rectangle / Square Shape', 'box'),
  shape('rounded-rect', 'Rounded Rectangle Shape', 'box', 'corners'),
  shape('ellipse', 'Ellipse / Circle Shape', 'oval', 'round'),
  shape('triangle', 'Triangle Shape'),
  shape('polygon', 'Polygon Shape', 'hexagon', 'pentagon'),
  shape('star', 'Star Shape'),
  shape('arrow', 'Arrow Shape', 'pointer'),
  fill('refer-all', 'Bucket: All Visible Layers', 'paint bucket', 'flood'),
  fill('refer-active', 'Bucket: Active Layer', 'paint bucket', 'flood'),
  fill('refer-reference', 'Bucket: Reference Layer', 'paint bucket', 'flood'),
  fill('enclose-and-fill', 'Enclose and Fill', 'smart', 'intelligent', 'lasso', 'line art'),
  fill('paint-unfilled', 'Paint Unfilled Area', 'smart', 'intelligent', 'gaps', 'corners'),
  fill('lasso', 'Lasso Fill', 'freehand'),
  gradient('linear', 'Linear Gradient'),
  gradient('radial', 'Radial Gradient', 'circle'),
  gradient('conical', 'Conical Gradient', 'angle'),
  gradient('diamond', 'Diamond Gradient'),
  gradient('mesh', 'Mesh Gradient Tool', 'mesh', 'warp', 'nodes', 'color blend'),
  retouch('smudge', 'Smudge Tool', 'blend', 'finger', 'smear'),
  retouch('blur', 'Blur Tool', 'soften', 'smooth'),
  retouch('dodge', 'Dodge Tool', 'lighten', 'brighten', 'highlight'),
  retouch('burn', 'Burn Tool', 'darken', 'shadow'),
  retouch('sponge', 'Sponge Tool', 'saturate', 'desaturate'),
  retouch('clone-stamp', 'Clone Stamp Tool', 'stamp', 'duplicate', 'copy'),
  retouch('heal', 'Healing Brush Tool', 'repair', 'spot', 'blemish'),
  liquify('push', 'Liquify: Push', 'forward'),
  liquify('expand', 'Liquify: Expand', 'bloat'),
  liquify('pinch', 'Liquify: Pinch', 'pucker', 'shrink'),
  liquify('push-left', 'Liquify: Push Left'),
  liquify('push-right', 'Liquify: Push Right'),
  liquify('twirl-cw', 'Liquify: Twirl Clockwise', 'rotate'),
  liquify('twirl-ccw', 'Liquify: Twirl Counterclockwise', 'rotate'),
  liquify('reconstruct', 'Liquify: Reconstruct', 'restore', 'undo'),
  lines('points', 'Edit Lines: Points', 'nodes', 'control', 'anchor'),
  lines('bend', 'Edit Lines: Bend', 'pinch', 'shape'),
  lines('thickness', 'Edit Lines: Thickness', 'width'),
  lines('opacity', 'Edit Lines: Opacity', 'transparent'),
  lines('smooth', 'Edit Lines: Smooth', 'straighten'),
  pen('draw', 'Bézier Pen: Draw', 'curve'),
  pen('edit', 'Bézier Pen: Edit Nodes', 'anchor', 'points'),
  frame('create', 'Frame: Create', 'border'),
  frame('divide', 'Frame: Divide', 'split', 'cut'),
  frame('edit', 'Frame: Edit', 'border'),
  pipette('all', 'Eyedropper: All Layers', 'visible'),
  pipette('current', 'Eyedropper: Current Layer', 'active'),
];

export interface ToolSubTool {
  id: string;
  label: string;
  target: ToolSubToolTarget;
}

export interface ToolSubToolGroup {
  /** Only a tool with several groups names them; each one is then a tab */
  id?: string;
  label?: string;
  items: readonly ToolSubTool[];
}

/** The mode commands of a tool in palette order, under the short labels of its settings. */
const subTools = (
  tool: ToolType,
  labels: ReadonlyArray<readonly [mode: string, label: string]>
): ToolSubTool[] =>
  labels.map(([mode, label]) => ({
    ...TOOL_MODE_COMMANDS.find((c) => c.target.tool === tool && c.id.endsWith(`.${mode}`))!,
    label,
  }));

const optionLabels = (options: ReadonlyArray<{ value: string; label: string }>) =>
  options.map(({ value, label }) => [value, label] as const);

const fillSubTools = (...methods: FillSettings['method'][]) =>
  subTools('fill', methods.map((method) => [method, FILL_METHOD_LABELS[method]] as const));

// These reuse the ids of the tool commands, so they stay out of TOOL_MODE_COMMANDS
const SELECTION_SUB_TOOLS: ToolSubToolGroup[] = [
  {
    items: [
      { id: 'tool.selectRect', label: 'Rect', target: { tool: 'select-rect' } },
      { id: 'tool.selectLasso', label: 'Lasso', target: { tool: 'select-lasso' } },
      { id: 'tool.selectWand', label: 'Wand', target: { tool: 'select-wand' } },
      { id: 'tool.selectPen', label: 'Pen', target: { tool: 'select-pen' } },
      { id: 'tool.selectEraser', label: 'Erase', target: { tool: 'select-eraser' } },
    ],
  },
];

const TOOL_SUB_TOOLS: Partial<Record<ToolType, ToolSubToolGroup[]>> = {
  liquify: [{ items: subTools('liquify', optionLabels(LIQUIFY_MODE_OPTIONS)) }],
  retouch: [
    {
      items: subTools('retouch', [
        ...optionLabels(RETOUCH_MODE_OPTIONS),
        ['sponge', 'Sponge'],
        ['heal', 'Heal'],
      ]),
    },
  ],
  fill: [
    {
      id: 'bucket-fill',
      label: 'Bucket Fill',
      items: fillSubTools('refer-all', 'refer-active', 'refer-reference'),
    },
    {
      id: 'smart-line-fill',
      label: 'Smart Line Fill',
      items: [
        ...fillSubTools('enclose-and-fill', 'paint-unfilled', 'lasso'),
        { ...fill('lasso-erase', FILL_METHOD_LABELS['lasso-erase']), id: 'tool.lassoErase' },
      ],
    },
  ],
  gradient: [
    {
      items: subTools('gradient', [
        ['linear', 'Linear'],
        ['radial', 'Radial'],
        ['conical', 'Conical'],
        ['diamond', 'Diamond'],
        ['mesh', 'Mesh'],
      ]),
    },
  ],
  shape: [{ items: subTools('shape', optionLabels(SHAPE_KIND_OPTIONS)) }],
  pen: [{ items: subTools('pen', [['draw', 'Draw'], ['edit', 'Edit Nodes']]) }],
  'edit-lines': [{ items: subTools('edit-lines', optionLabels(LINE_TOOL_MODE_OPTIONS)) }],
  frame: [{ items: subTools('frame', [['create', 'Create'], ['divide', 'Divide'], ['edit', 'Edit']]) }],
  pipette: [{ items: subTools('pipette', [['all', 'All Layers'], ['current', 'Current Layer']]) }],
};

/** Sub tools of a tool that has modes instead of brushes; empty when it has none. */
export function getToolSubTools(tool: ToolType): ToolSubToolGroup[] {
  if (isSelectionTool(tool)) return SELECTION_SUB_TOOLS;
  return TOOL_SUB_TOOLS[tool] ?? [];
}
