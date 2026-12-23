export const kinds = { disease: '질환', condition: '건강 상태', symptom: '증상', injury: '손상' };
export const bases = { clinician: '의료진 진단', lab: '검사실 검사', self_test: '자가 검사', guess: '증상으로 추정', unknown: '잘 모름' };
export const seasons = { spring: '봄', summer: '여름', fall: '가을', winter: '겨울' };
export const durations = { days: '회복까지 걸린 일수', ongoing: '현재 진행 중', unknown: '잘 모름', na: '해당 없음' };
export const reportReasons = {
  privacy: '개인정보 노출', harmful: '위험하거나 오해를 주는 건강정보', abuse: '욕설 또는 혐오 표현', spam: '광고 또는 스팸', fabricated: '허위 또는 관련 없는 경험', harassment: '괴롭힘', other: '기타',
};
export const metrics = [
  { key: 'overall', label: '전반적 만족도', short: '만족도', low: '매우 불만족', high: '매우 만족', burden: false, rank: '낮은 만족도' },
  { key: 'pain', label: '통증·불편감', short: '통증', low: '거의 없음', high: '매우 심함', burden: true, rank: '높은 통증' },
  { key: 'disruption', label: '일상생활 지장', short: '일상 지장', low: '거의 없음', high: '매우 큰 지장', burden: true, rank: '큰 일상 지장' },
  { key: 'recovery', label: '회복 난이도', short: '회복', low: '매우 쉬움', high: '매우 어려움', burden: true, rank: '어려운 회복' },
  { key: 'repeat', label: '다시 겪을 의향', short: '다시 겪을 의향', low: '전혀 없음', high: '매우 높음', burden: false, rank: '높은 재경험 의향' },
] as const;
export type Metric = typeof metrics[number]['key'];
export type Cause = { slug: string; name: string; kind: string; aliases: string[]; source_url: string | null; checked_on: string | null };
export type Condition = {
  slug: string; name: string; aliases: string[]; category: string; kind: keyof typeof kinds; causes: Pick<Cause, 'slug' | 'name'>[];
  code: string | null; code_system: string | null; code_version: string | null;
  source_url: string | null; checked_on: string | null; overview: string | null;
  review_count: number; averages: Record<Metric, number | null>; latest: string | null;
};
export type SymptomRating = { name: string; severity: number | null };
export function symptomLabel({ name, severity }: SymptomRating) {
  return severity == null ? name : `${name} ${severity}점`;
}
export type Review = {
  id: string; slug: string; condition_name: string; created_at: string; body: string; author: string; cosmetic: 'profile-title' | 'quiet-badge' | 'sage-accent' | null;
  cause: string | null; cause_slug: string | null; basis: keyof typeof bases; year: number | null; season: keyof typeof seasons | null;
  duration: keyof typeof durations; days: number | null; symptoms: string[]; symptom_details?: SymptomRating[]; symptom_answered: boolean;
  scores: Record<Metric, number | null>; helpful: number; mine: boolean; reacted: boolean; anonymous: boolean;
};
export type Statistics = {
  included: number; total: number;
  basis_counts?: Partial<Record<keyof typeof bases, number>>;
  metrics: Record<Metric, { count: number; average: number | null; bins: number[] }>;
  duration: { count: number; average: number | null };
  symptoms: { count: number; tags: { name: string; count: number; severity_count: number; average: number | null }[] };
  seasons: { name: keyof typeof seasons; count: number }[];
};
export type Query = Record<string, string | string[] | undefined>;
export type Notice = { slug: string; title: string; body: string; published_at: string };

export function first(value: Query[string]) { return Array.isArray(value) ? value[0] ?? '' : value ?? ''; }
export function urlWith(path: string, params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  return `${path}${query.size ? `?${query}` : ''}`;
}
export function score(value: number | null) { return value === null ? '—' : value.toFixed(1); }
export function dateLabel(date: string) { return date.slice(0, 10).replaceAll('-', '.'); }
export function publicSource(url: string | null) {
  if (!url) return undefined;
  try { return new URL(url).protocol === 'https:' ? url : undefined; } catch { return undefined; }
}
export function safeNext(value: string) {
  if (!value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020]/.test(value)) return '/account';
  try {
    const url = new URL(value, 'https://flue.invalid');
    if (url.origin !== 'https://flue.invalid' || url.pathname.startsWith('//') || url.pathname.startsWith('/auth/')) return '/account';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return '/account'; }
}
