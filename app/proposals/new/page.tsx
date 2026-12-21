import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { PageIntro, Pagination } from '@/components/ui';
import { categories } from '@/lib/catalog';
import { requireMember } from '@/lib/member-data';
import { first, kinds, urlWith, type Query } from '@/lib/model';
import { causeDirectory, search } from '@/lib/queries';

export const metadata = { title: '항목 제안' };
export default async function Propose({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const topics = { condition: '새 질병 항목', cause: '새 원인 항목', correction: '기존 항목 수정' };
  const requested = first(query.topic);
  const topic = Object.hasOwn(topics, requested) ? requested : 'condition';
  await requireMember(urlWith('/proposals/new', { topic }));
  const causes = await causeDirectory();
  const catalog = topic === 'correction' ? await search(query) : null;
  return <div className="wrap narrow page"><PageIntro title="항목 제안" description="공공기관 등 신뢰할 수 있는 자료를 첨부해 주세요. 검토 결과는 내 계정에서 확인할 수 있어요." />
    <section className="panel padded stack"><nav className="chips" aria-label="제안 유형">{Object.entries(topics).map(([key, label]) => <Link key={key} href={urlWith('/proposals/new', { topic: key })} aria-current={key === topic ? 'page' : undefined}>{label}</Link>)}</nav>
      {catalog && <>
        <form action="/proposals/new" className="filters">
          <input type="hidden" name="topic" value="correction" />
          <label>수정 대상 검색<input name="q" defaultValue={catalog.filters.q} maxLength={100} /></label>
          <button className="button secondary small">검색</button>
        </form>
        <Pagination path="/proposals/new" params={{ topic, q: catalog.filters.q }} page={catalog.page} total={catalog.total} size={catalog.pageSize} />
      </>}
      <ActionForm key={topic} task="proposal"><input type="hidden" name="topic" value={topic} />
        {catalog && <label className="field">수정 대상<select name="target" required defaultValue=""><option value="" disabled>항목 선택</option>{catalog.items.map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}</select></label>}
        <label className="field">{topic === 'correction' ? '추가할 이름 또는 별칭' : '항목 이름'}<input name="name" minLength={2} maxLength={80} required /></label>
        <label className="field">별칭 (선택, 쉼표 구분)<input name="aliases" maxLength={250} /></label>
        <label className="field">유형<select name="kind" required>{topic === 'cause' ? ['바이러스','세균','알레르기','물리적 손상','복합 요인','기타'].map((kind) => <option key={kind}>{kind}</option>) : Object.entries(kinds).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label>
        {topic !== 'cause' && <><label className="field">분류<select name="category" required={topic === 'condition'} defaultValue=""><option value="">분류 선택</option>{categories.map(({ slug, name }) => <option value={slug} key={slug}>{name}</option>)}</select></label><label className="field">알려진 원인 (선택)<select name="cause" defaultValue=""><option value="">해당 없음</option>{causes.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label></>}
        <label className="field">근거 자료 링크<input name="source" type="url" placeholder="https://" pattern="https://.+" maxLength={500} required /></label>
        <label className="field">제안 내용 (선택)<textarea name="detail" maxLength={1500} rows={4} /></label>
        <button className="button primary">비공개로 제안 제출</button>
      </ActionForm>
    </section>
  </div>;
}
