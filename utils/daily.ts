export const KOREA_TIMEZONE = 'Asia/Seoul';

function resolveDailyOverride(): string | null {
  const override = process.env.EXPO_PUBLIC_TEST_DAY;

  if (override && /^\d{8}$/.test(override)) {
    return override;
  }

  return null;
}

export function getKoreaDailyKey(date = new Date()): string {
  const override = resolveDailyOverride();
  if (override) return override;

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: KOREA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error('Failed to build Korea daily key.');
  }

  return `${year}${month}${day}`;
}
