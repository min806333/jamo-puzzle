export type JudgeState = 'correct' | 'present' | 'absent';

/**
 * Judge a guess jamo array against answer jamo array.
 * Rules:
 * 1) Mark exact-position matches as "correct" first.
 * 2) For remaining slots, mark "present" only if the jamo exists in remaining answer counts.
 * 3) Otherwise mark "absent".
 */
export function judgeJamo(guess: string[], answer: string[]): JudgeState[] {
  const length = guess.length;
  const result: JudgeState[] = Array.from({ length }, () => 'absent');
  const remaining = new Map<string, number>();

  for (let i = 0; i < length; i += 1) {
    if (guess[i] === answer[i]) {
      result[i] = 'correct';
    } else {
      const ch = answer[i];
      remaining.set(ch, (remaining.get(ch) ?? 0) + 1);
    }
  }

  for (let i = 0; i < length; i += 1) {
    if (result[i] === 'correct') continue;

    const ch = guess[i];
    const count = remaining.get(ch) ?? 0;

    if (count > 0) {
      result[i] = 'present';
      remaining.set(ch, count - 1);
    }
  }

  return result;
}
