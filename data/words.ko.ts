import { decomposeWord, getInitials } from '@/lib/hangul/jamo';
import type { PlayCategorySlug, PuzzleCategory, WordEntry } from '@/types/puzzle';
import { COLS } from '@/types/puzzle';
import { getKoreaDailyKey } from '@/utils/daily';
import { pickDailyIndex } from '@/utils/hash';
import { normalizeKo } from '@/utils/text';

export type CategoryLengthWordBank = Record<PuzzleCategory, Record<number, WordEntry[]>>;

const DEFAULT_CONFIGURED_LENGTH = COLS;

export const BASIC_WORDS = [
  '가방끈',
  '공책장',
  '연필통',
  '지우개통',
  '색연필',
  '손수건',
  '양말짝',
  '빗자루',
  '휴지통',
  '도시락통',
  '주전자',
  '숟가락',
  '젓가락',
  '밥그릇',
  '국그릇',
  '냄비뚜껑',
  '도마판',
  '수저통',
  '치약통',
  '비누갑',
  '수건걸이',
  '옷걸이',
  '서랍장',
  '책갈피',
  '벽시계',
  '우산대',
  '장바구니',
  '빨래집게',
  '빨래통',
  '이불장',
  '베갯잇',
  '창문틀',
  '현관문',
  '방석천',
  '거울틀',
  '신발장',
  '쓰레받기',
  '종이컵',
  '유리병',
  '책가방',
];

export const ADVANCED_WORDS = [
  '횡단보도',
  '정류장',
  '도서관',
  '박물관',
  '식물원',
  '동물원',
  '운동장',
  '놀이터',
  '산책길',
  '오솔길',
  '고속도로',
  '지하도',
  '주차장',
  '신호등',
  '가로등',
  '안내판',
  '표지판',
  '기차역',
  '버스정류장',
  '승강장',
  '매표소',
  '대합실',
  '교실문',
  '교무실',
  '보건실',
  '과학실',
  '음악실',
  '미술실',
  '강당문',
  '체육관',
  '급수대',
  '분수대',
  '화단길',
  '나뭇가지',
  '솔방울',
  '빗방울',
  '눈사람',
  '무지개',
  '산비탈',
  '해안가',
  '광합성'
];

export const CHOSEONG_WORDS = [
  '강아지풀',
  '건널목',
  '고무장갑',
  '구름다리',
  '국화꽃',
  '기찻길',
  '나뭇잎',
  '낚싯대',
  '달맞이꽃',
  '돌계단',
  '들꽃밭',
  '등산길',
  '마른장작',
  '바람개비',
  '반딧불',
  '벚꽃길',
  '바닷물결',
  '사잇길',
  '새벽공기',
  '들국화',
  '손전등',
  '수레바퀴',
  '안개꽃',
  '연못가',
  '우물가',
  '유채꽃',
  '잔물결',
  '작은숲',
  '자작나무',
  '저녁노을',
  '자전거길',
  '풀벌레',
  '풀잎결',
  '하늘빛',
  '해바라기',
  '햇살길',
  '호숫가',
  '흙길목',
  '흰구름',
  '흰모래',
];

export const HARD_WORDS = [
  '가능성',
  '필요성',
  '중요성',
  '안정감',
  '균형감',
  '책임감',
  '자부심',
  '집중력',
  '이해력',
  '판단력',
  '사고력',
  '기억력',
  '표현력',
  '설득력',
  '통찰력',
  '상상력',
  '창의력',
  '계획성',
  '적응력',
  '실행력',
  '분석력',
  '관찰력',
  '기획력',
  '응용력',
  '추진력',
  '결단력',
  '인내심',
  '협동심',
  '완성도',
  '정확성',
  '신뢰감',
  '만족감',
  '소속감',
  '성취감',
  '공정성',
  '다양성',
  '연결성',
  '일관성',
  '효율성',
  '합리성',
  '현실감',
  '긴장감',
  '몰입감',
  '현장감',
  '문제점',
  '해결책',
  '선택지',
  '기준점',
];

export const DAILY_WORDS = [
  '아침밥상',
  '점심도시락',
  '저녁식탁',
  '학교가방',
  '알림장',
  '시간표',
  '연락장',
  '교과서',
  '공책묶음',
  '사물함',
  '신발주머니',
  '급식판',
  '준비물통',
  '책상서랍',
  '문손잡이',
  '보관함',
  '실내화',
  '우산꽂이',
  '세면대',
  '현관발판',
  '출근길',
  '퇴근길',
  
];

export const IDIOM_ENTRIES: WordEntry[] = [
  { id: 'idiom-1', word: '동문서답', allow: true, hint: '묻는 말과 전혀 관계없는 대답을 이르는 말' },
  { id: 'idiom-2', word: '우왕좌왕', allow: true, hint: '갈피를 잡지 못하고 이리저리 헤매는 모양' },
  { id: 'idiom-3', word: '자업자득', allow: true, hint: '자신이 한 행동의 결과를 자신이 받는다는 뜻' },
  { id: 'idiom-4', word: '유유상종', allow: true, hint: '비슷한 사람끼리 서로 어울린다는 뜻' },
  { id: 'idiom-5', word: '이심전심', allow: true, hint: '말하지 않아도 서로 마음이 통함을 뜻함' },
  { id: 'idiom-6', word: '일석이조', allow: true, hint: '한 가지 행동으로 두 가지 이익을 얻는다는 뜻' },
  { id: 'idiom-7', word: '전전긍긍', allow: true, hint: '걱정이 많아 불안해하는 모습을 뜻함' },
  { id: 'idiom-8', word: '속수무책', allow: true, hint: '손쓸 방법이 없어 어찌할 수 없는 상태' },
  { id: 'idiom-9', word: '천차만별', allow: true, hint: '여러 대상 사이의 차이가 매우 큼을 뜻함' },
  { id: 'idiom-10', word: '오리무중', allow: true, hint: '행방이나 사정이 전혀 드러나지 않음을 뜻함' },
  { id: 'idiom-11', word: '좌충우돌', allow: true, hint: '이곳저곳 부딪치며 어수선하게 행동하는 모양' },
  { id: 'idiom-12', word: '자포자기', allow: true, hint: '스스로 단념하고 체념해 버리는 태도' },
  { id: 'idiom-13', word: '설상가상', allow: true, hint: '어려운 일 위에 더 어려운 일이 겹침' },
  { id: 'idiom-14', word: '대기만성', allow: true, hint: '큰 인물은 늦게 이루어진다는 뜻' },
  { id: 'idiom-15', word: '일취월장', allow: true, hint: '날마다 달마다 크게 발전함을 뜻함' },
  { id: 'idiom-16', word: '고진감래', allow: true, hint: '고생 끝에 기쁨이 찾아온다는 뜻' },
  { id: 'idiom-17', word: '새옹지마', allow: true, hint: '인생의 길흉화복은 예측하기 어렵다는 뜻' },
  { id: 'idiom-18', word: '유비무환', allow: true, hint: '미리 준비하면 걱정할 일이 없다는 뜻' },
  { id: 'idiom-19', word: '전광석화', allow: true, hint: '매우 빠른 동작이나 속도를 비유하는 말' },
  { id: 'idiom-20', word: '작심삼일', allow: true, hint: '굳게 먹은 마음이 오래가지 못함을 뜻함' },
  { id: 'idiom-21', word: '권선징악', allow: true, hint: '선은 권하고 악은 벌한다는 뜻' },
  { id: 'idiom-22', word: '일거양득', allow: true, hint: '한 번의 행동으로 두 가지 이익을 얻음' },
  { id: 'idiom-23', word: '다다익선', allow: true, hint: '많으면 많을수록 좋다는 뜻' },
  { id: 'idiom-24', word: '동고동락', allow: true, hint: '괴로움과 즐거움을 함께 나눈다는 뜻' },
  { id: 'idiom-25', word: '전화위복', allow: true, hint: '불행한 일이 오히려 좋은 결과가 됨' },
  { id: 'idiom-26', word: '사면초가', allow: true, hint: '사방이 적에게 둘러싸여 도움 없는 형편' },
  { id: 'idiom-27', word: '백전백승', allow: true, hint: '싸울 때마다 반드시 이긴다는 뜻' },
  { id: 'idiom-28', word: '막상막하', allow: true, hint: '실력이나 수준이 서로 비슷함을 뜻함' },
  { id: 'idiom-29', word: '시시비비', allow: true, hint: '옳고 그름을 가려 따지는 것' },
  { id: 'idiom-30', word: '박장대소', allow: true, hint: '손뼉을 치며 크게 웃는다는 뜻' },
  { id: 'idiom-31', word: '과유불급', allow: true, hint: '지나침은 모자람과 같다는 뜻' },
  { id: 'idiom-32', word: '부전자전', allow: true, hint: '아버지의 성향이나 재능을 아들이 닮음' },
  { id: 'idiom-33', word: '청출어람', allow: true, hint: '제자가 스승보다 나아짐을 뜻함' },
  { id: 'idiom-34', word: '역지사지', allow: true, hint: '상대의 처지에서 생각해 보라는 뜻' },
  { id: 'idiom-35', word: '금상첨화', allow: true, hint: '좋은 일에 더 좋은 일이 더해짐' },
  { id: 'idiom-36', word: '용두사미', allow: true, hint: '시작은 거창하지만 끝이 흐지부지해짐을 뜻함' },
  { id: 'idiom-37', word: '어부지리', allow: true, hint: '남의 다툼 사이에서 이익을 얻는다는 뜻' },
  { id: 'idiom-38', word: '산전수전', allow: true, hint: '세상일의 온갖 어려움을 다 겪었다는 뜻' },
  { id: 'idiom-39', word: '십시일반', allow: true, hint: '여럿이 조금씩 힘을 모아 큰 도움을 줌' },
  { id: 'idiom-40', word: '이구동성', allow: true, hint: '여러 사람이 한목소리로 같은 말을 함' },
  { id: 'idiom-41', word: '학수고대', allow: true, hint: '몹시 기다리고 바라는 마음을 뜻함' },
  { id: 'idiom-42', word: '노심초사', allow: true, hint: '매우 걱정하며 애를 태우는 모습' },
  { id: 'idiom-43', word: '결자해지', allow: true, hint: '일을 저지른 사람이 직접 해결해야 함' },
  { id: 'idiom-44', word: '주객전도', allow: true, hint: '주인과 손님의 위치가 뒤바뀐다는 뜻' },
  { id: 'idiom-45', word: '만장일치', allow: true, hint: '모든 사람이 하나의 의견에 찬성하는 상태' },
  { id: 'idiom-46', word: '대동소이', allow: true, hint: '큰 차이는 없고 대체로 비슷하다는 뜻' },
  { id: 'idiom-47', word: '우유부단', allow: true, hint: '결정을 쉽게 내리지 못하고 망설이는 태도' },
  { id: 'idiom-48', word: '안하무인', allow: true, hint: '남을 업신여기고 제멋대로 행동하는 태도' },
  { id: 'idiom-49', word: '일장일단', allow: true, hint: '장점도 있고 단점도 있다는 뜻' },
  { id: 'idiom-50', word: '반신반의', allow: true, hint: '믿기도 하고 의심하기도 하는 상태' },
];
export const IDIOM_WORDS = IDIOM_ENTRIES.map((entry) => entry.word);

export const WORDS: Record<PlayCategorySlug, string[]> = {
  basic: BASIC_WORDS,
  trivia: ADVANCED_WORDS,
  initial: CHOSEONG_WORDS,
  hard: HARD_WORDS,
  idiom: IDIOM_WORDS,
  today: DAILY_WORDS,
};

const CATEGORY_ORDER: PuzzleCategory[] = ['basic', 'trivia', 'initial', 'hard', 'idiom'];

function resolveCategoryFromSlug(slug: PlayCategorySlug): PuzzleCategory {
  return slug === 'today' ? 'basic' : slug;
}

function getWordLengthForSlug(slug: PlayCategorySlug, word: string): number {
  const category = resolveCategoryFromSlug(slug);
  return category === 'initial' ? Array.from(getInitials(word)).length : decomposeWord(word).jamoFlat.length;
}

function toWordEntries(slug: PlayCategorySlug, words: string[]): WordEntry[] {
  return words.map((word, index) => ({
    id: `${slug}-${index + 1}`,
    word: normalizeKo(word),
    allow: true,
  }));
}

function getSlugPool(slug: PlayCategorySlug): WordEntry[] {
  if (slug === 'idiom') return IDIOM_ENTRIES.map((entry) => ({ ...entry, word: normalizeKo(entry.word) }));
  const source = WORDS[slug] ?? [];
  const fixed = toWordEntries(slug, source);
  if (fixed.length > 0) return fixed;
  return toWordEntries('basic', WORDS.basic);
}

export function getWordPoolBySlug(slug: PlayCategorySlug): WordEntry[] {
  return getSlugPool(slug);
}

function getCategoryPool(category: PuzzleCategory): WordEntry[] {
  return getSlugPool(category);
}

export const WORD_BANK_BY_CATEGORY_AND_LENGTH: CategoryLengthWordBank = CATEGORY_ORDER.reduce(
  (acc, category) => {
    const grouped = getCategoryPool(category).reduce(
      (lengthMap, entry) => {
        const length = getWordLengthForSlug(category, entry.word);
        if (!lengthMap[length]) lengthMap[length] = [];
        lengthMap[length].push(entry);
        return lengthMap;
      },
      {} as Record<number, WordEntry[]>
    );
    acc[category] = grouped;
    return acc;
  },
  {} as CategoryLengthWordBank
);

export function getAvailableLengths(category: PuzzleCategory): number[] {
  return Object.keys(WORD_BANK_BY_CATEGORY_AND_LENGTH[category] ?? {})
    .map((x) => Number(x))
    .filter((x) => Number.isFinite(x) && x > 0)
    .sort((a, b) => a - b);
}

export function getConfiguredAnswerLength(_categorySlug: PlayCategorySlug): number {
  return DEFAULT_CONFIGURED_LENGTH;
}

export function getDailyAnswerLength(_category: PuzzleCategory, _dailyKey = getKoreaDailyKey()): number {
  return DEFAULT_CONFIGURED_LENGTH;
}

export function getWordsByCategoryAndLength(category: PuzzleCategory, length: number): WordEntry[] {
  const pool = getCategoryPool(category).filter((entry) => getWordLengthForSlug(category, entry.word) === length);
  if (pool.length > 0) return pool;

  const fallback = getCategoryPool('basic').filter((entry) => getWordLengthForSlug('basic', entry.word) === length);
  if (fallback.length > 0) return fallback;

  return getCategoryPool(category);
}

export function getWordsBySlugAndLength(slug: PlayCategorySlug, length: number): WordEntry[] {
  const pool = getSlugPool(slug).filter((entry) => getWordLengthForSlug(slug, entry.word) === length);
  if (pool.length > 0) return pool;

  const fallback = getSlugPool('basic').filter((entry) => getWordLengthForSlug('basic', entry.word) === length);
  if (fallback.length > 0) return fallback;

  return getSlugPool(slug);
}

export function getDailyAnswer(category: PuzzleCategory, length: number, dailyKey = getKoreaDailyKey()): WordEntry {
  const pool = getWordsByCategoryAndLength(category, length);
  const index = pickDailyIndex(`${dailyKey}|${category}|${length}`, pool.length);
  return pool[index] ?? pool[0];
}

export function getDailyAnswerBySlug(slug: PlayCategorySlug, dailyKey = getKoreaDailyKey()): WordEntry {
  const pool = getSlugPool(slug);
  const index = pickDailyIndex(`${dailyKey}|${slug}|any`, pool.length);
  return pool[index] ?? pool[0] ?? { id: 'fallback-basic', word: '바나나', allow: true };
}

export function getDailyAnswerBySlugAndQuestion(
  slug: PlayCategorySlug,
  questionIndex: number,
  dailyKey = getKoreaDailyKey()
): WordEntry {
  const pool = getSlugPool(slug);
  if (pool.length === 0) {
    return { id: 'fallback-basic', word: '바나나', allow: true };
  }
  const baseIndex = pickDailyIndex(`${dailyKey}|${slug}|any`, pool.length);
  const safeQuestionIndex = Number.isFinite(questionIndex) && questionIndex > 0 ? Math.floor(questionIndex) : 1;
  const index = (baseIndex + (safeQuestionIndex - 1)) % pool.length;
  return pool[index] ?? pool[0];
}
