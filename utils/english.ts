export function normalizeEnglishWord(input: string): string {
  return Array.from(input.toUpperCase())
    .filter((char) => /[A-Z]/.test(char))
    .join('');
}

export function tokenizeEnglishWord(input: string): string[] {
  return Array.from(normalizeEnglishWord(input));
}

export function isEnglishLetter(char: string): boolean {
  return /^[A-Z]$/.test(char.toUpperCase());
}

export function normalizeEnglishGuess(input: string, cols?: number): string {
  const normalized = normalizeEnglishWord(input);
  if (typeof cols === 'number' && normalized.length !== cols) return '';
  return normalized;
}
