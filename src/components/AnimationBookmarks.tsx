import React, { useEffect, useRef } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, Trash2 } from '../icons';
import { isImeComposing, useI18n } from '../i18n';
import type { AnimationTimeline } from '../types/editor';
import { MAX_BOOKMARK_NAME, findBookmarkFrame, getBookmark } from '../utils/animationBookmarks';

/** Longest name shown on the ruler, px */
const MAX_FLAG_WIDTH = 160;

const buttonCls =
  'p-1 rounded-ui-xs transition-colors cursor-pointer hover:bg-ui-control-hover disabled:opacity-35 disabled:cursor-not-allowed';

interface BookmarkButtonsProps {
  timeline: AnimationTimeline;
  onToggle: () => void;
  onSeek: (frame: number) => void;
}

/** Bookmarks the current frame, and jumps between bookmarks once there are any */
export const BookmarkButtons: React.FC<BookmarkButtonsProps> = ({ timeline, onToggle, onSeek }) => {
  const { t } = useI18n();
  const isMarked = getBookmark(timeline, timeline.currentFrame) !== null;
  const hasBookmarks = Boolean(timeline.bookmarks?.length);
  const renderJump = (direction: -1 | 1) => {
    const frame = findBookmarkFrame(timeline, direction);
    const label = direction < 0 ? t('Previous Bookmark') : t('Next Bookmark');
    const Icon = direction < 0 ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        data-testid={`animation-bookmark-${direction < 0 ? 'previous' : 'next'}`}
        aria-label={label}
        title={label}
        disabled={frame === null}
        onClick={() => frame !== null && onSeek(frame)}
        className={`${buttonCls} text-ui-icon-muted hover:text-ui-primary`}
      >
        <Icon className="w-3 h-3" />
      </button>
    );
  };
  const label = isMarked ? t('Remove Bookmark') : t('Add Bookmark');
  return (
    <div className="flex items-center">
      {hasBookmarks && renderJump(-1)}
      <button
        type="button"
        data-testid="animation-bookmark-toggle"
        aria-pressed={isMarked}
        aria-label={label}
        title={label}
        onClick={onToggle}
        className={`${buttonCls} ${
          isMarked ? 'text-ui-accent' : 'text-ui-icon-muted hover:text-ui-primary'
        }`}
      >
        <Bookmark className="w-3.5 h-3.5" />
      </button>
      {hasBookmarks && renderJump(1)}
    </div>
  );
};

interface BookmarkFlagsProps {
  timeline: AnimationTimeline;
  frameWidth: number;
  firstVisibleFrame: number;
  lastVisibleFrame: number;
}

/** Bookmarks on the frame ruler. Pointer events go on to the ruler. */
export const BookmarkFlags: React.FC<BookmarkFlagsProps> = ({
  timeline,
  frameWidth,
  firstVisibleFrame,
  lastVisibleFrame,
}) => {
  const { bookmarks = [], totalFrames } = timeline;
  return (
    <>
      {bookmarks.map(({ frame, name }, index) => {
        if (frame < firstVisibleFrame || frame >= lastVisibleFrame) return null;
        const end = Math.min(totalFrames, bookmarks[index + 1]?.frame ?? totalFrames);
        const room = (end - frame) * frameWidth - 1;
        const width = Math.max(4, frameWidth - 1);
        const maxWidth = name ? Math.max(width, Math.min(MAX_FLAG_WIDTH, room)) : width;
        return (
          <div
            key={frame}
            data-testid={`animation-bookmark-${frame}`}
            title={name || undefined}
            style={{ left: `${(frame / totalFrames) * 100}%`, minWidth: width, maxWidth }}
            className="absolute inset-y-0.5 z-[1] flex items-center justify-center rounded-ui-xs overflow-hidden bg-ui-accent text-ui-accent-contrast text-[9px] leading-none select-none"
          >
            {maxWidth >= 16 && (
              <span className="px-0.5 truncate">{name ? `${frame + 1} ${name}` : frame + 1}</span>
            )}
          </div>
        );
      })}
    </>
  );
};

interface BookmarkEditorProps {
  /** `null` for a bookmark that isn't there yet */
  name: string | null;
  style: React.CSSProperties;
  onSave: (name: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Names a bookmark. A click outside keeps what was typed, Escape doesn't. */
export const BookmarkEditor: React.FC<BookmarkEditorProps> = ({
  name,
  style,
  onSave,
  onDelete,
  onClose,
}) => {
  const { t } = useI18n();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const finish = (isConfirmed: boolean) => {
    const next = inputRef.current?.value.trim() ?? '';
    // A click outside of an empty box doesn't leave a bookmark behind
    if (next !== name && (isConfirmed || next || name !== null)) onSave(next);
    onClose();
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select?.();
    const handleOutside = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) finishRef.current(false);
    };
    window.addEventListener('pointerdown', handleOutside, true);
    return () => window.removeEventListener('pointerdown', handleOutside, true);
  }, []);

  return (
    <div
      ref={boxRef}
      data-native-occluder="true"
      style={style}
      className="absolute w-56 flex items-center gap-1 bg-ui-elevated border border-ui-default rounded-ui-md p-1.5 shadow-ui-popover z-50"
    >
      <input
        ref={inputRef}
        type="text"
        data-testid="animation-bookmark-name"
        aria-label={t('Bookmark name')}
        placeholder={t('Bookmark name')}
        defaultValue={name ?? ''}
        maxLength={MAX_BOOKMARK_NAME}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (isImeComposing(e)) return;
          if (e.key === 'Enter') finish(true);
          else if (e.key === 'Escape') onClose();
        }}
        className="flex-1 min-w-0 bg-ui-input border border-ui-subtle rounded-ui-sm px-2 py-1 text-[11px] text-ui-primary outline-none focus:border-ui-accent-border"
      />
      {name !== null && (
        <button
          type="button"
          data-testid="animation-bookmark-delete"
          aria-label={t('Remove Bookmark')}
          title={t('Remove Bookmark')}
          onClick={onDelete}
          className="p-1 rounded-ui-xs text-ui-icon-muted hover:text-ui-danger hover:bg-ui-danger/15 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
