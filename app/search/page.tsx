import Link from 'next/link';
import { categories } from '@/lib/catalog';
import { kinds, metrics, type Query } from '@/lib/model';
import { search } from '@/lib/queries';
import { ConditionRow, Empty, Pagination, SearchBox } from '@/components/ui';
import { Filters, HiddenParams, Options } from '@/components/controls';

export const metadata = { title: '질병 검색' };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { items, total, filters, causes, page, pageSize } = await search(await searchParams);
  const { q, sort, ...constraints } = filters;
  const count = Object.values(constraints).filter(Boolean).length;
  return <div className="wrap page search-page">
    <h1>질병 검색</h1>
    <form action="/search" role="search" key={q}>
      <SearchBox value={q} />
      <HiddenParams params={{ sort, ...constraints }} />
    </form>
    <div className="section-title">
      <h2>{q && `‘${q}’ `}검색 결과 <span className="total">{total}건</span></h2>
      <div className="tools">
        <Options title="정렬" path="/search" params={filters} selected={sort} name="sort"
          options={[['', '관련도순'], ['count', '질병평 많은 순'], ['latest', '최근 질병평순'],
            ...metrics.map(({ key, rank }): [string, string] => [key, rank + '순'])]} />
        <Filters path="/search" params={{ q, sort }} count={count} key={JSON.stringify(filters)}>
          <label className="field">분류<select name="category" defaultValue={filters.category}><option value="">전체</option>
            {categories.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </select></label>
          <label className="field">유형<select name="kind" defaultValue={filters.kind}><option value="">전체</option>
            {Object.entries(kinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label className="field">원인<select name="cause" defaultValue={filters.cause}><option value="">전체</option>
            {causes.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </select></label>
          <label className="field">최소 질병평<select name="min" defaultValue={filters.min ?? 0}>
            {[0, 1, 5, 10].map((value) => <option key={value} value={value}>{value ? `${value}개 이상` : '전체'}</option>)}
          </select></label>
        </Filters>
      </div>
    </div>
    {items.length ? <ul className="condition-list">{items.map((item) => <ConditionRow key={item.slug} item={item} />)}</ul> :
      <Empty title="조건에 맞는 질병을 찾지 못했어요."><Link className="text-link" href="/search">검색 초기화</Link></Empty>}
    <Pagination path="/search" params={filters} page={page} total={total} size={pageSize} />
    <p className="suggestion">찾는 질병이 없나요? <Link className="text-link" href="/proposals/new">항목 제안</Link></p>
  </div>;
}
