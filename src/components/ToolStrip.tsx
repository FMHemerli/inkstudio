import React, { useEffect, useRef, useState } from 'react';
import {
  Paintbrush,
  Eraser,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowLeftRight,
  PaintBucket,
  PaintRoller,
  Type,
  Frame,
  Move,
  Scaling,
  Pipette,
  MousePointer2,
  Shapes,
  Ruler,
  Blend,
  Droplets,
  Feather,
  Box,
  Sparkles,
  Spline,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Plus,
} from '../icons';
import { ToolType, isSelectionTool } from '../types/editor';
import { FINGER_ASSIGNABLE_TOOLS } from '../types/touch';
import { LiquifyIcon } from './LiquifyIcon';
import { SelectionToolIcon } from './SelectionToolIcon';
import {
  useToolStore,
  toolStoreActions,
  useUiStore,
  uiStoreActions,
  useWorkspaceStore,
  workspaceStoreActions,
  useDocumentStore,
  documentStoreActions,
  selectHasOpenDocument,
} from '../stores';
import { useI18n } from '../i18n';
import { SHOW_DECORATION_TOOL } from '../utils/decorationBrushes';

import type { ItemLook, ToolButtonSize } from '../types/workspace';
import {
  EXTRA_TOOL_STRIP_ITEMS,
  TOOL_BUTTON_METRICS,
  getHiddenToolIds,
  getVisibleToolIds,
} from '../utils/interfaceCustomization';
import {
  formatShortcutLabel,
  resolveCommandShortcut,
  shortcutManager,
} from '../utils/shortcutManager';
import {
  CustomizeMenu,
  LookEditor,
  MenuAction,
  MenuChoice,
  MenuDivider,
  MenuHeading,
  MenuToggle,
  RestoreList,
} from './customize/CustomizeMenu';
import { renderLookIcon } from './customize/iconRegistry';
import { useItemReorder } from './customize/useItemReorder';

/** The simplified design sets a size of its own for these icons, which a chosen size replaces */
const ICON_CLASS: Record<ToolButtonSize, string> = {
  compact: 'w-3! h-3! shrink-0',
  standard: 'w-3.5 h-3.5 shrink-0',
  large: 'w-5! h-5! shrink-0',
  huge: 'w-7! h-7! shrink-0',
};

const TOOL_COMMANDS: Record<string, string> = {
  brush: 'tool.brush',
  decoration: 'tool.decoration',
  eraser: 'tool.eraser',
  pipette: 'tool.pipette',
  liquify: 'tool.liquify',
  retouch: 'tool.retouch',
  move: 'tool.move',
  fill: 'tool.fill',
  'easy-fill': 'tool.easyFill',
  gradient: 'tool.gradient',
  shape: 'tool.shape',
  pen: 'tool.pen',
  'edit-lines': 'tool.editLines',
  object: 'tool.object',
  text: 'tool.text',
  frame: 'tool.frame',
  '3d': 'tool.3d',
  'select-rect': 'tool.selectRect',
  'select-lasso': 'tool.selectLasso',
  'select-wand': 'tool.selectWand',
  'select-pen': 'tool.selectPen',
};

const OPEN_TOOL_MENU_EVENT = 'ink-studio-customize-tools';

/** Opens the toolbar's own menu from elsewhere, such as the options of its panel. */
export function openToolStripMenu(x: number, y: number): void {
  window.dispatchEvent(new CustomEvent(OPEN_TOOL_MENU_EVENT, { detail: { x, y } }));
}

interface ToolStripItem {
  /** Id in the toolbar settings */
  id: string;
  tool?: ToolType;
  /** Tooltip */
  label: string;
  /** Short name for the button */
  name: string;
  icon: React.ReactNode;
  isActive: boolean;
  isDisabled?: boolean;
  onClick: () => void;
}

export interface ToolStripProps {
  onTransformSelection?: () => void;
  onToggleTransparentColor?: () => void;
  fluid?: boolean;
  /** Lays the buttons out in rows, for the dock above the canvas */
  bar?: boolean;
}

export const ToolStrip: React.FC<ToolStripProps> = React.memo(
  ({ onTransformSelection, onToggleTransparentColor, fluid = false, bar = false }) => {
    const { t } = useI18n();
    const currentTool = useToolStore((s) => s.tool);
    const lastSelectionTool = useToolStore((s) => s.lastSelectionTool);
    const selectionTool = isSelectionTool(currentTool) ? currentTool : lastSelectionTool;
    const primaryColor = useToolStore((s) => s.pickedPrimaryColor);
    const secondaryColor = useToolStore((s) => s.pickedSecondaryColor);
    const isTransparentColor = useToolStore((s) => s.isTransparentColor);
    const isHidden = useUiStore((s) => s.isLeftPanelHidden);
    const touchGestures = useUiStore((s) => s.appSettings.touchGestures);
    const hasOpenDocument = useDocumentStore(selectHasOpenDocument);
    const straightRulerEnabled = useDocumentStore((s) => Boolean(s.straightRuler?.enabled));
    const config = useWorkspaceStore((s) => s.toolStrip);
    const lockMove = useWorkspaceStore((s) => s.workspaceLocks.lockMove);
    const shortcuts = useUiStore((s) => s.appSettings.shortcuts);
    const [menu, setMenu] = useState<{ x: number; y: number; id: string | null } | null>(null);
    const lastPointerTypeRef = useRef<string>('mouse');
    const isDualFingerToolMode =
      touchGestures.useToolsWithFinger && touchGestures.singleSwipe === 'different-tool';

    const handleToggleTransparent = () => {
      if (onToggleTransparentColor) {
        onToggleTransparentColor();
      } else {
        const next = toolStoreActions.toggleTransparentColor();
        uiStoreActions.showToast(
          next ? t('Transparent ink mode active') : t('Color ink mode active')
        );
      }
    };

    useEffect(() => {
      const handleOpen = (e: Event) => {
        setMenu({ ...(e as CustomEvent<{ x: number; y: number }>).detail, id: null });
      };
      window.addEventListener(OPEN_TOOL_MENU_EVENT, handleOpen);
      return () => window.removeEventListener(OPEN_TOOL_MENU_EVENT, handleOpen);
    }, []);

    const reorderProps = useItemReorder({
      isLocked: lockMove,
      onMove: workspaceStoreActions.moveTool,
      onMenu: (id, x, y) => setMenu({ id, x, y }),
    });

    const iconClass = ICON_CLASS[config.size];
    const selectAndShowPanel = (tool: ToolType) => () => {
      toolStoreActions.selectTool(tool);
      if (isHidden) uiStoreActions.toggleLeftPanelHidden();
    };
    const tool = (
      id: ToolType,
      label: string,
      name: string,
      icon: React.ReactNode,
      onClick = () => toolStoreActions.selectTool(id)
    ): ToolStripItem => ({ id, tool: id, label, name, icon, isActive: currentTool === id, onClick });

    const toolItems: ToolStripItem[] = [
      tool(
        'brush',
        t('Brush (B)'),
        t('Brush'),
        <Paintbrush className={iconClass} />,
        selectAndShowPanel('brush')
      ),
      ...(SHOW_DECORATION_TOOL
        ? [
            tool(
              'decoration',
              t('Decoration'),
              t('Decoration'),
              <Sparkles className={iconClass} />,
              selectAndShowPanel('decoration')
            ),
          ]
        : []),
      tool('eraser', t('Eraser (E)'), t('Eraser'), <Eraser className={iconClass} />),
      tool('pipette', t('Eyedropper (I)'), t('Eyedropper'), <Pipette className={iconClass} />),
      tool('liquify', t('Liquify (J)'), t('Liquify'), <LiquifyIcon className={iconClass} />),
      tool(
        'retouch',
        t('Retouch: Smudge / Blur / Dodge / Burn / Clone (S)'),
        t('Retouch'),
        <Droplets className={iconClass} />
      ),
      tool('move', t('Move (V)'), t('Move'), <Move className={iconClass} />),
      tool(
        'transform',
        t('Transform (Ctrl+T)'),
        t('Transform'),
        <Scaling className={iconClass} />,
        () => onTransformSelection?.()
      ),
      {
        ...tool(
          selectionTool,
          t('Selection: Marquee (M) / Lasso (L) / Magic Wand (W) / Pen'),
          t('Selection'),
          <SelectionToolIcon tool={selectionTool} className={iconClass} />
        ),
        id: 'selection',
      },
      tool(
        'select-rect',
        t('Rectangle Selection'),
        t('Marquee'),
        <SelectionToolIcon tool="select-rect" className={iconClass} />
      ),
      tool(
        'select-lasso',
        t('Lasso Selection'),
        t('Lasso'),
        <SelectionToolIcon tool="select-lasso" className={iconClass} />
      ),
      tool(
        'select-wand',
        t('Magic Wand'),
        t('Magic Wand'),
        <SelectionToolIcon tool="select-wand" className={iconClass} />
      ),
      tool(
        'select-pen',
        t('Selection Pen'),
        t('Selection Pen'),
        <SelectionToolIcon tool="select-pen" className={iconClass} />
      ),
      tool(
        'select-eraser',
        t('Selection Eraser'),
        t('Selection Eraser'),
        <SelectionToolIcon tool="select-eraser" className={iconClass} />
      ),
      tool('fill', t('Fill (G)'), t('Fill'), <PaintBucket className={iconClass} />),
      tool('easy-fill', t('Easy Fill Brush'), t('Easy Fill Brush'), <PaintRoller className={iconClass} />),
      tool(
        'gradient',
        t('Gradient: Linear / Radial / Mesh (Shift+G)'),
        t('Gradient'),
        <Blend className={iconClass} />
      ),
      tool('shape', t('Shapes (U)'), t('Shapes'), <Shapes className={iconClass} />),
      tool('pen', t('Bézier Pen (P)'), t('Bézier Pen'), <Feather className={iconClass} />),
      tool('edit-lines', t('Edit Lines'), t('Edit Lines'), <Spline className={iconClass} />),
      tool('object', t('Object'), t('Object'), <MousePointer2 className={iconClass} />),
      tool('text', t('Text (T)'), t('Text'), <Type className={iconClass} />),
      tool('frame', t('Frame Border (F)'), t('Frame Border'), <Frame className={iconClass} />),
      tool(
        '3d',
        t('3D Object & Camera Tool (K)'),
        t('3D Object'),
        <Box className={iconClass} />,
        selectAndShowPanel('3d')
      ),
      {
        id: 'straight-ruler',
        label: t('Straight Ruler (R)'),
        name: t('Straight Ruler'),
        icon: <Ruler className={iconClass} />,
        isActive: straightRulerEnabled && hasOpenDocument,
        isDisabled: !hasOpenDocument,
        onClick: () => {
          if (!hasOpenDocument) return;
          const next = documentStoreActions.toggleStraightRuler();
          uiStoreActions.showToast(
            next.enabled ? t('Straight Ruler: ON') : t('Straight Ruler: OFF')
          );
        },
      },
    ];
    const itemById = new Map(toolItems.map((item) => [item.id, item]));
    const isKnown = (id: string) => itemById.has(id);
    const visibleIds = getVisibleToolIds(config).filter(isKnown);
    const hiddenIds = getHiddenToolIds(config).filter(isKnown);

    const getShortcut = (id: string): string => {
      const command = TOOL_COMMANDS[id] && shortcutManager.getCommand(TOOL_COMMANDS[id]);
      const bound = command ? resolveCommandShortcut(command, shortcuts) : '';
      return bound ? formatShortcutLabel(bound) : '';
    };

    const { labels, size } = config;
    const metrics = TOOL_BUTTON_METRICS[size];
    const isPlain = size === 'standard' && labels === 'off';
    const belowWidth = Math.max(metrics.width, metrics.font * 6);
    const besideWidth = Math.round(metrics.width + metrics.font * (config.showShortcuts ? 10.4 : 7.4));

    const getButtonStyle = (): React.CSSProperties | undefined => {
      if (isPlain) return undefined;
      if (labels === 'off') return { width: metrics.width, height: metrics.height };
      if (labels === 'below') {
        return { width: belowWidth, height: 'auto', minHeight: metrics.height + metrics.font * 1.5 };
      }
      return { width: '100%', height: metrics.height };
    };

    const renderButton = (item: ToolStripItem) => {
      const { id, isActive, isDisabled } = item;
      const look: ItemLook | undefined = config.looks[id];
      const isFingerAssigned =
        isDualFingerToolMode &&
        item.tool !== undefined &&
        (touchGestures.fingerTool === item.tool ||
          (id === 'selection' && isSelectionTool(touchGestures.fingerTool)));
      const name = look?.label ?? item.name;
      const label = look?.label ? `${look.label} — ${item.label}` : item.label;
      const shortcut = labels === 'beside' && config.showShortcuts ? getShortcut(id) : '';
      return (
        <div
          key={id}
          data-item-id={id}
          className="flex shrink-0 justify-center"
          style={
            labels === 'beside'
              ? bar
                ? { width: besideWidth }
                : { flex: `1 1 ${Math.min(besideWidth, 120)}px`, maxWidth: 260 }
              : undefined
          }
        >
          <button
            type="button"
            disabled={isDisabled}
            data-testid={`toolstrip-${id}-btn`}
            aria-pressed={isActive}
            data-finger-tool={isFingerAssigned ? 'true' : undefined}
            onPointerDown={(e) => {
              lastPointerTypeRef.current = e.pointerType || 'mouse';
            }}
            onClick={() => {
              const ptrType = lastPointerTypeRef.current;
              lastPointerTypeRef.current = 'mouse';
              if (
                isDualFingerToolMode &&
                ptrType === 'touch' &&
                item.tool &&
                FINGER_ASSIGNABLE_TOOLS.includes(item.tool)
              ) {
                uiStoreActions.updateTouchGestures({ fingerTool: item.tool });
                uiStoreActions.showToast(
                  t('Finger tool: {tool}', { tool: item.label.replace(/\s*\([^)]*\)$/, '') })
                );
                return;
              }
              item.onClick();
            }}
            title={isFingerAssigned ? `${label} — ${t('Finger tool')}` : label}
            style={getButtonStyle()}
            className={`relative w-8 h-7 rounded-ui-sm flex items-center transition-colors ${
              labels === 'below'
                ? 'flex-col justify-center gap-0.5 px-0.5 py-1'
                : labels === 'beside'
                  ? 'gap-2 px-2'
                  : 'justify-center'
            } ${
              isDisabled
                ? 'text-ui-disabled opacity-40 pointer-events-none'
                : isActive
                  ? 'bg-ui-control-active text-ui-accent cursor-pointer'
                  : 'text-ui-icon-muted hover:text-ui-primary hover:bg-ui-control-hover cursor-pointer'
            }`}
          >
            {isActive && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full bg-ui-accent" />
            )}
            {renderLookIcon(look, item.icon, iconClass)}
            {labels !== 'off' && (
              <span
                style={{ fontSize: metrics.font }}
                className={
                  labels === 'below'
                    ? 'w-full text-center leading-[1.15] line-clamp-2 break-words'
                    : 'flex-1 min-w-0 text-left truncate'
                }
              >
                {name}
              </span>
            )}
            {shortcut && (
              <span style={{ fontSize: metrics.font - 1 }} className="shrink-0 opacity-60">
                {shortcut}
              </span>
            )}
            {isFingerAssigned && (
              <span
                data-testid={`toolstrip-finger-badge-${id}`}
                className="absolute right-0.5 bottom-0.5 w-1.5 h-1.5 rounded-full bg-ui-accent ring-1 ring-ui-panel"
              />
            )}
          </button>
        </div>
      );
    };

    const renderDivider = (key: string) => (
      <div
        key={key}
        className={
          bar
            ? 'self-stretch border-l border-ui-subtle mx-1 my-1'
            : labels === 'beside'
              ? 'w-full border-t border-ui-subtle my-1'
              : 'w-4 border-t border-ui-subtle my-1'
        }
      />
    );

    const menuItem = menu?.id ? itemById.get(menu.id) : undefined;
    const menuIndex = menuItem ? visibleIds.indexOf(menuItem.id) : -1;
    const closeMenu = () => setMenu(null);

    return (
      <aside
        data-testid="tool-strip"
        {...reorderProps}
        className={
          bar
            ? 'w-full h-full bg-ui-panel flex flex-wrap items-center gap-x-2 py-1 px-1 overflow-y-auto no-scrollbar'
            : fluid
              ? 'w-full h-full bg-ui-panel flex flex-col items-center py-1.5 overflow-y-auto no-scrollbar'
              : 'bg-ui-panel border-r border-ui-subtle flex flex-col items-center py-1.5 z-20 shrink-0 w-[44px]'
        }
      >
        <div
          className={
            bar
              ? 'flex flex-wrap items-center gap-0.5 min-w-0'
              : fluid
                ? 'flex flex-wrap items-center justify-center gap-0.5 w-full px-1'
                : 'flex flex-col items-center gap-0.5 w-full px-1'
          }
        >
          {visibleIds.map((id, i) => (
            <React.Fragment key={id}>
              {renderButton(itemById.get(id)!)}
              {config.dividers.includes(id) && i < visibleIds.length - 1 && renderDivider(`${id}-line`)}
            </React.Fragment>
          ))}
          {visibleIds.length === 0 && (
            <button
              type="button"
              data-testid="tool-strip-add-btn"
              onClick={(e) => setMenu({ id: null, x: e.clientX, y: e.clientY })}
              title={t('Add Tools')}
              aria-label={t('Add Tools')}
              className="w-8 h-7 rounded-ui-sm flex items-center justify-center text-ui-icon-muted hover:text-ui-primary hover:bg-ui-control-hover cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Bottom Color Swatches & Collapse Toggle */}
        <div
          className={
            bar
              ? 'flex items-center gap-1.5'
              : 'mt-auto flex flex-col items-center gap-1.5 pt-2 pb-1 w-full'
          }
        >
          {config.showColors && (
            <>
          <div className="relative w-6 h-6">
            <div
              onClick={() => toolStoreActions.swapColors()}
              title={t('Secondary: {color} (X to swap, D to reset)', { color: secondaryColor })}
              className="absolute bottom-0 right-0 w-4 h-4 rounded-ui-xs cursor-pointer ring-1 ring-ui-strong"
              style={{ backgroundColor: secondaryColor }}
            />
            <div
              onClick={() => {
                if (isTransparentColor) handleToggleTransparent();
                else toolStoreActions.swapColors();
              }}
              title={t('Primary: {color}', { color: primaryColor })}
              className={`absolute top-0 left-0 w-4 h-4 rounded-ui-xs cursor-pointer z-10 ${
                !isTransparentColor
                  ? 'ring-[1.5px] ring-ui-accent'
                  : 'opacity-70 ring-1 ring-ui-strong'
              }`}
              style={{ backgroundColor: primaryColor }}
            />
          </div>

          <div
            onClick={handleToggleTransparent}
            title={t('Transparent Ink (C)')}
            className={`w-6 h-2.5 rounded-ui-xs cursor-pointer transition-all ${
              isTransparentColor
                ? 'ring-[1.5px] ring-ui-accent'
                : 'ring-1 ring-ui-default opacity-75 hover:opacity-100'
            }`}
            style={{
              backgroundImage: 'repeating-conic-gradient(#777 0% 25%, #ccc 0% 50%)',
              backgroundSize: '4px 4px',
            }}
          />

          <button
            type="button"
            onClick={() => toolStoreActions.swapColors()}
            title={t('Swap Colors (X)')}
            className="w-7 h-6 rounded-ui-sm flex items-center justify-center text-ui-muted hover:text-ui-primary hover:bg-ui-control-hover transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-3 h-3" />
          </button>
            </>
          )}

          <button
            type="button"
            onClick={() =>
              fluid
                ? workspaceStoreActions.togglePalettesHidden()
                : uiStoreActions.toggleLeftPanelHidden()
            }
            title={fluid ? t('Hide/Show Palettes (Tab)') : isHidden ? t('Show Panel (Shift+Tab)') : t('Hide Panel (Shift+Tab)')}
            className="w-7 h-7 rounded-ui-sm flex items-center justify-center text-ui-muted hover:text-ui-primary hover:bg-ui-control-hover transition-colors cursor-pointer"
          >
            {isHidden ? (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftClose className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {menu && (
          <CustomizeMenu
            key={`${menu.id}-${menu.x}-${menu.y}`}
            anchor={menu}
            label={t('Customize Tools')}
            testId="tool-strip-menu"
            onClose={closeMenu}
            onReset={workspaceStoreActions.resetToolStrip}
            resetLabel={t('Reset Toolbar')}
          >
            {menuItem && (
              <>
                <LookEditor
                  look={config.looks[menuItem.id]}
                  defaultLabel={menuItem.name}
                  onChange={(patch) => workspaceStoreActions.setToolLook(menuItem.id, patch)}
                />
                <MenuAction
                  icon={EyeOff}
                  label={t('Hide This Button')}
                  testId="tool-strip-hide"
                  onClick={() => {
                    closeMenu();
                    workspaceStoreActions.setToolVisible(menuItem.id, false);
                    uiStoreActions.showToast(
                      t('{name} is hidden. Right-click the toolbar to bring it back.', {
                        name: config.looks[menuItem.id]?.label ?? menuItem.name,
                      })
                    );
                  }}
                />
                <MenuAction
                  icon={ChevronLeft}
                  label={t('Move Earlier')}
                  disabled={menuIndex <= 0}
                  testId="tool-strip-move-earlier"
                  onClick={() =>
                    workspaceStoreActions.moveTool(menuItem.id, visibleIds[menuIndex - 1])
                  }
                />
                <MenuAction
                  icon={ChevronRight}
                  label={t('Move Later')}
                  disabled={menuIndex >= visibleIds.length - 1}
                  testId="tool-strip-move-later"
                  onClick={() =>
                    workspaceStoreActions.moveTool(menuItem.id, visibleIds[menuIndex + 2] ?? null)
                  }
                />
                <MenuToggle
                  label={t('Line After This Button')}
                  checked={config.dividers.includes(menuItem.id)}
                  testId="tool-strip-divider"
                  onChange={(on) =>
                    workspaceStoreActions.updateToolStrip({
                      dividers: on
                        ? [...config.dividers, menuItem.id]
                        : config.dividers.filter((id) => id !== menuItem.id),
                    })
                  }
                />
                <MenuDivider />
              </>
            )}
            <MenuHeading>{t('All Tools')}</MenuHeading>
            <MenuChoice
              label={t('Button Size')}
              value={size}
              testId="tool-strip-size"
              options={[
                { value: 'compact', label: t('S') },
                { value: 'standard', label: t('M') },
                { value: 'large', label: t('L') },
                { value: 'huge', label: t('XL') },
              ]}
              onChange={(next) => workspaceStoreActions.updateToolStrip({ size: next })}
            />
            <MenuChoice
              label={t('Names')}
              value={labels}
              testId="tool-strip-labels"
              options={[
                { value: 'off', label: t('Off') },
                { value: 'below', label: t('Below') },
                { value: 'beside', label: t('Beside') },
              ]}
              onChange={(next) => workspaceStoreActions.updateToolStrip({ labels: next })}
            />
            {labels === 'beside' && (
              <MenuToggle
                label={t('Show Shortcuts')}
                checked={config.showShortcuts}
                onChange={(on) => workspaceStoreActions.updateToolStrip({ showShortcuts: on })}
              />
            )}
            <MenuToggle
              label={t('Show Colors')}
              checked={config.showColors}
              onChange={(on) => workspaceStoreActions.updateToolStrip({ showColors: on })}
            />
            <RestoreList
              items={hiddenIds.map((id) => {
                const item = itemById.get(id)!;
                return {
                  id,
                  label: config.looks[id]?.label ?? item.name,
                  icon: renderLookIcon(config.looks[id], item.icon, iconClass),
                };
              })}
              isOpen={hiddenIds.some((id) => !EXTRA_TOOL_STRIP_ITEMS.includes(id))}
              onRestore={(id) => workspaceStoreActions.setToolVisible(id, true)}
            />
          </CustomizeMenu>
        )}
      </aside>
    );
  }
);

ToolStrip.displayName = 'ToolStrip';
