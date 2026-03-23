import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { PlayCategorySlug } from '@/types/puzzle';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface CategoryIntroBannerProps {
  slug: PlayCategorySlug;
  text: string;
  visible: boolean;
  onClose: () => void;
  onHideForever: () => void;
}

export function CategoryIntroBanner({ slug, text, visible, onClose, onHideForever }: CategoryIntroBannerProps) {
  const colors = useAppColors();
  if (!visible) return null;

  return (
    <View
      style={[
        styles.banner,
        {
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
      ]}
      accessibilityLabel={`category-intro-${slug}`}>
      <AppText style={[styles.title, { color: colors.text }]}>{STR.categoryIntroBanner.title}</AppText>
      <AppText style={[styles.text, { color: colors.muted }]}>{text}</AppText>

      <View style={styles.actions}>
        <Pressable
          style={[
            styles.closeBtn,
            {
              borderColor: colors.border,
              backgroundColor: colors.bg,
            },
          ]}
          onPress={onClose}>
          <AppText style={[styles.closeText, { color: colors.text }]}>{STR.categoryIntroBanner.close}</AppText>
        </Pressable>
        <Pressable style={[styles.hideBtn, { backgroundColor: colors.primary }]} onPress={onHideForever}>
          <AppText style={[styles.hideText, { color: colors.bg }]}>{STR.categoryIntroBanner.hideForever}</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
  },
  text: {
    lineHeight: 20,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  closeBtn: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  closeText: {
    fontWeight: '700',
    fontSize: 12,
  },
  hideBtn: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hideText: {
    color: '#f8fafc',
    fontWeight: '700',
    fontSize: 12,
  },
});

