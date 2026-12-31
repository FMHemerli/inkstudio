import React, { useContext, useDeferredValue } from 'react';
import { createPortal } from 'react-dom';
import { isBrushLikeTool, ToolType } from '../types/editor';
import { selectPaletteTool, useToolStore, useUiStore } from '../stores';
import { useEyedropperOptions } from '../hooks/useEyedropperOptions';
import { useI18n } from '../i18n';
import {
  activateToolMode,
  getActiveToolSubTool,
  TOOL_DISPLAY_LABELS,
} from '../utils/subToolNavigation';
import { formatShortcutLabel, resolveCommandShortcut, shortcutManager } from '../utils/shortcutManager';
import { getToolSubTools, type ToolSubTool } from '../utils/toolModes';
import { PanelHeaderSlot } from './panelHeaderSlot';
import { RetouchPreview } from './RetouchPreview';
import { SubToolList, useBrushListLook } from './SubToolList';
import { ToolModeIcon } from './ToolModeIcon';

const TOOLTIPS: Record<string, string> = {
  'tool.fill.enclose-and-fill':
    'Draw a lasso around complex line art to fill all closed areas inside without affecting the background',
  'tool.fill.paint-unfilled':
    'Brush over outlines to fill only tiny enclosed unfilled corners and crevices',
  'tool.fill.lasso': 'Draw a freehand shape to fill directly',
  'tool.lassoErase': 'Draw a freehand shape to erase directly inside the enclosed area',
};

/** A mode as a row or tile of the brush list: same style, sizes, colors and selection. */
const ToolModeRow: React.FC<{
  mode: ToolSubTool;
  isSelected: boolean;
  look: ReturnType<typeof useBrushListLook>;
}> = ({ mode, isSelected, look }) => {
  const { t } = useI18n();
  const shortcuts = useUiStore((s) => s.appSettings.shortcuts);
  const { brushListStyle, isSimplified, listMetrics, previewInkColor, previewSecondaryColor } = look;
  const { target } = mode;
  const command = shortcutManager.getCommand(mode.id);
  const binding = command && resolveCommandShortcut(command, shortcuts);
  const shortcut = binding && formatShortcutLabel(binding);
  const name = t(mode.label);
  const hint = TOOLTIPS[mode.id];
  const isTile = brushListStyle === 'tips' || brushListStyle === 'grid';
  const isStacked = brushListStyle === 'stroke' && listMetrics.stacked;
  const hasPreview = target.tool === 'retouch' && (brushListStyle === 'stroke' || brushListStyle === 'grid');

  const icon = <ToolModeIcon target={target} />;
  const label = (
    <span className={`${listMetrics.nameClass} leading-tight line-clamp-2 break-words min-w-0`}>{name}</span>
  );
  const badge = shortcut && (
    <span
      data-testid={`tool-mode-shortcut-${mode.id}`}
      title={t('Shortcut: {shortcut}', { shortcut })}
      className="text-[8px] font-ui-mono tabular-nums px-1 py-px rounded-ui-xs bg-ui-input text-ui-accent border border-ui-subtle shrink-0"
    >
      {shortcut}
    </span>
  );
  const preview = hasPreview && (
    <RetouchPreview
      mode={target.settings.mode}
      strokeColor={previewInkColor}
      secondaryColor={previewSecondaryColor}
      width={isStacked || brushListStyle === 'grid' ? undefined : listMetrics.strokeW}
      height={brushListStyle === 'grid' ? listMetrics.gridPreviewH : listMetrics.strokeH}
      className={`${isStacked || brushListStyle === 'grid' ? '' : 'shrink-0 @max-[9rem]:hidden'} ${
        isSelected ? 'opacity-100' : 'opacity-80 group-hover:opacity-100 transition-opacity'
      }`}
    />
  );

  let layout: string;
  let content: React.ReactNode;
  if (brushListStyle === 'tips') {
    layout = 'aspect-square p-[3px] flex items-center justify-center rounded-ui-xs';
    content = icon;
  } else if (brushListStyle === 'grid') {
    layout = 'flex flex-col gap-0.5 p-1 rounded-ui-sm overflow-hidden';
    content = (
      <>
        <span
          className="w-full rounded-ui-xs bg-ui-input/75 border border-ui-subtle/80 flex items-center justify-center px-1 overflow-hidden"
          style={{ height: listMetrics.gridPreviewH + 2 }}
        >
          {preview || icon}
        </span>
        <span className="flex items-center gap-1 min-w-0">
          {label}
          {badge}
        </span>
      </>
    );
  } else if (brushListStyle === 'compact') {
    layout = `w-full flex items-center gap-1.5 rounded-ui-xs ${listMetrics.compactRowClass}`;
    content = (
      <>
        <span className="w-4 h-4 rounded-ui-xs bg-ui-input/45 flex items-center justify-center shrink-0">
          {icon}
        </span>
        <span className="flex-1 min-w-0 flex">{label}</span>
        {badge}
      </>
    );
  } else {
    layout = `w-full flex items-center gap-1.5 rounded-ui-xs ${listMetrics.rowClass}`;
    content = (
      <>
        {/* Like the brushes, the simplified design has no icon next to a preview */}
        {!(isSimplified && preview) && (
          <span
            className={`${listMetrics.tipWellClass} rounded-ui-xs bg-ui-input/55 flex items-center justify-center shrink-0 ${
              preview ? '@max-[8rem]:hidden' : ''
            } ${isSelected ? 'text-ui-primary' : 'text-ui-icon-muted group-hover:text-ui-primary'}`}
          >
            {icon}
          </span>
        )}
        <span className={`flex-1 min-w-0 flex ${isStacked ? 'flex-col gap-0.5' : 'items-center gap-1.5'}`}>
          <span className="flex-1 min-w-0 flex items-center gap-1">
            {label}
            {badge}
          </span>
          {preview}
        </span>
      </>
    );
  }

  const tone = isSelected
    ? 'bg-ui-accent-subtle text-ui-primary font-medium border-ui-accent-border/45'
    : `text-ui-secondary hover:text-ui-primary hover:bg-ui-control-hover ${
        isTile ? 'bg-ui-header/70 border-ui-subtle hover:border-ui-default' : 'border-transparent'
      }`;
  return (
    <button
      type="button"
      data-testid={`tool-mode-${mode.id}`}
      aria-pressed={isSelected}
      aria-label={name}
      title={hint ? `${name}: ${t(hint)}` : name}
      onClick={() => activateToolMode(target)}
      className={`relative group border text-left transition-colors cursor-pointer select-none ${layout} ${tone}`}
    >
      {isSelected && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-1 bottom-1 w-[2px] rounded-full bg-ui-accent"
        />
      )}
      {content}
    </button>
  );
};

/**
 * Sub tools of a tool that has modes instead of brushes. Tool Property lists them by name only; here
 * each one also shows what it does and its shortcut.
 */
const ToolModeList: React.FC<{ tool: ToolType }> = ({ tool }) => {
  const { t } = useI18n();
  const headerSlot = useContext(PanelHeaderSlot);
  // The eyedropper source lives outside the tool store
  const [eyedropperOptions] = useEyedropperOptions();
  const groups = getToolSubTools(tool);
  const activeId = useToolStore(() => getActiveToolSubTool(tool, eyedropperOptions)?.id);
  const look = useBrushListLook();
  const { brushListStyle, listMetrics } = look;
  const toolName = t(TOOL_DISPLAY_LABELS[tool]);

  return (
    <div
      data-testid="subtool-mode-list"
      className="flex-1 min-h-0 overflow-y-auto px-1.5 py-1 space-y-1 bg-ui-panel text-ui-primary"
    >
      {headerSlot &&
        createPortal(
          <span data-testid="subtool-tool-label" className="truncate text-[11px] text-ui-muted">
            {toolName}
          </span>,
          headerSlot
        )}
      {groups.length === 0 && (
        <div className="px-2 py-4 text-[10px] text-ui-muted text-center border border-dashed border-ui-default rounded-ui-sm">
          {t('{tool} has no sub tools. Its settings are in Tool Property.', { tool: toolName })}
        </div>
      )}
      {groups.map((group) => (
        <React.Fragment key={group.label ?? ''}>
          {group.label && (
            <div className="text-[10px] uppercase tracking-wider text-ui-muted px-1 pt-1 pb-0.5">
              {t(group.label)}
            </div>
          )}
          <div
            className={
              brushListStyle === 'tips'
                ? `grid gap-1 pb-0.5 ${listMetrics.tipGridClass}`
                : brushListStyle === 'grid'
                  ? 'grid grid-cols-2 gap-1'
                  : 'space-y-px'
            }
          >
            {group.items.map((mode) => (
              <ToolModeRow key={mode.id} mode={mode} isSelected={activeId === mode.id} look={look} />
            ))}
          </div>
        </React.Fragment>
      ))}
    </div>
  );
};

/** Content of the Sub Tool panel: the brushes of a painting tool, or the modes of another one. */
export const SubToolPanel: React.FC<React.ComponentProps<typeof SubToolList>> = (props) => {
  // Deferred like the tool of the brush list, so both change together
  const tool = useDeferredValue(useToolStore(selectPaletteTool));
  return (
    <>
      <SubToolList {...props} />
      {!isBrushLikeTool(tool) && <ToolModeList tool={tool} />}
    </>
  );
};
