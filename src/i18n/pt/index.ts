import { TranslationDictionary } from '../types';
import { PT_COMMON } from './common';
import { PT_MENU } from './menu';
import { PT_WORKSPACE } from './workspace';
import { PT_BRUSHES } from './brushes';
import { PT_LAYERS } from './layers';
import { PT_COLOR } from './color';
import { PT_MANGA_AND_3D } from './mangaAnd3d';
import { PT_SETTINGS } from './settings';

export const PT_DICTIONARY_DOMAINS: Readonly<Record<string, TranslationDictionary>> = {
  common: PT_COMMON,
  menu: PT_MENU,
  workspace: PT_WORKSPACE,
  brushes: PT_BRUSHES,
  layers: PT_LAYERS,
  color: PT_COLOR,
  mangaAnd3d: PT_MANGA_AND_3D,
  settings: PT_SETTINGS,
};

export const PT_DICTIONARY: TranslationDictionary = Object.assign(
  Object.create(null) as TranslationDictionary,
  PT_COMMON,
  PT_MENU,
  PT_WORKSPACE,
  PT_BRUSHES,
  PT_LAYERS,
  PT_COLOR,
  PT_MANGA_AND_3D,
  PT_SETTINGS
);

export {
  PT_COMMON,
  PT_MENU,
  PT_WORKSPACE,
  PT_BRUSHES,
  PT_LAYERS,
  PT_COLOR,
  PT_MANGA_AND_3D,
  PT_SETTINGS,
};
