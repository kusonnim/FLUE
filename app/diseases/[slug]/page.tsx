import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowDown, ChevronRight } from 'lucide-react';
import { categoryName } from '@/lib/catalog';
import { directory, reviewFeed } from '@/lib/queries';
import { bases, first, kinds, score, seasons, urlWith, type Query } from '@/lib/model';
import { Charts, ReviewCard, SourceLink } from '@/components/reviews';
import { CauseLinks, Empty, Pagination, SectionTitle } from '@/components/ui';
import { ValidatedForm } from '@/components/validated-form';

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
  return (
    <div className="wrap page detail stack">
      <div className="detail-top">
        <nav className="breadcrumb" aria-label="현재 위치">
          <Link href="/search">질병 검색</Link><ChevronRight size={13} />
          <Link href={urlWith('/search', { category: item.category })}>{categoryName(item.category)}</Link>
          <ChevronRight size={13} /><span aria-current="page">{item.name}</span>
        </nav>
        <div className="detail-title">
          <div>
            <div className="detail-name">
              <h1>{item.name}</h1>
              <span className="muted">{item.aliases.join(' · ')}</span>
              <span className="tag">{categoryName(item.category)} · {kinds[item.kind]}</span>
            </div>
            <div className="detail-meta">
              <CauseLinks item={item} />
              {item.code && <span>{item.code_system} {item.code_version} · {item.code}</span>}
            </div>
          </div>
          <div className="detail-actions">
            <div className="detail-score">
              {item.averages.overall !== null ? <span><span className="sr-only">만족도 </span><strong>{score(item.averages.overall)}</strong> / 5</span> : <span>평가 없음</span>}
              <span>질병평 {item.review_count}개</span>
            </div>
            <Link className="button primary" href={`${path}/review/new`}>질병평 작성</Link>
          </div>
        </div>
      </div>
      <section className="panel official" aria-labelledby="official-heading">
        <div className="source-line">
          <h2 id="official-heading">공공 건강정보</h2>
          <SourceLink url={item.source_url} date={item.checked_on} reviewed={Boolean(item.overview)} />
        </div>
        {item.overview ? <p className="body-text">{item.overview}</p> :
          <p className="meta">{item.source_url ? '개요와 증상, 진료 안내는 공공기관 원문에서 확인할 수 있어요.' : '검토된 건강정보가 아직 등록되지 않았어요.'}</p>}
      </section>
      <section className="panel statistics" id="statistics" aria-label="경험 통계 및 필터">
        <div className="stat-heading">
          <div>
            <h2>경험 통계</h2>
            <p className="meta">
              공개 질병평 {stats.total}개 중 {stats.included}개 집계 · 본인이 보고한 경험으로 의학적 중증도를 나타내지 않아요.
              {stats.included > 0 && ' 해당 없음은 지표별로 제외해요.'}
            </p>
            {stats.included > 0 && stats.included < 5 && <p className="sample-note">응답이 5개 미만이라 개인차가 크게 반영될 수 있어요.</p>}
          </div>
          <a className="text-link" href="#reviews">질병평으로 이동 <ArrowDown size={13} /></a>
        </div>
        <ValidatedForm className="filters" action={path} aria-label="통계와 질병평 필터" key={urlWith(path, filters)}>
          <label>경험 확인 방식
            <select name="basis" defaultValue={basis}>
              <option value="">모든 경험</option><option value="clinician_or_lab">의료진 진단·검사실 검사</option>
              {Object.entries(bases).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <label>경험 연도<input type="number" min={1900} max={new Date().getFullYear()} name="year" placeholder="전체" defaultValue={year} /></label>
          <label>계절
            <select name="season" defaultValue={season}><option value="">전체</option>
              {Object.entries(seasons).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          {item.causes.length > 0 && <label>원인
            <select name="cause" defaultValue={cause}><option value="">전체</option>
              {item.causes.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.name}</option>)}
            </select>
          </label>}
          <label>질병평 정렬
            <select name="sort" defaultValue={sort}><option value="">최신순</option><option value="helpful">도움돼요순</option></select>
          </label>
          <button className="button secondary small">적용</button>
          {(basis || year || season || cause || sort) && <Link className="text-link" href={path}>초기화</Link>}
        </ValidatedForm>
        {stats.included ? <Charts stats={stats} /> : (
          <Empty title={stats.total ? '선택한 조건에 해당하는 질병평이 없어요.' : '질병평이 등록되면 점수 분포와 경험 통계를 볼 수 있어요.'}>
            {stats.total > 0 && <Link className="text-link" href={path}>모든 경험 보기</Link>}
          </Empty>
        )}
      </section>
      <section id="reviews">
        <SectionTitle title="질병평" description={`${stats.included}개 · 개인 경험`} />
        <div className="panel review-list">
          {reviews.length ? reviews.map((review) => <ReviewCard key={review.id} review={review} />) :
            <Empty title={stats.total ? '이 페이지에 표시할 질병평이 없어요.' : '아직 공개된 질병평이 없어요.'}>
              <Link className="text-link" href={`${path}/review/new`}>경험 남기기 <ChevronRight size={14} /></Link>
            </Empty>}
        </div>
        <Pagination path={path} params={filters} page={page} total={stats.included} size={12} />
      </section>
    </div>
  );
}
