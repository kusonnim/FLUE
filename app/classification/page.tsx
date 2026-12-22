import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { browse } from '@/lib/kcd';
import { type Query, urlWith } from '@/lib/model';
import { Code, Credits, hiraPublic, NodeList, nodeUrl } from '@/components/classification';
import { Empty, Pagination, SearchBox } from '@/components/ui';

export const metadata = { title: '한국표준질병·사인분류' };

export default async function ClassificationPage({ searchParams }: { searchParams: Promise<Query> }) {
  const result = await browse(await searchParams);
  if (!result) notFound();
  const { q, node, version, total, page, items, trail } = result;
  const current = trail.at(-1);
  const morphology = !hiraPublic && (node === 'morphology' || current?.level === 'morphology');
  if (node && !current && !morphology) notFound();
  return <div className="wrap page search-page">
    <div className="kcd-heading">
      <h1>{version} 분류</h1>
      <Link className="text-link" href={urlWith('/search', { q })}>질병 검색</Link>
    </div>
    <form action="/classification" role="search"><SearchBox value={q} classification /></form>
    {(node || q) && <nav className="kcd-trail" aria-label="상위 분류">
      <Link href="/classification">전체 분류</Link>
      {morphology && current && <Link href={nodeUrl('morphology')}>신생물의 형태분류</Link>}
      {trail.slice(0,-1).map((entry) => <Link key={entry.key} href={nodeUrl(entry.key)}>{entry.ko}</Link>)}
    </nav>}
    {current && <section className="panel kcd-current">
      <h2><Code item={current} /> {current.ko}</h2>
      {current.en && <p lang="en">{current.en}</p>}
      {current.unit ? <Link className="text-link" href={`/diseases/${current.unit.slug}`}>{current.unit.name} 질병평 보기 <ChevronRight size={15} /></Link>
        : !current.children && <small>연결된 질병평 항목이 없는 분류입니다.</small>}
    </section>}
    {(total > 0 || q) && <div className="section-title">
      <h2>{q ? '분류 검색 결과' : current ? '하위 분류' : morphology ? '신생물의 형태분류' : '대분류'} <span className="total">{total}건</span></h2>
      {!hiraPublic && !node && !q && <Link className="text-link" href={nodeUrl('morphology')}>신생물의 형태분류</Link>}
    </div>}
    {items.length > 0 ? <section className="panel kcd-results"><NodeList items={items} /></section> :
      (q || page > 1) && <Empty title="표시할 분류가 없어요." />}
    <Pagination path="/classification" params={{ q, node }} page={page} total={total} size={25} />
    <Credits />
  </div>;
}
