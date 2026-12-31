import { describe, expect, it } from 'vitest';
import { getToolSubTools } from '../toolModes';
import { renderRetouchPreview, type PreviewRgb } from '../retouchPreview';

const modes = getToolSubTools('retouch')
  .flatMap((group) => group.items)
  .flatMap(({ target }) => (target.tool === 'retouch' ? [target.settings.mode] : []));
const DARK: PreviewRgb = [40, 40, 50];
const LIGHT: PreviewRgb = [230, 220, 210];

describe('retouch preview', () => {
  it.each([
    [58, 20, LIGHT, DARK],
    [200, 16, DARK, LIGHT],
  ])('draws a different stroke for every mode in the given colors, %i x %i', (width, height, ink, secondary) => {
    const pictures = modes.map((mode) =>
      renderRetouchPreview(mode, { width, height, scale: 1, ink, secondary })
    );
    for (const pixels of pictures) {
      expect(pixels).toHaveLength(width * height * 4);
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] === 0) continue;
        for (let k = 0; k < 3; k++) {
          expect(pixels[i + k] >= DARK[k] && pixels[i + k] <= LIGHT[k]).toBe(true);
        }
      }
      const alphas = pixels.filter((_, i) => i % 4 === 3);
      expect([alphas[0], alphas[alphas.length - 1]]).toEqual([0, 0]);
      expect(Math.max(...alphas)).toBeGreaterThan(200);
    }
    expect(new Set(pictures.map((pixels) => pixels.join())).size).toBe(7);
  });

  it('gets lighter with Dodge and darker with Burn in both color schemes', () => {
    for (const [ink, secondary] of [[LIGHT, DARK], [DARK, LIGHT]]) {
      const redAt = (mode: 'dodge' | 'burn', x: number) =>
        renderRetouchPreview(mode, { width: 80, height: 20, scale: 1, ink, secondary })[(10 * 80 + x) * 4];
      expect(redAt('dodge', 70)).toBeGreaterThan(redAt('dodge', 10));
      expect(redAt('burn', 70)).toBeLessThan(redAt('burn', 10));
    }
  });
});
