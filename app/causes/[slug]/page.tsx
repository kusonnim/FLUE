import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { causeDirectory, directory } from '@/lib/queries';
import { SourceLink } from '@/components/reviews';
import { ConditionRow, Empty, SectionTitle } from '@/components/ui';
import { urlWith } from '@/lib/model';

export default async function CausePage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, causes, catalog] = await Promise.all([params, causeDirectory(), directory()]);
  const cause = causes.find((entry) => entry.slug === slug);
  if (!cause) notFound();
  const entries = catalog.filter((item) => item.causes.some((entry) => entry.slug === slug));
  return (
    <div className="wrap page detail stack">
      <div className="detail-top">
        <nav className="breadcrumb" aria-label="현재 위치"><Link href="/search">질병 검색</Link><ChevronRight size={13} /> 원인</nav>
        <div className="detail-name">
          <h1>{cause.name}</h1>
          <span className="muted">{cause.aliases.join(' · ')}</span>
          <span className="tag">{cause.kind}</span>
        </div>
      </div>
      {cause.source_url && <section className="panel official source-line">
        <h2>공공 건강정보</h2>
        <SourceLink url={cause.source_url} date={cause.checked_on} />
      </section>}
      <section className="panel">
        <SectionTitle title="관련 질병" description={`${entries.length}개`} link={urlWith('/search', { cause: slug })} label="검색에서 보기" />
        {entries.length ? <ul className="condition-list">{entries.map((item) => <ConditionRow key={item.slug} item={item} />)}</ul> :
          <Empty title="공개된 관련 질병이 없어요." />}
      </section>
    </div>
  );
}
