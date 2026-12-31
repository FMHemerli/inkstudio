import { BrushPresetId, BrushSettings, CspBrush, isBrushLikeTool, ToolType } from '../types/editor';
import {
  ALL_BUILTIN_BRUSHES,
  BUILTIN_BRUSH_SECTIONS,
  DECORATION_BRUSH_SECTIONS,
  isDecorationCategory,
  isDecorationPresetId,
} from './presetBrushes';
import {
  NEUTRAL_BRUSH_DEFAULTS,
  getEffectiveBrushSettings,
  getSavedBrushSettings,
  mergeDualBrushConfigPreservingAssets,
  migrateLegacyPresetId,
  saveActiveDecorationPresetId,
  saveActivePresetId,
} from './brushPresetManager';
import {
  readEyedropperOptionsState,
  type EyedropperOptionsState,
  writeEyedropperOptionsState,
} from '../hooks/useEyedropperOptions';
import { getToolSubTools, type ToolSubTool, type ToolSubToolTarget } from './toolModes';
import { getCachedCustomBrushes, prepareBrushSettingsForCsp } from './brushStorage';
import {
  ActiveSubToolGroupTab,
  ModeTabsMap,
  SubToolListKind,
  getEffectiveBrushGroupId,
  getNavigableDecorationSubToolGroups,
  getNavigableSubToolGroups,
  getOrderedDecorationSubToolIdsForTab,
  getOrderedSubToolIdsForTab,
  isDecorationCustomGroup,
  isEraserSubTool,
  resolveShownTab,
} from './subToolGroups';
import { selectActiveSubToolPresetId, toolStoreActions, useToolStore } from '../stores/useToolStore';
import {
  subToolGroupStoreActions,
  useSubToolGroupStore,
} from '../stores/useSubToolGroupStore';

/**
 * Ordered list of drawing/editing instruments matching ToolStrip order
 * (excludes 'transform' which is a modal edit session triggered via Ctrl+T).
 */
export const TOOL_CYCLE_ORDER: readonly ToolType[] = [
  'brush',
  'decoration',
  'eraser',
  'pipette',
  'liquify',
  'retouch',
  'move',
  'select-rect',
  'select-lasso',
  'select-wand',
  'select-pen',
  'fill',
  'easy-fill',
  'gradient',
  'shape',
  'pen',
  'edit-lines',
  'object',
  'text',
  'frame',
  '3d',
];

export const TOOL_DISPLAY_LABELS: Record<ToolType, string> = {
  brush: 'Brush',
  decoration: 'Decoration',
  eraser: 'Eraser',
  pipette: 'Eyedropper',
  move: 'Move',
  transform: 'Transform',
  'select-rect': 'Rectangle Selection',
  'select-lasso': 'Lasso Selection',
  'select-wand': 'Magic Wand',
  'select-pen': 'Selection Pen',
  'select-eraser': 'Selection Eraser',
  fill: 'Fill Bucket',
  'easy-fill': 'Easy Fill Brush',
  gradient: 'Gradient',
  retouch: 'Retouch',
  shape: 'Shapes',
  pen: 'Bézier Pen',
  'edit-lines': 'Edit Lines',
  text: 'Text',
  frame: 'Frame Border',
  object: 'Object',
  liquify: 'Liquify',
  '3d': '3D Object & Camera',
};

export interface SubToolActivationResult {
  /** Absent when the sub tool is a mode of the tool instead of a brush */
  presetId?: BrushPresetId;
  name: string;
}

export interface MainToolStepResult {
  tool: ToolType;
  label: string;
}

export interface SubToolGroupActivationResult {
  /** Absent when the group holds modes of the tool instead of brushes */
  groupId?: ActiveSubToolGroupTab;
  groupName: string;
  activatedBrushName?: string;
}

export function resolveSubToolDisplayName(
  presetId: BrushPresetId,
  customBrushes: readonly CspBrush[] = getCachedCustomBrushes()
): string {
  const norm = migrateLegacyPresetId(presetId);
  const custom = customBrushes.find((b) => b.id === presetId || b.id === norm);
  if (custom) return custom.name;
  const builtin = ALL_BUILTIN_BRUSHES.find((b) => b.id === norm);
  if (builtin) return builtin.name;
  return presetId;
}

/**
 * Activates any subtool preset (built-in Brush, Decoration or Eraser, or custom CspBrush)
 * synchronously for immediate canvas response, while also hydrating custom brush images asynchronously.
 */
export function activateSubToolPreset(
  presetId: BrushPresetId,
  customBrushesInput?: readonly CspBrush[],
  /** Size and opacity to use instead of the ones the brush had last */
  setup?: Pick<BrushSettings, 'size' | 'opacity'>
): SubToolActivationResult | null {
  const norm = migrateLegacyPresetId(presetId);
  if (!norm) return null;

  const customBrushes = customBrushesInput ? [...customBrushesInput] : getCachedCustomBrushes();
  const customMatch = customBrushes.find((b) => b.id === presetId || b.id === norm);
  const builtinMatch = !customMatch ? ALL_BUILTIN_BRUSHES.find((b) => b.id === norm) : undefined;
  if (!customMatch && !builtinMatch) return null;

  const targetId = customMatch ? customMatch.id : builtinMatch!.id;
  const displayName = customMatch ? customMatch.name : builtinMatch!.name;

  const groupState = useSubToolGroupStore.getState();
  if (
    isEraserSubTool(targetId, groupState.groups, groupState.brushGroupOverrides, customBrushes)
  ) {
    toolStoreActions.selectEraserPreset(targetId);
    if (setup) toolStoreActions.updateBrushSettings(setup);
    subToolGroupStoreActions.recordActiveBrush(targetId, customBrushes);
    return { presetId: targetId, name: displayName };
  }
  const ownerGroupId = getEffectiveBrushGroupId(
    targetId,
    groupState.groups,
    groupState.brushGroupOverrides,
    customBrushes
  );
  const ownerCustomGroup = groupState.groups.find((g) => g.id === ownerGroupId);
  const targetIsDecoration =
    Boolean(ownerCustomGroup && isDecorationCustomGroup(ownerCustomGroup)) ||
    isDecorationCategory(ownerGroupId) ||
    (!ownerCustomGroup &&
      (isDecorationPresetId(targetId) || isDecorationCategory(customMatch?.category)));

  toolStoreActions.selectTool(targetIsDecoration ? 'decoration' : 'brush');
  if (targetIsDecoration) {
    saveActiveDecorationPresetId(targetId);
  } else {
    saveActivePresetId(targetId);
  }

  // Immediate synchronous activation so zero frames are dropped on hotkey press
  const effective = getEffectiveBrushSettings(targetId, customBrushes);
  toolStoreActions.updateBrushSettings({
    ...NEUTRAL_BRUSH_DEFAULTS,
    ...effective,
    ...setup,
    preset: targetId,
  });
  subToolGroupStoreActions.recordActiveBrush(targetId, customBrushes);

  // Async image decode hydration for custom brushes whose tip images aren't yet decoded
  if (customMatch) {
    void prepareBrushSettingsForCsp(customMatch).then((prepared) => {
      // Only apply if user hasn't already switched away to another preset
      if (useToolStore.getState().activePresetId !== targetId) return;
      const saved = getSavedBrushSettings(targetId);
      // The saved settings do not have the size and opacity of the setup yet
      const { size, opacity } = useToolStore.getState().brushSettings;
      const mergedDual = mergeDualBrushConfigPreservingAssets(
        prepared.dualBrushConfig,
        saved?.dualBrushConfig
      );
      toolStoreActions.updateBrushSettings({
        ...NEUTRAL_BRUSH_DEFAULTS,
        ...prepared,
        ...saved,
        ...(mergedDual !== undefined ? { dualBrushConfig: mergedDual } : {}),
        ...(setup ? { size, opacity } : {}),
        preset: targetId,
      });
    });
  }

  return { presetId: targetId, name: displayName };
}

/** Groups and tab the palette shows with the Brush or the Eraser. */
function getShownList(customBrushes: readonly CspBrush[], listKind: SubToolListKind) {
  const toolState = useToolStore.getState();
  const { activeTab, groups, brushGroupOverrides, builtinGroupOrders } =
    useSubToolGroupStore.getState();
  const navigable = getNavigableSubToolGroups(
    groups,
    customBrushes,
    brushGroupOverrides,
    builtinGroupOrders,
    listKind
  );
  const tab = resolveShownTab(
    activeTab,
    listKind,
    new Map(navigable.map((entry) => [entry.id, entry])),
    getEffectiveBrushGroupId(
      selectActiveSubToolPresetId(toolState),
      groups,
      brushGroupOverrides,
      customBrushes
    )
  );
  return { navigable, tab };
}

/** Tab of a tool with modes; "All" when it has no groups or the saved one is gone. */
export function getShownModeTab(
  tool: ToolType,
  modeTabs: ModeTabsMap = useSubToolGroupStore.getState().modeTabs
): string {
  const tab = modeTabs[tool];
  return tab && getToolSubTools(tool).some((group) => group.id === tab) ? tab : 'all';
}

// Mode last used in each group of Fill, however it was chosen. The mode itself is not saved either
const lastFillModes: Record<string, ToolSubTool> = {};
let lastFillMethod: string | undefined;
const rememberFillMode = () => {
  const { method } = useToolStore.getState().fillSettings;
  if (method === lastFillMethod) return;
  lastFillMethod = method;
  const active = getActiveToolSubTool('fill');
  const group = getToolSubTools('fill').find((g) => g.items.some((mode) => mode === active));
  if (active && group?.id) lastFillModes[group.id] = active;
};
rememberFillMode();
useToolStore.subscribe(rememberFillMode);

function stepToolMode(tool: ToolType, direction: -1 | 1): SubToolActivationResult | null {
  const groups = getToolSubTools(tool);
  const tab = getShownModeTab(tool);
  const modes = groups.filter((g) => tab === 'all' || g.id === tab).flatMap((g) => g.items);
  if (modes.length === 0) return null;
  const active = getActiveToolSubTool(tool);
  const idx = active ? modes.indexOf(active) : -1;
  const nextIdx =
    idx < 0
      ? direction > 0
        ? 0
        : modes.length - 1
      : (idx + direction + modes.length) % modes.length;
  activateToolMode(modes[nextIdx].target);
  return { name: modes[nextIdx].label };
}

/**
 * Switches to the previous (-1) or next (+1) sub tool within the currently active SubTool group
 * (wrapping cleanly around the edges, matching Clip Studio Paint's ',' and '.' workflow).
 * Brush and Eraser stay inside their own list, a tool with modes steps through those of its open
 * tab, and one without sub tools stays as it is.
 */
export function stepSubTool(
  direction: -1 | 1,
  customBrushesInput?: readonly CspBrush[]
): SubToolActivationResult | null {
  const currentState = useToolStore.getState();
  const { tool } = currentState;
  if (!isBrushLikeTool(tool)) return stepToolMode(tool, direction);

  const customBrushes = customBrushesInput ? [...customBrushesInput] : getCachedCustomBrushes();
  const { activeDecorationTab, groups, brushGroupOverrides, builtinGroupOrders } =
    useSubToolGroupStore.getState();
  const listKind = tool === 'eraser' ? 'eraser' : 'brush';
  const shown = tool === 'decoration' ? null : getShownList(customBrushes, listKind);
  const listTab = (tab: ActiveSubToolGroupTab) =>
    shown
      ? getOrderedSubToolIdsForTab(
          tab,
          groups,
          customBrushes,
          brushGroupOverrides,
          builtinGroupOrders,
          listKind
        )
      : getOrderedDecorationSubToolIdsForTab(
          tab,
          groups,
          customBrushes,
          brushGroupOverrides,
          builtinGroupOrders
        );
  let ordered = listTab(shown ? shown.tab : activeDecorationTab);
  // Active custom group is empty — fall back to full list so shortcut always feels responsive
  if (ordered.length === 0) ordered = listTab('all');
  if (ordered.length === 0) return null;

  const activeId = selectActiveSubToolPresetId(currentState);
  const currentPreset = migrateLegacyPresetId(activeId);
  const currentIdx = ordered.findIndex(
    (id) => id === activeId || migrateLegacyPresetId(id) === currentPreset
  );

  let nextIdx: number;
  if (currentIdx < 0) {
    nextIdx = direction > 0 ? 0 : ordered.length - 1;
  } else {
    nextIdx = (currentIdx + direction + ordered.length) % ordered.length;
  }

  return activateSubToolPreset(ordered[nextIdx], customBrushes);
}

/**
 * Switches to the previous (-1) or next (+1) main instrument along the ToolStrip.
 */
export function stepMainTool(
  direction: -1 | 1,
  hasOpenDocument: boolean
): MainToolStepResult {
  const available = hasOpenDocument
    ? TOOL_CYCLE_ORDER
    : TOOL_CYCLE_ORDER.filter((t) => t !== '3d');

  const currentTool = useToolStore.getState().tool;
  const idx = available.indexOf(currentTool);
  const nextIdx =
    idx < 0
      ? direction > 0
        ? 0
        : available.length - 1
      : (idx + direction + available.length) % available.length;

  const nextTool = available[nextIdx];
  toolStoreActions.selectTool(nextTool);
  return {
    tool: nextTool,
    label: TOOL_DISPLAY_LABELS[nextTool] || nextTool,
  };
}

/**
 * Opens/focuses a SubTool group by ID (custom group ID, built-in category, or 'custom')
 * and activates its last-used or first subtool (like CSP), limited to `listKind` when one is given.
 */
export function activateSubToolGroup(
  groupId: ActiveSubToolGroupTab,
  customBrushesInput?: readonly CspBrush[],
  listKind?: SubToolListKind
): SubToolGroupActivationResult | null {
  const customBrushes = customBrushesInput ? [...customBrushesInput] : getCachedCustomBrushes();
  const { groups, brushGroupOverrides, builtinGroupOrders, builtinGroupLastActive } =
    useSubToolGroupStore.getState();

  const customGroup = groups.find((g) => g.id === groupId);
  if (customGroup) {
    const isDecoGroup = isDecorationCustomGroup(customGroup);
    if (isDecoGroup) {
      subToolGroupStoreActions.setActiveDecorationTab(customGroup.id);
    } else {
      subToolGroupStoreActions.setActiveTab(customGroup.id);
    }
    const validIds = getOrderedSubToolIdsForTab(
      customGroup.id,
      groups,
      customBrushes,
      brushGroupOverrides,
      builtinGroupOrders,
      listKind
    );
    const preferred =
      customGroup.lastActiveBrushId && validIds.includes(customGroup.lastActiveBrushId)
        ? customGroup.lastActiveBrushId
        : validIds[0];
    const activated = preferred ? activateSubToolPreset(preferred, customBrushes) : null;
    if (!activated) {
      toolStoreActions.selectTool(
        isDecoGroup
          ? 'decoration'
          : listKind === 'eraser' || customGroup.toolScope === 'eraser'
            ? 'eraser'
            : 'brush'
      );
    }
    return {
      groupId: customGroup.id,
      groupName: customGroup.name,
      activatedBrushName: activated?.name,
    };
  }

  const builtinSection = BUILTIN_BRUSH_SECTIONS.find((s) => s.id === groupId);
  if (builtinSection) {
    subToolGroupStoreActions.setActiveTab(builtinSection.id);
    const ids = getOrderedSubToolIdsForTab(
      builtinSection.id,
      groups,
      customBrushes,
      brushGroupOverrides,
      builtinGroupOrders
    );
    const { activeEraserPresetId } = useToolStore.getState();
    const lastUsed =
      builtinSection.id === 'eraser'
        ? activeEraserPresetId
        : builtinGroupLastActive[builtinSection.id];
    const preferred = lastUsed && ids.includes(lastUsed) ? lastUsed : ids[0];
    const activated = preferred ? activateSubToolPreset(preferred, customBrushes) : null;
    return {
      groupId: builtinSection.id,
      groupName: builtinSection.label,
      activatedBrushName: activated?.name,
    };
  }

  const decoSection = DECORATION_BRUSH_SECTIONS.find((s) => s.id === groupId);
  if (decoSection && isDecorationCategory(decoSection.id)) {
    subToolGroupStoreActions.setActiveDecorationTab(decoSection.id);
    const ids = getOrderedDecorationSubToolIdsForTab(
      decoSection.id,
      groups,
      customBrushes,
      brushGroupOverrides,
      builtinGroupOrders
    );
    const activated = ids[0] ? activateSubToolPreset(ids[0], customBrushes) : null;
    if (!activated) {
      toolStoreActions.selectTool('decoration');
    }
    return {
      groupId: decoSection.id,
      groupName: decoSection.label,
      activatedBrushName: activated?.name,
    };
  }

  if (groupId === 'custom') {
    subToolGroupStoreActions.setActiveTab('custom');
    const ids = getOrderedSubToolIdsForTab(
      'custom',
      groups,
      customBrushes,
      brushGroupOverrides,
      builtinGroupOrders
    );
    const lastUsed = builtinGroupLastActive.custom;
    const preferred = lastUsed && ids.includes(lastUsed) ? lastUsed : ids[0];
    const activated = preferred ? activateSubToolPreset(preferred, customBrushes) : null;
    return {
      groupId: 'custom',
      groupName: 'Imported',
      activatedBrushName: activated?.name,
    };
  }

  return null;
}

/** Switches to a tool with one of its shapes or modes already chosen. */
export function activateToolMode(target: ToolSubToolTarget): void {
  toolStoreActions.selectTool(target.tool);
  switch (target.tool) {
    case 'shape':
      toolStoreActions.updateShapeSettings(target.settings);
      break;
    case 'fill':
      toolStoreActions.updateFillSettings(target.settings);
      break;
    case 'gradient':
      toolStoreActions.updateGradientSettings(target.settings);
      break;
    case 'retouch':
      toolStoreActions.updateRetouchSettings(target.settings);
      break;
    case 'liquify':
      toolStoreActions.updateLiquifySettings(target.settings);
      break;
    case 'edit-lines':
      toolStoreActions.updateLineToolSettings(target.settings);
      break;
    case 'pen':
      toolStoreActions.updatePenSettings(target.settings);
      break;
    case 'frame':
      toolStoreActions.updateFrameSettings(target.settings);
      break;
    case 'pipette':
      writeEyedropperOptionsState({ ...readEyedropperOptionsState(), ...target.settings });
      break;
  }
}

/** Whether the tool in use is the one of this mode, with the mode chosen. */
export function isToolModeActive(
  target: ToolSubToolTarget,
  tool: ToolType = useToolStore.getState().tool,
  eyedropperOptions?: EyedropperOptionsState
): boolean {
  if (tool !== target.tool) return false;
  if (!('settings' in target)) return true;
  const state = useToolStore.getState();
  const current: object =
    target.tool === 'pipette'
      ? (eyedropperOptions ?? readEyedropperOptionsState())
      : target.tool === 'edit-lines'
        ? state.lineToolSettings
        : state[`${target.tool}Settings`];
  return Object.entries(target.settings).every(
    ([key, value]) => current[key as keyof typeof current] === value
  );
}

/** The mode a tool is set to; none for a tool without modes. */
export function getActiveToolSubTool(tool: ToolType, eyedropperOptions?: EyedropperOptionsState) {
  return getToolSubTools(tool)
    .flatMap((group) => group.items)
    .find((mode) => isToolModeActive(mode.target, tool, eyedropperOptions));
}

function stepToolModeGroup(tool: ToolType, direction: -1 | 1): SubToolGroupActivationResult | null {
  const groups = getToolSubTools(tool).filter((group) => group.id);
  if (groups.length === 0) return null;
  const idx = groups.findIndex((group) => group.id === getShownModeTab(tool));
  // From "All" it enters the list at one of its ends, as with the brushes
  const nextIdx =
    idx < 0
      ? direction > 0
        ? 0
        : groups.length - 1
      : (idx + direction + groups.length) % groups.length;
  const next = groups[nextIdx];
  const mode = lastFillModes[next.id!] ?? next.items[0];
  subToolGroupStoreActions.setModeTab(tool, next.id!);
  activateToolMode(mode.target);
  return { groupName: next.label ?? '', activatedBrushName: mode.label };
}

/**
 * Cycles to the previous (-1) or next (+1) SubTool group tab and selects its brush. Brush, Eraser
 * and Decoration stay in their own list; a tool with modes goes through its own
 * tabs, and any other stays as it is.
 */
export function stepSubToolGroup(
  direction: -1 | 1,
  customBrushesInput?: readonly CspBrush[]
): SubToolGroupActivationResult | null {
  const { tool } = useToolStore.getState();
  if (!isBrushLikeTool(tool)) return stepToolModeGroup(tool, direction);

  const customBrushes = customBrushesInput ? [...customBrushesInput] : getCachedCustomBrushes();
  const { activeDecorationTab, groups, brushGroupOverrides, builtinGroupOrders } =
    useSubToolGroupStore.getState();
  const listKind = tool === 'eraser' ? 'eraser' : 'brush';
  const shown = tool === 'decoration' ? null : getShownList(customBrushes, listKind);
  const navigable = shown
    ? shown.navigable
    : getNavigableDecorationSubToolGroups(
        groups,
        customBrushes,
        brushGroupOverrides,
        builtinGroupOrders
      );
  if (navigable.length === 0) return null;

  const currentTab = shown ? shown.tab : activeDecorationTab;
  const idx = navigable.findIndex((entry) => entry.id === currentTab);
  const nextIdx =
    idx < 0
      ? direction > 0
        ? 0
        : navigable.length - 1
      : (idx + direction + navigable.length) % navigable.length;

  return activateSubToolGroup(navigable[nextIdx].id, customBrushes, shown ? listKind : undefined);
}
