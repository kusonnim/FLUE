import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChartColumn, ChevronDown, PenLine } from 'lucide-react';
import { directory, reviewFeed } from '@/lib/queries';
import { bases, first, seasons, urlWith, type Query } from '@/lib/model';
import { Charts } from '@/components/charts';
import { ReviewCard, SourceLink } from '@/components/reviews';
import { CauseLinks, Empty, Pagination } from '@/components/ui';
import { Filters, Options } from '@/components/controls';
import { Average } from '@/components/stars';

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
  const active = [basis, year, season, cause].filter(Boolean).length;
  return <div className="wrap page detail">
    <div className="panel disease-info">
      <header className="detail-title">
        <div>
          <div className="detail-name">
            <h1>{item.name}</h1><Average value={item.averages.overall} />
            <span className="review-count">질병평 {item.review_count}개</span>
          </div>
          {item.causes.length > 0 && <CauseLinks item={item} />}
        </div>
        <Link className="button primary" href={`${path}/review/new`}><PenLine size={16} aria-hidden />질병평 작성</Link>
      </header>
      <section className="official" aria-labelledby="official-heading">
        <div className="source-line">
          <h2 id="official-heading">공공 건강정보</h2>
          <SourceLink url={item.source_url} date={item.checked_on} reviewed={Boolean(item.overview)} />
          {!item.source_url && !item.overview && <span>검토된 정보가 아직 없어요.</span>}
        </div>
        {(item.overview || item.aliases.length > 0 || item.code) && <details>
          <summary>상세 정보</summary>
          <p>{[...item.aliases, item.code && [item.code_system, item.code_version, item.code].join(' ')].filter(Boolean).join(' · ')}</p>
          {item.overview && <p className="body-text">{item.overview}</p>}
        </details>}
      </section>
    </div>
    <section className="community" id="reviews">
      <div className="section-title">
        <h2>질병평 <span className="total">{stats.included}개</span></h2>
        <div className="tools">
          <Options title="질병평 정렬" path={path} params={filters} selected={sort} name="sort" options={[['', '최신순'], ['helpful', '도움돼요순']]} />
          <Filters path={path} params={{ sort }} count={active} key={urlWith(path, filters)}>
          <label className="field">경험 확인 방식
            <select name="basis" defaultValue={basis}>
              <option value="">모든 경험</option><option value="clinician_or_lab">의료진 진단·검사실 검사</option>
              {Object.entries(bases).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <label className="field">경험 연도<input type="number" min={1900} max={new Date().getFullYear()} name="year" placeholder="전체" defaultValue={year} /></label>
          <label className="field">계절
            <select name="season" defaultValue={season}><option value="">전체</option>
              {Object.entries(seasons).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          {item.causes.length > 0 && <label className="field">원인
            <select name="cause" defaultValue={cause}><option value="">전체</option>
              {item.causes.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.name}</option>)}
            </select>
          </label>}
          </Filters>
        </div>
      </div>
      {stats.included ? <details className="panel statistics" id="statistics" open>
        <summary><ChartColumn size={18} aria-hidden />경험 통계<ChevronDown size={17} aria-hidden /></summary>
        <p className="meta">공개 질병평 {stats.total}개 중 {stats.included}개 · 개인의 경험이며 의학적 중증도를 나타내지 않아요.
          {stats.included < 5 && ' 응답이 적어 개인차가 크게 반영될 수 있어요.'}
        </p>
        <Charts stats={stats} />
      </details> : <Empty title={stats.total ? '선택한 조건에 해당하는 질병평이 없어요.' : '아직 공개된 질병평이 없어요.'}>
        {stats.total ? <Link className="text-link" href={path}>모든 경험 보기</Link> :
          <Link className="text-link" href={`${path}/review/new`}>첫 질병평 남기기</Link>}
      </Empty>}
    {stats.included > 0 && <>
      {reviews.length ? reviews.map((review) => <ReviewCard key={review.id} review={review} />) :
        <Empty title="이 페이지에 표시할 질병평이 없어요." />}
      <Pagination path={path} params={filters} page={page} total={stats.included} size={12} />
    </>}
    </section>
  </div>;
}
