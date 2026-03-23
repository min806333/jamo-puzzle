import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { DailyResultSummary } from '@/types/puzzle';
import { toCompatJamo } from '@/utils/jamoDisplay';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

export interface SharePreviewProps {
  summary: DailyResultSummary;
  shareText: string;
}

export function SharePreview({ summary, shareText }: SharePreviewProps) {
  const colors = useAppColors();
  return (
    <View style={[styles.container, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <AppText style={[styles.title, { color: colors.text }]}>{toCompatJamo(STR.sharePreview.title(summary.dateLabel))}</AppText>
      <AppText style={[styles.meta, { color: colors.muted }]}>
        {toCompatJamo(STR.sharePreview.meta(summary.solved, summary.played, summary.totalAttempts))}
      </AppText>
      <AppText style={[styles.preview, { color: colors.text }]}>{toCompatJamo(shareText)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  meta: {},
  preview: {
    fontSize: 14,
    lineHeight: 20,
  },
});
