export interface AppThemeColors {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
}

export const APP_THEME: Record<'light' | 'dark', AppThemeColors> = {
  light: {
    bg: '#ffffff',
    surface: '#f8fafc',
    text: '#0f172a',
    muted: '#64748b',
    border: '#cbd5e1',
    primary: '#2563eb',
  },
  dark: {
    bg: '#0b0f1a',
    surface: '#121826',
    text: '#e2e8f0',
    muted: '#94a3b8',
    border: '#334155',
    primary: '#60a5fa',
  },
};

export const Colors = {
  light: {
    text: APP_THEME.light.text,
    background: APP_THEME.light.bg,
    tint: APP_THEME.light.primary,
    icon: APP_THEME.light.muted,
    tabIconDefault: APP_THEME.light.muted,
    tabIconSelected: APP_THEME.light.primary,
  },
  dark: {
    text: APP_THEME.dark.text,
    background: APP_THEME.dark.bg,
    tint: APP_THEME.dark.primary,
    icon: APP_THEME.dark.muted,
    tabIconDefault: APP_THEME.dark.muted,
    tabIconSelected: APP_THEME.dark.primary,
  },
};

export const Fonts = {
  sans: 'NotoSansKR',
  serif: 'NotoSansKR',
  rounded: 'NotoSansKR',
  mono: 'NotoSansKR',
};
