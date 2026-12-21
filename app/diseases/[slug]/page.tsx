import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, ChevronRight, PenLine } from 'lucide-react';
import { categoryName } from '@/lib/catalog';
import { directory, reviewFeed } from '@/lib/queries';
import { bases, first, kinds, score, seasons, urlWith, type Query } from '@/lib/model';
import { Charts, ReviewCard, SourceLink } from '@/components/reviews';
import { Empty, Pagination, SectionTitle } from '@/components/ui';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Query> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const item = (await directory()).find((entry) => entry.slug === slug);
  return item ? { title: item.name, alternates: { canonical: new URL(`/diseases/${slug}`, process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').href } } : {};
}

export default async function Disease({ params, searchParams }: Props) {
  const [{ slug }, query, catalog] = await Promise.all([params, searchParams, directory()]);
  const item = catalog.find((entry) => entry.slug === slug);
  if (!item) notFound();
  const path = `/diseases/${slug}`;
  const requestedYear = Number(first(query.year));
  const basis = first(query.basis) === 'clinician_or_lab' || Object.hasOwn(bases, first(query.basis)) ? first(query.basis) : '';
  const year = Number.isInteger(requestedYear) && requestedYear >= 1900 && requestedYear <= new Date().getFullYear() ? requestedYear : undefined;
  const season = Object.hasOwn(seasons, first(query.season)) ? first(query.season) : '';
  const cause = item.causes.some((entry) => entry.slug === first(query.cause)) ? first(query.cause) : '';
  const sort = first(query.sort) === 'helpful' ? 'helpful' : '';
  const page = Math.max(1, Math.min(10000, Number.parseInt(first(query.page), 10) || 1));
  const filters = { basis, year, season, cause, sort };
  const { reviews, stats } = await reviewFeed({ slug, ...filters, page });
  return <div className="wrap page stack">
    <div>
      <nav className="breadcrumb" aria-label="현재 위치"><Link href="/search">질병 검색</Link><ChevronRight size={14} /><Link href={urlWith('/search', { category: item.category })}>{categoryName(item.category)}</Link></nav>
      <div className="detail-title panel padded">
        <div><span className={`category-tag ${item.category}`}>{categoryName(item.category)} · {kinds[item.kind]}</span><h1>{item.name}</h1><p>{item.aliases.join(' · ')}</p>
          {item.code && <small>{item.code_system} {item.code_version} · {item.code}</small>}
          <div className="detail-links">{item.causes.length ? item.causes.map((entry) => <Link className="text-link" key={entry.slug} href={`/causes/${entry.slug}`}>{entry.name} <ChevronRight size={14} /></Link>) : <span className="muted">원인 다양·미상</span>}</div>
        </div>
        <div className="detail-score">{item.averages.overall !== null ? <strong>{score(item.averages.overall)} <small>/ 5</small></strong> : <span>평가 없음</span>}<span>공개 질병평 {item.review_count}개</span></div>
      </div>
      <div className="toolbar"><div className="detail-links"><Link className="text-link" href="#statistics">경험 통계</Link><Link className="text-link" href="#reviews">질병평으로 이동</Link></div><Link className="button primary" href={`${path}/review/new`}><PenLine size={16} /> 질병평 작성</Link></div>
    </div>
    <section className="panel padded official info-block" aria-labelledby="official-heading"><div className="panel-heading"><span className="section-icon"><BookOpen size={18} /></span><h2 id="official-heading">공공 건강정보</h2></div>
      {item.overview ? <p>{item.overview}</p> : <p className="muted">{item.source_url ? '개요와 증상, 진료 안내는 공공기관 원문에서 확인할 수 있어요.' : '검토된 건강정보가 아직 등록되지 않았어요.'}</p>}
      <SourceLink url={item.source_url} date={item.checked_on} reviewed={Boolean(item.overview)} />
    </section>
    <section className="panel padded" id="statistics" aria-label="경험 통계 및 필터">
      <form className="filters" action={path} aria-label="통계와 질병평 필터">
        <label>경험 확인 방식<select name="basis" defaultValue={basis}><option value="">모든 경험</option><option value="clinician_or_lab">의료진 진단·검사실 검사</option>{Object.entries(bases).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        <label>경험 연도<input type="number" min={1900} max={new Date().getFullYear()} name="year" placeholder="전체" defaultValue={year} /></label>
        <label>계절<select name="season" defaultValue={season}><option value="">전체</option>{Object.entries(seasons).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        {item.causes.length > 0 && <label>원인<select name="cause" defaultValue={cause}><option value="">전체</option>{item.causes.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.name}</option>)}</select></label>}
        <label>질병평 정렬<select name="sort" defaultValue={sort}><option value="">최신순</option><option value="helpful">도움돼요순</option></select></label>
        <button className="button secondary small">적용</button>
      </form>
      <Charts stats={stats} />
    </section>
    <section className="stack" id="reviews"><SectionTitle title="질병평" description="각 질병평은 작성자 본인의 경험이에요." />
      {reviews.length ? reviews.map((review) => <ReviewCard key={review.id} review={review} />) : <div className="panel"><Empty title="표시할 질병평이 없어요."><Link className="text-link" href={`${path}/review/new`}>경험 남기기 <ChevronRight size={15} /></Link></Empty></div>}
      <Pagination path={path} params={filters} page={page} total={stats.included} size={12} />
    </section>
  </div>;
}
