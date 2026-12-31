import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, ImagePlus, MousePointer2, Trash2, Undo2, X } from '../icons';
import { isImeComposing, useI18n } from '../i18n';
import { uiStoreActions, useSubToolGroupStore, useToolStore } from '../stores';
import {
  CursorTarget,
  brushCursorStoreActions,
  getBrushOwnCursor,
  getCursorGroupIds,
  useBrushCursorStore,
  withParentGroup,
} from '../stores/useBrushCursorStore';
import {
  BRUSH_SHAPE_CURSOR,
  BUILTIN_CURSORS,
  HIDDEN_CURSOR,
  MAX_OWN_CURSORS,
  MAX_OWN_CURSOR_SIZE,
  MIN_OWN_CURSOR_SIZE,
  OwnCursor,
  findOwnCursor,
  formatCursor,
  getCursorCss,
  getCursorImage,
  getOwnCursorShape,
  isKnownCursor,
  parseCursor,
  readCursorFile,
  resolveCursor,
} from '../utils/brushCursors';
import { getGroupDisplayLabel } from '../utils/subToolGroups';
import { ScrubSlider } from './ui/ScrubSlider';
import { SegmentedControl } from './ui/SegmentedControl';
import { ToggleSwitch } from './ui/ToggleSwitch';

type Scope = 'brush' | 'group' | 'all';

/** Small picture of a cursor for tiles and buttons. */
const CursorPicture: React.FC<{ shape: string; own: readonly OwnCursor[] }> = ({ shape, own }) => {
  if (shape === BRUSH_SHAPE_CURSOR) {
    return <span className="block w-5 h-5 rounded-full border-[1.5px] border-current" />;
  }
  if (shape === HIDDEN_CURSOR) {
    return <span className="block w-5 h-5 rounded-full border-[1.5px] border-dashed border-current opacity-40" />;
  }
  const image = getCursorImage(shape, own);
  return image ? (
    <img src={image} alt="" draggable={false} className="w-6 h-6 object-contain pointer-events-none" />
  ) : null;
};

const Tile: React.FC<{
  label: string;
  isOn: boolean;
  onClick: () => void;
  testId: string;
  children: React.ReactNode;
}> = ({ label, isOn, onClick, testId, children }) => (
  <button
    type="button"
    role="radio"
    aria-checked={isOn}
    title={label}
    data-testid={testId}
    onClick={onClick}
    className={`h-[58px] min-w-0 px-1 rounded-ui-sm border flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
      isOn
        ? 'border-ui-accent bg-ui-control-active text-ui-primary'
        : 'border-ui-subtle bg-ui-input text-ui-secondary hover:text-ui-primary hover:bg-ui-control-hover'
    }`}
  >
    <span className="h-6 flex items-center justify-center">{children}</span>
    <span className="w-full text-[10px] leading-tight text-center truncate">{label}</span>
  </button>
);

/** Click point and size of a cursor made from a picture. */
const OwnCursorEditor: React.FC<{ cursor: OwnCursor; onDelete: () => void }> = ({
  cursor,
  onDelete,
}) => {
  const { t } = useI18n();
  const movePoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const place = (v: number) => Math.max(0, Math.min(1, v));
    brushCursorStoreActions.updateOwn(cursor.id, {
      x: place((e.clientX - rect.left) / rect.width),
      y: place((e.clientY - rect.top) / rect.height),
    });
  };
  return (
    <div className="flex gap-3">
      <div
        data-testid="cursor-hotspot"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          movePoint(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons & 1) movePoint(e);
        }}
        className="relative w-24 h-24 shrink-0 rounded-ui-sm border border-ui-default bg-[#9a9a9a] cursor-crosshair touch-none"
      >
        <img
          src={cursor.image}
          alt=""
          draggable={false}
          className="w-full h-full object-contain pointer-events-none"
        />
        <span
          style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
          className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ui-accent border-2 border-white shadow-[0_0_0_1px_#000] pointer-events-none"
        />
      </div>
      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
        <p className="text-[11px] text-ui-muted leading-snug">
          {t('Click the picture where the brush should draw')}
        </p>
        <ScrubSlider
          label={t('Cursor Size')}
          value={cursor.size}
          min={MIN_OWN_CURSOR_SIZE}
          max={MAX_OWN_CURSOR_SIZE}
          step={1}
          unit="px"
          onChange={(size) => brushCursorStoreActions.updateOwn(cursor.id, { size })}
        />
        <button
          type="button"
          data-testid="cursor-delete-own"
          onClick={onDelete}
          className="self-start h-6 px-1.5 rounded-ui-sm flex items-center gap-1.5 text-[11px] text-ui-danger hover:bg-ui-danger/15 cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          {t('Delete Cursor')}
        </button>
      </div>
    </div>
  );
};

const CursorDialog: React.FC<{ target: CursorTarget }> = ({ target }) => {
  const { t, td } = useI18n();
  const prefs = useBrushCursorStore();
  const groupState = useSubToolGroupStore();
  // Read again when the settings of the brush change
  useToolStore((s) => s.brushSettings.cursor);
  const [scope, setScope] = useState<Scope>(target.kind);
  const [, setSavedCount] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const { close } = brushCursorStoreActions;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (isImeComposing(e) || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      brushCursorStoreActions.close();
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, []);

  const groupIds =
    target.kind === 'brush'
      ? getCursorGroupIds(target.presetId, groupState)
      : withParentGroup(target.groupId, groupState.groups);
  const groupName = td(getGroupDisplayLabel(groupIds[0], groupState.groups));

  const ownValue =
    scope === 'all'
      ? prefs.allBrushes
      : scope === 'group'
        ? prefs.groups[groupIds[0]]
        : target.kind === 'brush'
          ? brushCursorStoreActions.getForBrush(target.presetId)
          : undefined;
  const setValue = isKnownCursor(ownValue, prefs.own) ? ownValue : undefined;
  const inherited = resolveCursor(
    undefined,
    scope === 'brush' ? groupIds : scope === 'group' ? groupIds.slice(1) : [],
    prefs
  );
  const shown = parseCursor(setValue ?? inherited);
  const ownCursor = setValue ? findOwnCursor(shown.shape, prefs.own) : undefined;

  const change = (value: string | undefined) => {
    if (scope === 'all') brushCursorStoreActions.setForAllBrushes(value ?? BRUSH_SHAPE_CURSOR);
    else if (scope === 'group') brushCursorStoreActions.setForGroup(groupIds[0], value);
    else if (target.kind === 'brush') brushCursorStoreActions.setForBrush(target.presetId, value);
    // A brush that is not in hand is saved outside of the stores
    setSavedCount((n) => n + 1);
  };
  const pick = (shape: string) => change(formatCursor({ shape, hasOutline: shown.hasOutline || shown.shape === HIDDEN_CURSOR }));

  const addFile = async (file: File | undefined) => {
    if (!file) return;
    if (prefs.own.length >= MAX_OWN_CURSORS) {
      uiStoreActions.showToast(t('Delete a cursor first: there can be {n}', { n: MAX_OWN_CURSORS }));
      return;
    }
    try {
      const added = brushCursorStoreActions.addOwn(await readCursorFile(file));
      if (added) pick(getOwnCursorShape(added.id));
    } catch {
      uiStoreActions.showToast(t('Could not read "{name}" as a picture', { name: file.name }));
    }
  };

  const hasPicture = shown.shape !== BRUSH_SHAPE_CURSOR && shown.shape !== HIDDEN_CURSOR;
  const scopes: { value: Scope; label: string; title?: string; 'data-testid': string }[] = [
    ...(target.kind === 'brush'
      ? [{ value: 'brush' as const, label: t('This Brush'), 'data-testid': 'cursor-scope-brush' }]
      : []),
    {
      value: 'group',
      label: t('Group: {name}', { name: groupName }),
      title: groupName,
      'data-testid': 'cursor-scope-group',
    },
    { value: 'all', label: t('All Brushes'), 'data-testid': 'cursor-scope-all' },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Cursor')}
      data-testid="brush-cursor-modal"
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-ui-overlay p-4 select-none"
      onClick={close}
      onPointerDown={(e) => e.stopPropagation()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void addFile(e.dataTransfer.files[0]);
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] max-h-full flex flex-col rounded-ui-lg bg-ui-panel border border-ui-default shadow-ui-popover overflow-hidden text-xs text-ui-primary"
      >
        <div
          data-title-bar="true"
          className="h-10 px-4 shrink-0 flex items-center justify-between bg-ui-header border-b border-ui-subtle"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <MousePointer2 className="w-3.5 h-3.5 text-ui-accent shrink-0" />
            <span className="font-medium truncate">
              {t('Cursor')}: {td(target.name)}
            </span>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t('Close')}
            className="w-6 h-6 rounded-ui-sm flex items-center justify-center text-ui-muted hover:text-ui-primary hover:bg-ui-control-hover cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          <SegmentedControl<Scope>
            aria-label={t('Use This Cursor For')}
            value={scope}
            options={scopes}
            onChange={setScope}
            fullWidth
            size="md"
          />

          <div role="radiogroup" aria-label={t('Cursor')} className="grid grid-cols-5 gap-1.5">
            {scope !== 'all' && (
              <Tile
                label={
                  scope === 'brush' || groupIds.length > 1 ? t('From Group') : t('From All')
                }
                isOn={!setValue}
                onClick={() => change(undefined)}
                testId="cursor-inherit"
              >
                <Undo2 className="w-4 h-4" />
              </Tile>
            )}
            <Tile
              label={t('Brush Shape')}
              isOn={setValue !== undefined && shown.shape === BRUSH_SHAPE_CURSOR}
              onClick={() => change(BRUSH_SHAPE_CURSOR)}
              testId={`cursor-${BRUSH_SHAPE_CURSOR}`}
            >
              <CursorPicture shape={BRUSH_SHAPE_CURSOR} own={prefs.own} />
            </Tile>
            {BUILTIN_CURSORS.map(({ id, label }) => (
              <Tile
                key={id}
                label={td(label)}
                isOn={setValue !== undefined && shown.shape === id}
                onClick={() => pick(id)}
                testId={`cursor-${id}`}
              >
                <CursorPicture shape={id} own={prefs.own} />
              </Tile>
            ))}
            <Tile
              label={t('Hidden')}
              isOn={setValue !== undefined && shown.shape === HIDDEN_CURSOR}
              onClick={() => change(HIDDEN_CURSOR)}
              testId={`cursor-${HIDDEN_CURSOR}`}
            >
              <CursorPicture shape={HIDDEN_CURSOR} own={prefs.own} />
            </Tile>
            {prefs.own.map((cursor) => {
              const shape = getOwnCursorShape(cursor.id);
              return (
                <Tile
                  key={cursor.id}
                  label={cursor.name || t('My Cursor')}
                  isOn={setValue !== undefined && shown.shape === shape}
                  onClick={() => pick(shape)}
                  testId={`cursor-own-${cursor.id}`}
                >
                  <CursorPicture shape={shape} own={prefs.own} />
                </Tile>
              );
            })}
            <button
              type="button"
              data-testid="cursor-add-own"
              title={t('Add your own picture (PNG, JPG, SVG, WebP) or a Windows cursor (.cur). You can also drop the file here')}
              onClick={() => fileRef.current?.click()}
              className="h-[58px] min-w-0 px-1 rounded-ui-sm border border-dashed border-ui-strong flex flex-col items-center justify-center gap-1 text-ui-accent hover:bg-ui-control-hover cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              <span className="w-full text-[10px] leading-tight text-center truncate">
                {t('Add Yours')}
              </span>
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,.cur,.ico"
            className="hidden"
            onChange={(e) => {
              void addFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          {ownCursor && (
            <OwnCursorEditor
              cursor={ownCursor}
              onDelete={() => {
                brushCursorStoreActions.deleteOwn(ownCursor.id);
                setSavedCount((n) => n + 1);
              }}
            />
          )}

          {setValue && hasPicture && (
            <ToggleSwitch
              size="sm"
              data-testid="cursor-outline-toggle"
              label={t('Show brush size around the cursor')}
              checked={shown.hasOutline}
              onChange={(hasOutline) => change(formatCursor({ shape: shown.shape, hasOutline }))}
            />
          )}

          <div
            data-testid="cursor-try-area"
            style={{ cursor: getCursorCss(shown.shape, prefs.own) }}
            className="group relative h-20 rounded-ui-sm border border-ui-subtle overflow-hidden flex bg-white"
            onPointerMove={(e) => {
              const ring = e.currentTarget.lastElementChild as HTMLElement;
              const rect = e.currentTarget.getBoundingClientRect();
              ring.style.left = `${e.clientX - rect.left}px`;
              ring.style.top = `${e.clientY - rect.top}px`;
            }}
          >
            <span className="flex-1 bg-white" />
            <span className="flex-1 bg-[#8a8a8a]" />
            <span className="flex-1 bg-[#1c1c1c]" />
            <span className="absolute inset-x-0 bottom-1.5 text-center text-[10px] text-white [text-shadow:0_0_3px_#000,0_0_2px_#000] pointer-events-none">
              {t('Move the pointer here to try it')}
            </span>
            <span
              className={`absolute w-10 h-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow-[0_0_0_1px_#000] pointer-events-none ${
                shown.hasOutline ? 'hidden group-hover:block' : 'hidden'
              }`}
            />
          </div>
        </div>

        <div className="px-4 py-2.5 shrink-0 flex justify-end border-t border-ui-subtle">
          <button
            type="button"
            data-testid="cursor-done"
            onClick={close}
            className="h-7 px-4 rounded-ui-sm bg-ui-accent text-ui-accent-contrast font-medium hover:opacity-90 cursor-pointer"
          >
            {t('Done')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

/** The window that picks cursors for a brush, its group, or all brushes. */
export const BrushCursorModal: React.FC = () => {
  const target = useBrushCursorStore((s) => s.target);
  if (!target) return null;
  return (
    <CursorDialog
      key={target.kind === 'brush' ? target.presetId : target.groupId}
      target={target}
    />
  );
};

/** Shows the cursor of the brush in hand and opens the window to change it. */
export const BrushCursorButton: React.FC = () => {
  const { t, td } = useI18n();
  const settings = useToolStore((s) => s.brushSettings);
  const presetId = settings.preset ?? '';
  const prefs = useBrushCursorStore();
  const groupState = useSubToolGroupStore();
  const { shape } = parseCursor(
    resolveCursor(
      getBrushOwnCursor(settings),
      getCursorGroupIds(presetId, groupState),
      prefs
    )
  );
  const ownCursor = findOwnCursor(shape, prefs.own);
  const label =
    shape === BRUSH_SHAPE_CURSOR
      ? t('Brush Shape')
      : shape === HIDDEN_CURSOR
        ? t('Hidden')
        : ownCursor
          ? ownCursor.name || t('My Cursor')
          : td(BUILTIN_CURSORS.find((c) => c.id === shape)?.label ?? '');
  return (
    <button
      type="button"
      data-testid="brush-cursor-button"
      title={t('Choose the cursor of this brush, its group, or all brushes')}
      onClick={() =>
        brushCursorStoreActions.open({
          kind: 'brush',
          presetId,
          name: settings.brushName || t('This Brush'),
        })
      }
      className="w-full h-7 flex items-center gap-1.5 text-[10.5px] text-ui-secondary hover:text-ui-primary cursor-pointer"
    >
      <span className="flex-1 min-w-0 text-left truncate">{t('Cursor')}</span>
      <span className="h-6 max-w-[65%] pl-1 pr-1.5 rounded-ui-sm bg-ui-input border border-ui-subtle flex items-center gap-1.5">
        <span className="w-4 h-4 shrink-0 flex items-center justify-center [&>*]:max-w-4 [&>*]:max-h-4">
          <CursorPicture shape={shape} own={prefs.own} />
        </span>
        <span className="min-w-0 truncate">{label}</span>
        <ChevronRight className="w-3 h-3 shrink-0 text-ui-muted" />
      </span>
    </button>
  );
};
