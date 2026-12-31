import { describe, expect, it } from 'vitest';
import {
  findBookmarkFrame,
  sanitizeBookmarks,
  setBookmark,
  toggleBookmark,
} from '../animationBookmarks';
import { createDefaultAnimationTimeline, sanitizeLoadedAnimationTimeline } from '../animationEngine';
import { sanitizeAnimationTimeline } from '../collabSyncUtils';

const start = { ...createDefaultAnimationTimeline(), totalFrames: 24 };

describe('bookmarks', () => {
  it('keeps one per frame, in order, and renames it', () => {
    let tl = setBookmark(setBookmark(start, 8, 'Jump'), 3);
    tl = setBookmark(tl, 8, ' Land ');
    expect(tl.bookmarks).toEqual([
      { frame: 3, name: '' },
      { frame: 8, name: 'Land' },
    ]);
    expect(toggleBookmark({ ...tl, currentFrame: 3 }).bookmarks).toHaveLength(1);
  });

  it('finds the nearest one that is still inside of the timeline', () => {
    const tl = setBookmark(setBookmark(setBookmark(start, 2), 6), 30);
    expect(findBookmarkFrame({ ...tl, currentFrame: 4 }, 1)).toBe(6);
    expect(findBookmarkFrame({ ...tl, currentFrame: 6 }, 1)).toBeNull();
    expect(findBookmarkFrame({ ...tl, currentFrame: 6 }, -1)).toBe(2);
    expect(findBookmarkFrame({ ...tl, currentFrame: 2 }, -1)).toBeNull();
  });

  it('goes through saving and sharing, also when the last one was removed', () => {
    const tl = setBookmark(start, 5, 'Hit');
    expect(sanitizeLoadedAnimationTimeline(tl)?.bookmarks).toEqual(tl.bookmarks);
    expect(sanitizeAnimationTimeline(tl)?.bookmarks).toEqual(tl.bookmarks);
    expect(sanitizeAnimationTimeline({ ...tl, bookmarks: [] })?.bookmarks).toEqual([]);
    expect(sanitizeBookmarks([null, { frame: -1 }, { frame: 1.5 }, { frame: 4 }], 24)).toEqual([
      { frame: 4, name: '' },
    ]);
  });
});
