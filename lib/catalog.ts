import catalog from '@/data/catalog.json';
import { type Cause, type Condition, type Notice } from '@/lib/model';

export const { categories, symptoms } = catalog;
export const categoryName = (slug: string) => categories.find((category) => category.slug === slug)?.name ?? '기타';
const agencySource = (id: number) => `https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=${id}`;
export const causes: Cause[] = catalog.causes.map(({ source, ...cause }) => ({ ...cause, source_url: agencySource(source), checked_on: catalog.sourceCheckedOn }));
export const conditions: Condition[] = catalog.conditions.map(({ kind, causes: linkedCauses, source, ...item }) => ({
  ...item,
  kind: kind as Condition['kind'],
  causes: causes.filter((cause) => linkedCauses.includes(cause.slug)).map(({ slug, name }) => ({ slug, name })),
  source_url: agencySource(source), checked_on: catalog.sourceCheckedOn,
  code: null, code_system: null, code_version: null, overview: null,
  review_count: 0, averages: { overall: null, pain: null, disruption: null, recovery: null, repeat: null }, latest: null,
}));
export const initialNotices: Notice[] = [
  { slug: 'reading', title: '질병 정보와 질병평은 누구나 볼 수 있어요', body: '질병 정보, 경험 통계, 공개 질병평은 로그인 없이 읽을 수 있습니다. 작성, 공감, 신고에는 이메일 인증 계정이 필요합니다.', published_at: '2026-12-21' },
  { slug: 'sources', title: '증상으로 찾기에서 공공 건강정보를 확인하세요', body: '증상으로 찾기는 질병관리청의 건강정보를 찾아보는 공개 색인입니다. 증상에 대한 답변이나 의료기록을 수집하지 않습니다.', published_at: '2026-12-21' },
  { slug: 'review-privacy', title: '질병평을 작성할 때 개인정보를 가려주세요', body: '경험을 공유하기 전에 이름, 연락처, 진료 문서, 다른 사람을 식별할 수 있는 내용을 지워 주세요. 공개 글에 익명 표시를 선택할 수 있습니다.', published_at: '2026-12-21' },
];
export const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
