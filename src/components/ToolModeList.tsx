import React, { useContext, useDeferredValue } from 'react';
import { createPortal } from 'react-dom';
import { isBrushLikeTool, ToolType } from '../types/editor';
import { selectPaletteTool, useToolStore } from '../stores';
import { useEyedropperOptions } from '../hooks/useEyedropperOptions';
import { useI18n } from '../i18n';
import {
  activateToolMode,
  getActiveToolSubTool,
  TOOL_DISPLAY_LABELS,
} from '../utils/subToolNavigation';
import { getToolSubTools } from '../utils/toolModes';
import { PanelHeaderSlot } from './panelHeaderSlot';
import { SubToolList } from './SubToolList';

const TOOLTIPS: Record<string, string> = {
  'tool.fill.enclose-and-fill':
    'Draw a lasso around complex line art to fill all closed areas inside without affecting the background',
  'tool.fill.paint-unfilled':
    'Brush over outlines to fill only tiny enclosed unfilled corners and crevices',
  'tool.fill.lasso': 'Draw a freehand shape to fill directly',
  'tool.lassoErase': 'Draw a freehand shape to erase directly inside the enclosed area',
};

/** Sub tools of a tool that has modes instead of brushes. */
const ToolModeList: React.FC<{ tool: ToolType }> = ({ tool }) => {
  const { t } = useI18n();
  const headerSlot = useContext(PanelHeaderSlot);
  // The eyedropper source lives outside the tool store
  const [eyedropperOptions] = useEyedropperOptions();
  const groups = getToolSubTools(tool);
  const activeId = useToolStore(() => getActiveToolSubTool(tool, eyedropperOptions)?.id);
  const toolName = t(TOOL_DISPLAY_LABELS[tool]);

  return (
    <div
      data-testid="subtool-mode-list"
      className="flex-1 min-h-0 overflow-y-auto p-2 space-y-0.5 bg-ui-panel text-ui-primary"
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
          {group.items.map((mode) => (
            <button
              key={mode.id}
              type="button"
              data-testid={`tool-mode-${mode.id}`}
              aria-pressed={activeId === mode.id}
              title={TOOLTIPS[mode.id] && t(TOOLTIPS[mode.id])}
              onClick={() => activateToolMode(mode.target)}
              className={`w-full px-2 py-1 rounded-ui-sm text-left text-[11px] transition-colors cursor-pointer ${
                activeId === mode.id
                  ? 'bg-ui-control-active text-ui-primary font-medium'
                  : 'text-ui-secondary hover:text-ui-primary hover:bg-ui-control-hover'
              }`}
            >
              {t(mode.label)}
            </button>
          ))}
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
