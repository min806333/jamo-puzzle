const JAMO_COMPOSE_TABLE: Record<string, string> = {
  '\u3131+\u3131': '\u3132',
  '\u3137+\u3137': '\u3138',
  '\u3142+\u3142': '\u3143',
  '\u3145+\u3145': '\u3146',
  '\u3148+\u3148': '\u3149',
  '\u314f+\u3163': '\u3150',
  '\u3153+\u3163': '\u3154',
  '\u3151+\u3163': '\u3152',
  '\u3155+\u3163': '\u3156',
  '\u3157+\u314f': '\u3158',
  '\u3158+\u3163': '\u3159',
  '\u3157+\u3150': '\u3159',
  '\u3157+\u3163': '\u315a',
  '\u315c+\u3153': '\u315d',
  '\u315d+\u3163': '\u315e',
  '\u315c+\u3154': '\u315e',
  '\u315c+\u3163': '\u315f',
  '\u3161+\u3163': '\u3162',
};

export function composeJamo(prev: string, next: string): string | null {
  if (!prev || !next) return null;
  return JAMO_COMPOSE_TABLE[`${prev}+${next}`] ?? null;
}
