import { IS_EN_APP } from '@/lib/appLocale';

import * as EN from '@/lib/puzzle/game.en';
import * as KO from '@/lib/puzzle/game.ko';

type GameModule = typeof KO;

const GAME_IMPL: GameModule = (IS_EN_APP ? (EN as unknown as GameModule) : KO) as GameModule;

export type CategoryMeta = KO.CategoryMeta;
export type DailyPuzzleMeta = KO.DailyPuzzleMeta;

export const buildPuzzleMetaFromEntry = GAME_IMPL.buildPuzzleMetaFromEntry;
export const getCategoryMeta = GAME_IMPL.getCategoryMeta;
export const getCategoryLabel = GAME_IMPL.getCategoryLabel;
export const getDailyPuzzleMap = GAME_IMPL.getDailyPuzzleMap;
export const getDailyPuzzleBySlug = GAME_IMPL.getDailyPuzzleBySlug;
export const getDailyPuzzleBySlugAndQuestion = GAME_IMPL.getDailyPuzzleBySlugAndQuestion;
