import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_APPEARANCE_CONFIG,
  sanitizeAppearanceConfig,
  switchLookPreset,
} from '../../types/appearance';
import { switchDesign } from '../designs';
import { parseThemePreset, serializeThemePreset } from '../themeEngine';

describe('designs', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    });
  });

  it('comes back to the look each design had', () => {
    const mine = sanitizeAppearanceConfig({
      ...DEFAULT_APPEARANCE_CONFIG,
      accent: 'plum',
      density: 'compact',
    });
    const old = switchDesign(mine, 'old');
    expect(old).toMatchObject({
      design: 'old',
      iconPack: 'old',
      lookPreset: 'old-beige',
      density: 'compact',
    });

    const silver = switchLookPreset(old, 'old-silver');
    expect(silver).toMatchObject({ design: 'old', iconPack: 'old', lookPreset: 'old-silver' });
    expect(switchDesign(silver, 'modern')).toEqual(mine);
    expect(switchDesign(mine, 'old')).toEqual(silver);
  });

  it('has a readable accent on dark looks and leaves a picked one alone', () => {
    const old = switchDesign(DEFAULT_APPEARANCE_CONFIG, 'old');
    const dark = switchLookPreset(old, 'graphite-atelier');
    expect(dark.customAccentHex).not.toBe(old.customAccentHex);
    expect(switchLookPreset(dark, 'old-beige').customAccentHex).toBe(old.customAccentHex);
    const picked = { ...old, customAccentHex: '#aa3377' };
    expect(switchLookPreset(picked, 'graphite-atelier').customAccentHex).toBe('#aa3377');
  });

  it('keeps looks saved before there were designs', () => {
    const { design, iconPack, ...saved } = DEFAULT_APPEARANCE_CONFIG;
    expect(sanitizeAppearanceConfig(saved)).toMatchObject({ design, iconPack });
  });

  it('is part of a shared theme and rejects unknown values', () => {
    const old = switchDesign(DEFAULT_APPEARANCE_CONFIG, 'old');
    const parsed = parseThemePreset(serializeThemePreset(old));
    expect(parsed.ok && parsed.preset.appearance).toEqual(old);

    for (const field of ['design', 'iconPack']) {
      const file = JSON.parse(serializeThemePreset(old));
      file.appearance[field] = 'nope';
      expect(parseThemePreset(JSON.stringify(file)).ok).toBe(false);
    }
  });
});
