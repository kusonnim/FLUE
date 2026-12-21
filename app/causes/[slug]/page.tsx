import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { causeDirectory, directory } from '@/lib/queries';
import { SourceLink } from '@/components/reviews';
import { ConditionRow, Empty, PageIntro, SectionTitle } from '@/components/ui';
import { urlWith } from '@/lib/model';

export default async function CausePage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, causes, catalog] = await Promise.all([params, causeDirectory(), directory()]);
  const cause = causes.find((entry) => entry.slug === slug);
  if (!cause) notFound();
  const entries = catalog.filter((item) => item.causes.some((entry) => entry.slug === slug));
  return <div className="wrap page stack">
    <nav className="breadcrumb"><Link href="/search">질병 검색</Link><ChevronRight size={14} /> 원인</nav>
    <section className="panel padded official"><PageIntro title={cause.name} description={[cause.kind, ...cause.aliases].join(' · ')} /><SourceLink url={cause.source_url} date={cause.checked_on} /></section>
    <SectionTitle title="관련 질병" link={urlWith('/search', { cause: slug })} label="검색에서 보기" />
    <section className="panel">{entries.length ? <ul className="condition-list">{entries.map((item) => <ConditionRow key={item.slug} item={item} />)}</ul> : <Empty title="공개된 관련 질병이 없어요." />}</section>
  </div>;
}
