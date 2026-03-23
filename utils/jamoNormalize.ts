import { normalizeKo } from '@/utils/text';

export type JamoSlotType = 'cho' | 'jung' | 'jong';

const CHOSEONG_COMPAT: Record<number, string> = {
  0x1100: '\u3131',
  0x1101: '\u3132',
  0x1102: '\u3134',
  0x1103: '\u3137',
  0x1104: '\u3138',
  0x1105: '\u3139',
  0x1106: '\u3141',
  0x1107: '\u3142',
  0x1108: '\u3143',
  0x1109: '\u3145',
  0x110a: '\u3146',
  0x110b: '\u3147',
  0x110c: '\u3148',
  0x110d: '\u3149',
  0x110e: '\u314a',
  0x110f: '\u314b',
  0x1110: '\u314c',
  0x1111: '\u314d',
  0x1112: '\u314e',
};

const JUNGSEONG_COMPAT: Record<number, string> = {
  0x1161: '\u314f',
  0x1162: '\u3150',
  0x1163: '\u3151',
  0x1164: '\u3152',
  0x1165: '\u3153',
  0x1166: '\u3154',
  0x1167: '\u3155',
  0x1168: '\u3156',
  0x1169: '\u3157',
  0x116a: '\u3158',
  0x116b: '\u3159',
  0x116c: '\u315a',
  0x116d: '\u315b',
  0x116e: '\u315c',
  0x116f: '\u315d',
  0x1170: '\u315e',
  0x1171: '\u315f',
  0x1172: '\u3160',
  0x1173: '\u3161',
  0x1174: '\u3162',
  0x1175: '\u3163',
};

const JONGSEONG_COMPAT: Record<number, string> = {
  0x11a8: '\u3131',
  0x11a9: '\u3132',
  0x11aa: '\u3133',
  0x11ab: '\u3134',
  0x11ac: '\u3135',
  0x11ad: '\u3136',
  0x11ae: '\u3137',
  0x11af: '\u3139',
  0x11b0: '\u313a',
  0x11b1: '\u313b',
  0x11b2: '\u313c',
  0x11b3: '\u313d',
  0x11b4: '\u313e',
  0x11b5: '\u313f',
  0x11b6: '\u3140',
  0x11b7: '\u3141',
  0x11b8: '\u3142',
  0x11b9: '\u3144',
  0x11ba: '\u3145',
  0x11bb: '\u3146',
  0x11bc: '\u3147',
  0x11bd: '\u3148',
  0x11be: '\u314a',
  0x11bf: '\u314b',
  0x11c0: '\u314c',
  0x11c1: '\u314d',
  0x11c2: '\u314e',
};

const CONSONANT_COMPAT = new Set([
  '\u3131',
  '\u3132',
  '\u3133',
  '\u3134',
  '\u3135',
  '\u3136',
  '\u3137',
  '\u3138',
  '\u3139',
  '\u313a',
  '\u313b',
  '\u313c',
  '\u313d',
  '\u313e',
  '\u313f',
  '\u3140',
  '\u3141',
  '\u3142',
  '\u3143',
  '\u3144',
  '\u3145',
  '\u3146',
  '\u3147',
  '\u3148',
  '\u3149',
  '\u314a',
  '\u314b',
  '\u314c',
  '\u314d',
  '\u314e',
]);

const VOWEL_COMPAT = new Set([
  '\u314f',
  '\u3150',
  '\u3151',
  '\u3152',
  '\u3153',
  '\u3154',
  '\u3155',
  '\u3156',
  '\u3157',
  '\u3158',
  '\u3159',
  '\u315a',
  '\u315b',
  '\u315c',
  '\u315d',
  '\u315e',
  '\u315f',
  '\u3160',
  '\u3161',
  '\u3162',
  '\u3163',
]);

function mapCompat(cp: number): string | null {
  if (cp >= 0x3130 && cp <= 0x318f) return String.fromCodePoint(cp);
  return CHOSEONG_COMPAT[cp] ?? JUNGSEONG_COMPAT[cp] ?? JONGSEONG_COMPAT[cp] ?? null;
}

function slotAccepts(slotType: JamoSlotType, ch: string): boolean {
  if (slotType === 'jung') return isVowelCompat(ch);
  return isConsonantCompat(ch);
}

export function isCompatJamoChar(ch: string): boolean {
  if (Array.from(ch).length !== 1) return false;
  const cp = ch.codePointAt(0);
  return typeof cp === 'number' && cp >= 0x3130 && cp <= 0x318f;
}

export function isConsonantCompat(ch: string): boolean {
  return CONSONANT_COMPAT.has(ch);
}

export function isVowelCompat(ch: string): boolean {
  return VOWEL_COMPAT.has(ch);
}

export function toCompat(input: string): string {
  if (!input) return '';
  const normalized = normalizeKo(input);
  const out: string[] = [];
  for (const ch of normalized) {
    const cp = ch.codePointAt(0);
    if (typeof cp !== 'number') continue;
    out.push(mapCompat(cp) ?? ch);
  }
  return out.join('');
}

export function normalizeGuess(
  input: string,
  options?: { cols?: number; slotTypes?: readonly JamoSlotType[] }
): string {
  const cols = options?.cols;
  const chars = Array.from(toCompat(input));
  if (typeof cols === 'number' && chars.length !== cols) return '';
  const length = typeof cols === 'number' ? cols : chars.length;

  for (let i = 0; i < length; i += 1) {
    const ch = chars[i];
    if (!isCompatJamoChar(ch) || (!isConsonantCompat(ch) && !isVowelCompat(ch))) return '';
    const slotType = options?.slotTypes?.[i];
    if (slotType && !slotAccepts(slotType, ch)) return '';
  }

  return chars.join('');
}
