import Link from 'next/link';
import { categories } from '@/lib/catalog';
import { kinds, metrics, type Query } from '@/lib/model';
import { search } from '@/lib/queries';
import { ConditionRow, Empty, PageIntro, Pagination, SearchBox } from '@/components/ui';

export const metadata = { title: '질병 검색' };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { items, total, filters, causes, page, pageSize } = await search(await searchParams);
  return <div className="wrap page">
    <PageIntro title="질병 검색" description="질병 이름, 별칭, 원인이나 등록된 코드로 찾아보세요." />
    <SearchBox value={filters.q} />
    <form action="/search" className="panel padded filters">
      <input type="hidden" name="q" value={filters.q} />
      <label>분류<select name="category" defaultValue={filters.category}><option value="">전체</option>{categories.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>
      <label>유형<select name="kind" defaultValue={filters.kind}><option value="">전체</option>{Object.entries(kinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>원인<select name="cause" defaultValue={filters.cause}><option value="">전체</option>{causes.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>
      <label>최소 질병평<select name="min" defaultValue={filters.min ?? 0}>{[0, 1, 5, 10].map((count) => <option key={count} value={count}>{count ? `${count}개 이상` : '전체'}</option>)}</select></label>
      <label>정렬<select name="sort" defaultValue={filters.sort}><option value="">관련도순</option><option value="count">질병평 많은 순</option><option value="latest">최근 질병평순</option>{metrics.map(({ key, rank }) => <option key={key} value={key}>{rank}순</option>)}</select></label>
      <button className="button primary small">적용</button><Link href="/search" className="button secondary small">초기화</Link>
    </form>
    <div className="toolbar"><h2>{filters.q && `‘${filters.q}’ `}검색 결과 <span className="muted">{total}건</span></h2></div>
    <section className="panel" aria-label="검색 결과">
      {items.length ? <ul className="condition-list">{items.map((item) => <ConditionRow key={item.slug} item={item} />)}</ul> : <Empty title="조건에 맞는 질병을 찾지 못했어요."><Link className="text-link" href="/search">검색 초기화</Link> · <Link className="text-link" href="/proposals/new">새 항목 제안</Link></Empty>}
    </section>
    <Pagination path="/search" params={filters} page={page} total={total} size={pageSize} />
  </div>;
}
