// @ts-expect-error node built-in available in vitest runtime without @types/node
import { readdirSync, readFileSync } from 'node:fs';
// @ts-expect-error node built-in available in vitest runtime without @types/node
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import * as Icons from '..';
import { setIconPack } from '../iconPack';
import { OLD_ART, PALETTE } from '../oldArt';

interface Entry {
  name: string;
  isDirectory(): boolean;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry: Entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('icon packs', () => {
  afterEach(() => setIconPack('line'));

  it('has old artwork for every icon', () => {
    expect(Object.keys(Icons).filter((name) => !OLD_ART[name])).toEqual([]);
  });

  it('has only well formed artwork', () => {
    for (const [name, art] of Object.entries(OLD_ART)) {
      for (const shape of art.split('|')) {
        expect(shape, name).toMatch(/^[a-zA-Z-]{2}[\d.]*:(M|@[\d. ]+$|#[\d. ]+$)/);
        expect(PALETTE[shape[0]], `${name}: ${shape}`).toBeDefined();
        expect(PALETTE[shape[1]], `${name}: ${shape}`).toBeDefined();
        const [x, y] = [geometryCount(shape, '@'), geometryCount(shape, '#')];
        if (x) expect(x, name).toBe(3);
        if (y) expect([4, 5], name).toContain(y);
      }
    }
  });

  it('is the only way icons get into the interface', () => {
    const direct = sourceFiles('src').filter(
      (path) =>
        !/[\\/]icons[\\/]/.test(path) && /from\s+['"]lucide-react['"]/.test(readFileSync(path, 'utf8'))
    );
    expect(direct).toEqual([]);
  });

  it('follows the active pack and lets a preview pick its own', () => {
    expect(renderToStaticMarkup(<Icons.Eraser className="w-4" />)).toContain('lucide');
    expect(renderToStaticMarkup(<Icons.Eraser pack="old" />)).toContain('data-icon-pack="old"');
    setIconPack('old-gray');
    const old = renderToStaticMarkup(<Icons.Eraser className="w-4" />);
    expect(old).toContain('data-icon-pack="old-gray"');
    expect(old).toContain('w-4');
    expect(renderToStaticMarkup(<Icons.Eraser pack="line" />)).toContain('lucide');
  });

  it('shows whether a star is on', () => {
    const off = renderToStaticMarkup(<Icons.Star pack="old" fill="none" />);
    const on = renderToStaticMarkup(<Icons.Star pack="old" fill="currentColor" />);
    expect(off).toContain('data-off');
    expect(on).not.toContain('data-off');
  });
});

function geometryCount(shape: string, kind: string): number {
  const geometry = shape.slice(shape.indexOf(':') + 1);
  return geometry[0] === kind ? geometry.slice(1).trim().split(/\s+/).length : 0;
}
