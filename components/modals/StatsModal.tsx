import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { KordleStats } from '@/types/prefs';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface StatsModalProps {
  visible: boolean;
  stats: KordleStats;
  onClose: () => void;
}

function StatCard({
  label,
  value,
  text,
  muted,
  border,
  surface,
}: {
  label: string;
  value: string;
  text: string;
  muted: string;
  border: string;
  surface: string;
}) {
  return (
    <View style={[styles.statCard, { borderColor: border, backgroundColor: surface }]}>
      <AppText style={[styles.statLabel, { color: muted }]}>{label}</AppText>
      <AppText style={[styles.statValue, { color: text }]}>{value}</AppText>
    </View>
  );
}

function toPercent(solved: number, played: number): number {
  if (played <= 0) return 0;
  return Math.round((solved / played) * 100);
}

export function StatsModal({ visible, stats, onClose }: StatsModalProps) {
  const colors = useAppColors();
  const winRate = toPercent(stats.totalSolved, stats.totalPlayed);
  const categories = Object.entries(stats.perCategory).sort((a, b) => b[1].played - a[1].played || a[0].localeCompare(b[0]));

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: 'rgba(2, 6, 23, 0.6)' }]} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <AppText style={[styles.title, { color: colors.text }]}>{STR.statsModal.title}</AppText>
            <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.bg }]}>
              <AppText style={[styles.closeText, { color: colors.text }]}>{STR.statsModal.close}</AppText>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.statGrid}>
              <StatCard
                label={STR.statsModal.totalPlayed}
                value={`${stats.totalPlayed}`}
                text={colors.text}
                muted={colors.muted}
                border={colors.border}
                surface={colors.bg}
              />
              <StatCard
                label="Solved"
                value={`${stats.totalSolved}`}
                text={colors.text}
                muted={colors.muted}
                border={colors.border}
                surface={colors.bg}
              />
              <StatCard
                label="Win Rate"
                value={`${winRate}%`}
                text={colors.text}
                muted={colors.muted}
                border={colors.border}
                surface={colors.bg}
              />
              <StatCard
                label={STR.statsModal.currentStreak}
                value={`${stats.currentStreak}`}
                text={colors.text}
                muted={colors.muted}
                border={colors.border}
                surface={colors.bg}
              />
              <StatCard
                label={STR.statsModal.maxStreak}
                value={`${stats.maxStreak}`}
                text={colors.text}
                muted={colors.muted}
                border={colors.border}
                surface={colors.bg}
              />
            </View>

            <View style={[styles.section, { borderTopColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <AppText style={[styles.sectionTitle, { color: colors.text }]}>{STR.statsModal.categoryRates}</AppText>
                <AppText style={[styles.sectionMeta, { color: colors.muted }]}>Played/Solved/Win</AppText>
              </View>

              {categories.length === 0 ? (
                <AppText style={[styles.emptyText, { color: colors.muted }]}>No category data yet.</AppText>
              ) : (
                categories.map(([key, value]) => {
                  const rate = toPercent(value.solved, value.played);
                  return (
                    <View key={key} style={[styles.categoryRow, { borderColor: colors.border }]}>
                      <AppText style={[styles.categoryName, { color: colors.text }]}>{key}</AppText>
                      <View style={styles.categoryStats}>
                        <AppText style={[styles.categoryValue, { color: colors.muted }]}>{value.played}</AppText>
                        <AppText style={[styles.categoryValue, { color: colors.muted }]}>{value.solved}</AppText>
                        <AppText style={[styles.categoryValueStrong, { color: colors.text }]}>{rate}%</AppText>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontWeight: '800',
  },
  content: {
    gap: 12,
    paddingBottom: 4,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statCard: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  statLabel: {
    fontSize: 12,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  section: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontWeight: '700',
  },
  sectionMeta: {
    fontSize: 12,
  },
  emptyText: {
    fontSize: 13,
  },
  categoryRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  categoryName: {
    flex: 1,
    fontWeight: '700',
  },
  categoryStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  categoryValue: {
    width: 34,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  categoryValueStrong: {
    width: 46,
    textAlign: 'right',
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
