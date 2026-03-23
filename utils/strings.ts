import { IS_EN_APP } from '@/lib/appLocale';
import { STR as KO_STR } from '@/strings/ko';
import { STR as EN_STR } from '@/strings/en';

export const STR = IS_EN_APP ? EN_STR : KO_STR;
