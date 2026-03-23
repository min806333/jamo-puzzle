import { getKoreaDailyKey } from '@/utils/daily';
import { hashStringToInt } from '@/utils/hash';

export function getTodayKeySeoul(): string {
  return getKoreaDailyKey();
}

export function getTodayKeyLocal(date = new Date()): string {
  const year = date.getFullYear().toString().padStart(4, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}${month}${day}`;
}

export function hashStringFNV1a(str: string): number {
  return hashStringToInt(str);
}
