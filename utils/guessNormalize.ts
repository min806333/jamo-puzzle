import { IS_EN_APP } from '@/lib/appLocale';
import { normalizeEnglishGuess } from '@/utils/english';
import { normalizeGuess as normalizeKoGuess, type JamoSlotType } from '@/utils/jamoNormalize';

export function normalizeGameGuess(
  input: string,
  options?: { cols?: number; slotTypes?: readonly JamoSlotType[] }
): string {
  if (IS_EN_APP) return normalizeEnglishGuess(input, options?.cols);
  return normalizeKoGuess(input, options);
}
