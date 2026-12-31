import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronRight, Plus, RotateCcw, Undo2 } from '../../icons';
import type { LucideIcon } from '../../icons';
import type { ItemLook } from '../../types/workspace';
import { isImeComposing, useI18n } from '../../i18n';
import { useWorkspaceStore, workspaceStoreActions } from '../../stores';
import { positionContextMenu } from '../../utils/contextMenuPosition';
import { MAX_LOOK_LABEL_LENGTH, UI_TINTS } from '../../utils/interfaceCustomization';
import { ICON_CHOICES, getTintColor } from './iconRegistry';

export interface MenuAnchor {
  x: number;
  y: number;
}

export interface CustomizeMenuProps {
  anchor: MenuAnchor;
  label: string;
  testId: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Puts the whole panel back to how it came */
  onReset?: () => void;
  resetLabel?: string;
}

/** The menu that a right click or long press opens on a panel or one of its buttons. */
export const CustomizeMenu: React.FC<CustomizeMenuProps> = ({
  anchor,
  label,
  testId,
  onClose,
  children,
  onReset,
  resetLabel,
}) => {
  const { t } = useI18n();
  const canUndo = useWorkspaceStore((s) => s.canUndoInterface);
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const { x, y } = anchor;

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const place = () => positionContextMenu(menu, x, y);
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(menu);
    return () => observer.disconnect();
  }, [x, y]);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const handlePointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onCloseRef.current();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isImeComposing(e) || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
    };
    const handleBlur = () => onCloseRef.current();
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return createPortal(
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      aria-label={label}
      data-testid={testId}
      data-native-occluder="true"
      onPointerDown={stop}
      onClick={stop}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      style={{ left: x, top: y, zIndex: 1000 }}
      className="fixed w-[232px] overflow-y-auto rounded-ui-md bg-ui-elevated border border-ui-default shadow-ui-popover p-1 text-[11px] text-ui-primary select-none outline-none"
    >
      {children}
      {(canUndo || onReset) && <MenuDivider />}
      {canUndo && (
        <MenuAction
          icon={Undo2}
          label={t('Undo Interface Change')}
          testId="customize-undo"
          onClick={() => {
            onClose();
            workspaceStoreActions.undoInterfaceChange();
          }}
        />
      )}
      {onReset && (
        <MenuAction
          icon={RotateCcw}
          label={resetLabel ?? t('Reset to Default')}
          testId="customize-reset"
          onClick={() => {
            onClose();
            onReset();
          }}
        />
      )}
    </div>,
    document.body
  );
};

export const MenuDivider: React.FC = () => <div className="my-1 border-t border-ui-subtle" />;

export const MenuHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="px-2 pt-1 pb-0.5 text-[10px] text-ui-muted truncate">{children}</div>
);

export const MenuAction: React.FC<{
  icon?: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  testId?: string;
}> = ({ icon: Icon, label, onClick, disabled, danger, testId }) => (
  <button
    type="button"
    role="menuitem"
    disabled={disabled}
    data-testid={testId}
    onClick={onClick}
    className={`w-full flex items-center gap-2 text-left px-2 py-1 rounded-ui-xs transition-colors disabled:opacity-35 ${
      danger ? 'text-ui-danger' : 'text-ui-secondary hover:text-ui-primary'
    } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-ui-control-hover'}`}
  >
    {Icon ? <Icon className="w-3 h-3 shrink-0" /> : <span className="w-3 shrink-0" />}
    <span className="min-w-0 truncate">{label}</span>
  </button>
);

export const MenuToggle: React.FC<{
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  icon?: React.ReactNode;
  testId?: string;
}> = ({ label, checked, onChange, icon, testId }) => (
  <button
    type="button"
    role="menuitemcheckbox"
    aria-checked={checked}
    data-testid={testId}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center gap-2 text-left px-2 py-1 rounded-ui-xs text-ui-secondary hover:text-ui-primary hover:bg-ui-control-hover cursor-pointer transition-colors"
  >
    <Check className={`w-3 h-3 shrink-0 text-ui-accent ${checked ? '' : 'invisible'}`} />
    {icon}
    <span className="min-w-0 truncate">{label}</span>
  </button>
);

/** A row of choices of which one is on. */
export function MenuChoice<T extends string>({
  label,
  value,
  options,
  onChange,
  testId,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  testId?: string;
}): React.ReactElement {
  return (
    <div role="group" aria-label={label} className="px-2 py-1">
      <div className="pb-1 text-[10px] text-ui-muted">{label}</div>
      <div className="flex rounded-ui-sm bg-ui-input border border-ui-subtle p-0.5 gap-0.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="menuitemradio"
            aria-checked={option.value === value}
            data-testid={testId && `${testId}-${option.value}`}
            onClick={() => onChange(option.value)}
            title={option.label}
            className={`flex-1 min-w-0 px-1 h-5 rounded-ui-xs text-[10px] truncate cursor-pointer transition-colors ${
              option.value === value
                ? 'bg-ui-control-active text-ui-primary'
                : 'text-ui-muted hover:text-ui-primary hover:bg-ui-control-hover'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Name, icon, and icon color of one button. */
export const LookEditor: React.FC<{
  look: ItemLook | undefined;
  defaultLabel: string;
  onChange: (patch: ItemLook) => void;
  /** Leaves out icon and color for buttons that show something else, such as a color */
  nameOnly?: boolean;
}> = ({ look, defaultLabel, onChange, nameOnly = false }) => {
  const { t } = useI18n();
  const [draft, setDraft] = useState(look?.label ?? '');
  const [isPickingIcon, setIsPickingIcon] = useState(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const commitRef = useRef<() => void>(() => {});
  commitRef.current = () => {
    const label = draftRef.current.trim();
    if (label !== (look?.label ?? '')) onChange({ label });
  };
  // Closing the menu with a click elsewhere keeps the typed name
  useEffect(() => () => commitRef.current(), []);

  return (
    <div className="px-2 py-1 space-y-1.5">
      <input
        type="text"
        data-testid="customize-name-input"
        value={draft}
        maxLength={MAX_LOOK_LABEL_LENGTH}
        placeholder={defaultLabel}
        aria-label={t('Name')}
        title={t('Name')}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commitRef.current()}
        onKeyDown={(e) => {
          if (isImeComposing(e)) return;
          e.stopPropagation();
          if (e.key === 'Enter') commitRef.current();
        }}
        className="w-full h-6 px-1.5 rounded-ui-xs bg-ui-input border border-ui-subtle focus:border-ui-accent-border text-[11px] text-ui-primary placeholder:text-ui-muted outline-none"
      />
      {!nameOnly && (
        <>
          <div role="group" aria-label={t('Icon Color')} className="flex items-center justify-between">
            <button
              type="button"
              data-testid="customize-tint-none"
              aria-pressed={!look?.tint}
              title={t('No Color')}
              aria-label={t('No Color')}
              onClick={() => onChange({ tint: undefined })}
              className={`w-[18px] h-[18px] rounded-full border border-ui-strong bg-ui-control cursor-pointer ${
                look?.tint ? '' : 'ring-[1.5px] ring-ui-accent'
              }`}
            />
            {UI_TINTS.map((tint) => (
              <button
                key={tint}
                type="button"
                data-testid={`customize-tint-${tint}`}
                aria-pressed={look?.tint === tint}
                title={t('Icon Color')}
                aria-label={`${t('Icon Color')} ${tint}`}
                onClick={() => onChange({ tint })}
                style={{ backgroundColor: getTintColor(tint) }}
                className={`w-[18px] h-[18px] rounded-full cursor-pointer ${
                  look?.tint === tint ? 'ring-[1.5px] ring-ui-accent' : ''
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            data-testid="customize-icon-toggle"
            aria-expanded={isPickingIcon}
            onClick={() => setIsPickingIcon((v) => !v)}
            className="w-full h-6 flex items-center gap-1 text-ui-secondary hover:text-ui-primary cursor-pointer"
          >
            {isPickingIcon ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            <span>{t('Change Icon')}</span>
          </button>
          {isPickingIcon && (
            <div className="grid grid-cols-8 gap-0.5 max-h-40 overflow-y-auto">
              <button
                type="button"
                data-testid="customize-icon-default"
                title={t('Default Icon')}
                aria-label={t('Default Icon')}
                aria-pressed={!look?.icon}
                onClick={() => onChange({ icon: undefined })}
                className="h-6 rounded-ui-xs flex items-center justify-center text-ui-muted hover:text-ui-primary hover:bg-ui-control-hover cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              {Object.entries(ICON_CHOICES).map(([id, Icon]) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`customize-icon-${id}`}
                  aria-label={id}
                  aria-pressed={look?.icon === id}
                  onClick={() => onChange({ icon: id })}
                  className={`h-6 rounded-ui-xs flex items-center justify-center cursor-pointer ${
                    look?.icon === id
                      ? 'bg-ui-control-active text-ui-accent'
                      : 'text-ui-icon-muted hover:text-ui-primary hover:bg-ui-control-hover'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

/** Buttons that are not shown now. A click brings one back. */
export const RestoreList: React.FC<{
  items: readonly { id: string; label: string; icon: React.ReactNode }[];
  onRestore: (id: string) => void;
  /** Opens with the list unfolded */
  isOpen?: boolean;
}> = ({ items, onRestore, isOpen = false }) => {
  const { t } = useI18n();
  const [isExpanded, setIsExpanded] = useState(isOpen);
  if (items.length === 0) return null;
  return (
    <div>
      <button
        type="button"
        data-testid="customize-restore-toggle"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((v) => !v)}
        className="w-full flex items-center gap-2 px-2 py-1 rounded-ui-xs text-ui-secondary hover:text-ui-primary hover:bg-ui-control-hover cursor-pointer"
      >
        {isExpanded ? (
          <ChevronDown className="w-3 h-3 shrink-0" />
        ) : (
          <ChevronRight className="w-3 h-3 shrink-0" />
        )}
        <span>{t('Add Hidden Buttons ({count})', { count: items.length })}</span>
      </button>
      {isExpanded && (
        <div className="max-h-44 overflow-y-auto">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              data-testid={`customize-restore-${item.id}`}
              onClick={() => onRestore(item.id)}
              className="w-full flex items-center gap-2 pl-4 pr-2 py-1 rounded-ui-xs text-left text-ui-secondary hover:text-ui-primary hover:bg-ui-control-hover cursor-pointer"
            >
              <span className="w-3.5 h-3.5 shrink-0 flex items-center justify-center [&_svg]:w-3.5! [&_svg]:h-3.5!">
                {item.icon}
              </span>
              <span className="flex-1 min-w-0 truncate">{item.label}</span>
              <Plus className="w-3 h-3 shrink-0 text-ui-icon-muted" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
