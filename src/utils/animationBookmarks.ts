import type { AnimationBookmark, AnimationTimeline } from '../types/editor';

export const MAX_BOOKMARK_NAME = 120;

type BookmarkTimeline = Pick<AnimationTimeline, 'bookmarks' | 'totalFrames' | 'currentFrame'>;

export function getBookmark(
  timeline: Pick<AnimationTimeline, 'bookmarks'>,
  frame: number
): AnimationBookmark | null {
  return timeline.bookmarks?.find((b) => b.frame === frame) ?? null;
}

/** Adds a bookmark or renames the one that is on the frame already */
export function setBookmark<T extends BookmarkTimeline>(timeline: T, frame: number, name = ''): T {
  const others = (timeline.bookmarks ?? []).filter((b) => b.frame !== frame);
  const added = { frame, name: name.trim().slice(0, MAX_BOOKMARK_NAME) };
  return { ...timeline, bookmarks: [...others, added].sort((a, b) => a.frame - b.frame) };
}

export function removeBookmark<T extends BookmarkTimeline>(timeline: T, frame: number): T {
  return { ...timeline, bookmarks: (timeline.bookmarks ?? []).filter((b) => b.frame !== frame) };
}

export function toggleBookmark<T extends BookmarkTimeline>(timeline: T): T {
  const { currentFrame } = timeline;
  return getBookmark(timeline, currentFrame)
    ? removeBookmark(timeline, currentFrame)
    : setBookmark(timeline, currentFrame);
}

/** Frame of the nearest bookmark before or after the playhead */
export function findBookmarkFrame(timeline: BookmarkTimeline, direction: -1 | 1): number | null {
  const { bookmarks = [], currentFrame, totalFrames } = timeline;
  const frames = bookmarks.map((b) => b.frame).filter((f) => f < totalFrames);
  return (
    (direction > 0
      ? frames.find((f) => f > currentFrame)
      : frames.filter((f) => f < currentFrame).pop()) ?? null
  );
}

/** `bookmarks` of a saved or received timeline */
export function sanitizeBookmarks(raw: unknown, maxFrames: number): AnimationBookmark[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const byFrame = new Map<number, AnimationBookmark>();
  for (const item of raw) {
    const frame = item?.frame;
    if (!Number.isInteger(frame) || frame < 0 || frame >= maxFrames || byFrame.has(frame)) continue;
    const name = typeof item.name === 'string' ? item.name.slice(0, MAX_BOOKMARK_NAME) : '';
    byFrame.set(frame, { frame, name });
  }
  return [...byFrame.values()].sort((a, b) => a.frame - b.frame);
}
