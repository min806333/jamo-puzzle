import { IS_EN_APP } from '@/lib/appLocale';
import PlayCategoryScreenEn from '@/app/(tabs)/play/PlayCategoryScreenEn';
import PlayCategoryScreenKo from '@/app/(tabs)/play/PlayCategoryScreenKo';

export default function PlayCategoryScreen() {
  return IS_EN_APP ? <PlayCategoryScreenEn /> : <PlayCategoryScreenKo />;
}
