import { Dimensions, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IS_EN_APP } from '@/lib/appLocale';
import type { AchievementDefinition } from '@/lib/achievements/definitions';
import { useAppColors } from '@/utils/theme';

export interface AchievementModalItem {
  key: string;
  definition: AchievementDefinition;
  unlocked: boolean;
  progress: number;
  lastUnlockedAt?: string;
}

interface AchievementModalProps {
  visible: boolean;
  items: AchievementModalItem[];
  unlockedCount: number;
  onClose: () => void;
}

function formatUnlockedAt(value?: string): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(IS_EN_APP ? 'en-US' : 'ko-KR', { month: 'numeric', day: 'numeric' });
}

export function AchievementModal({ visible, items, unlockedCount, onClose }: AchievementModalProps) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const maxCardHeight = Math.floor(Dimensions.get('window').height * 0.85);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: 'rgba(2, 6, 23, 0.6)' }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: maxCardHeight }]}>
          <View style={styles.header}>
            <AppText style={[styles.title, { color: colors.text }]}>{IS_EN_APP ? 'Achievements' : '업적'}</AppText>
            <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.bg }]}>
              <AppText style={[styles.closeText, { color: colors.text }]}>{IS_EN_APP ? 'Close' : '닫기'}</AppText>
            </Pressable>
          </View>

          <AppText style={[styles.meta, { color: colors.muted }]}>
            {IS_EN_APP ? `Unlocked ${unlockedCount}/${items.length}` : `달성 ${unlockedCount}/${items.length}`}
          </AppText>

          <View style={styles.bodyWrapper}>
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={[styles.bodyContent, { paddingBottom: 24 + insets.bottom }]}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator>
              {items.map((item) => {
                const stepMax = item.definition.maxSteps ?? 1;
                const clampedProgress = Math.min(stepMax, Math.max(0, item.progress));
                const statusText =
                  item.definition.type === 'incremental'
                    ? `${clampedProgress}/${stepMax}`
                    : item.unlocked
                      ? IS_EN_APP ? 'Done' : '달성'
                      : IS_EN_APP ? 'Locked' : '미달성';
                const unlockedAt = formatUnlockedAt(item.lastUnlockedAt);

                return (
                  <View key={item.key} style={[styles.row, { borderColor: colors.border, backgroundColor: colors.bg }]}> 
                    <View style={styles.rowText}>
                      <AppText style={[styles.rowTitle, { color: colors.text }]}>{item.definition.title}</AppText>
                      <AppText style={[styles.rowDesc, { color: colors.muted }]}>{item.definition.description}</AppText>
                      {unlockedAt ? (
                        <AppText style={[styles.rowDate, { color: colors.muted }]}>
                          {IS_EN_APP ? `Unlocked ${unlockedAt}` : `획득일 ${unlockedAt}`}
                        </AppText>
                      ) : null}
                    </View>
                    <AppText style={[styles.rowStatus, { color: item.unlocked ? '#15803d' : colors.muted }]}>{statusText}</AppText>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    alignSelf: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    minHeight: 360,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
  },
  closeBtn: {
    minHeight: 32,
    minWidth: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  closeText: {
    fontWeight: '800',
    fontSize: 12,
    lineHeight: 18,
  },
  meta: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 20,
  },
  bodyWrapper: {
    flex: 1,
    minHeight: 0,
  },
  bodyScroll: {
    flex: 1,
    minHeight: 0,
  },
  bodyContent: {
    gap: 8,
    flexGrow: 1,
    paddingBottom: 8,
  },
  row: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    minHeight: 72,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontWeight: '800',
    lineHeight: 22,
  },
  rowDesc: {
    fontSize: 12,
    lineHeight: 19,
  },
  rowDate: {
    fontSize: 11,
    lineHeight: 18,
  },
  rowStatus: {
    minWidth: 50,
    textAlign: 'right',
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    lineHeight: 22,
    paddingTop: 1,
  },
});
