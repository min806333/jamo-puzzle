import { useAppTheme } from '@/components/providers/theme-provider';
import type { AppThemeColors } from '@/constants/theme';

export type AppColors = AppThemeColors;

export function useAppColors(): AppColors {
  return useAppTheme().colors;
}
