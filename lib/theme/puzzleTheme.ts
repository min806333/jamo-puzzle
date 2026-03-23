import { useAppTheme } from '@/components/providers/theme-provider';

export type AppScheme = 'light' | 'dark';

export interface PuzzleTheme {
  scheme: AppScheme;
  screenBg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  textOnStrong: string;
  key: {
    unusedBg: string;
    unusedBorder: string;
    absentBg: string;
    absentBorder: string;
    presentBg: string;
    presentBorder: string;
    correctBg: string;
    correctBorder: string;
    expectedBg: string;
    expectedBorder: string;
    actionBg: string;
    actionText: string;
  };
  card: {
    bg: string;
    border: string;
    subtitle: string;
    badgeText: string;
    badgeBg: Record<'available' | 'in_progress' | 'completed' | 'failed' | 'locked', string>;
    completedBg: string;
    completedBorder: string;
    failedBg: string;
    failedBorder: string;
  };
  tile: {
    border: string;
    frontEmptyBg: string;
    frontFilledBg: string;
    frontText: string;
    absentBg: string;
    presentBg: string;
    correctBg: string;
  };
}

const LIGHT_THEME: PuzzleTheme = {
  scheme: 'light',
  screenBg: '#f8fafc',
  surface: '#f8fafc',
  surfaceMuted: '#e2e8f0',
  border: '#cbd5e1',
  text: '#0f172a',
  textMuted: '#64748b',
  textOnStrong: '#f8fafc',
  key: {
    unusedBg: '#e2e8f0',
    unusedBorder: '#cbd5e1',
    absentBg: '#9ca3af',
    absentBorder: '#6b7280',
    presentBg: '#eab308',
    presentBorder: '#ca8a04',
    correctBg: '#22c55e',
    correctBorder: '#16a34a',
    expectedBg: '#eff6ff',
    expectedBorder: '#60a5fa',
    actionBg: '#1e293b',
    actionText: '#f8fafc',
  },
  card: {
    bg: '#f8fafc',
    border: '#d9dde3',
    subtitle: '#64748b',
    badgeText: '#1e293b',
    badgeBg: {
      available: '#dbeafe',
      in_progress: '#fef3c7',
      completed: '#bbf7d0',
      failed: '#fecaca',
      locked: '#e5e7eb',
    },
    completedBg: '#ecfdf5',
    completedBorder: '#34d399',
    failedBg: '#fef2f2',
    failedBorder: '#f87171',
  },
  tile: {
    border: '#cbd5e1',
    frontEmptyBg: '#f8fafc',
    frontFilledBg: '#e2e8f0',
    frontText: '#0f172a',
    absentBg: '#64748b',
    presentBg: '#eab308',
    correctBg: '#22c55e',
  },
};

const DARK_THEME: PuzzleTheme = {
  scheme: 'dark',
  screenBg: '#0b1220',
  surface: '#111827',
  surfaceMuted: '#1f2937',
  border: '#334155',
  text: '#e2e8f0',
  textMuted: '#94a3b8',
  textOnStrong: '#f8fafc',
  key: {
    unusedBg: '#334155',
    unusedBorder: '#475569',
    absentBg: '#475569',
    absentBorder: '#64748b',
    presentBg: '#a16207',
    presentBorder: '#d97706',
    correctBg: '#15803d',
    correctBorder: '#22c55e',
    expectedBg: '#1e3a8a',
    expectedBorder: '#3b82f6',
    actionBg: '#0f172a',
    actionText: '#f8fafc',
  },
  card: {
    bg: '#111827',
    border: '#334155',
    subtitle: '#94a3b8',
    badgeText: '#e2e8f0',
    badgeBg: {
      available: '#1e3a8a',
      in_progress: '#78350f',
      completed: '#14532d',
      failed: '#7f1d1d',
      locked: '#374151',
    },
    completedBg: '#052e16',
    completedBorder: '#15803d',
    failedBg: '#450a0a',
    failedBorder: '#b91c1c',
  },
  tile: {
    border: '#334155',
    frontEmptyBg: '#111827',
    frontFilledBg: '#1f2937',
    frontText: '#e2e8f0',
    absentBg: '#475569',
    presentBg: '#a16207',
    correctBg: '#15803d',
  },
};

const THEME_MAP: Record<AppScheme, PuzzleTheme> = {
  light: LIGHT_THEME,
  dark: DARK_THEME,
};

export function usePuzzleTheme(): PuzzleTheme {
  const { mode } = useAppTheme();
  const scheme = mode === 'dark' ? 'dark' : 'light';
  return THEME_MAP[scheme];
}
