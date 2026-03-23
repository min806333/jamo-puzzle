export function hashStringToInt(value: string): number {
  let hash = 0x811c9dc5;

  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash >>> 0;
}

export function pickDailyIndex(seed: string, length: number): number {
  if (!Number.isInteger(length) || length <= 0) {
    throw new RangeError('pickDailyIndex length must be a positive integer.');
  }

  return hashStringToInt(seed) % length;
}
