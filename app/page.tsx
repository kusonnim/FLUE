import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { categories } from '@/lib/catalog';
import { directory, notices, ranking, reviewFeed, search } from '@/lib/queries';
import { first, metrics, urlWith, type Query } from '@/lib/model';
import { ConditionRow, Empty, NoticeList, SearchBox, SectionTitle } from '@/components/ui';
import { ReviewCard } from '@/components/reviews';
import { Average } from '@/components/stars';
import { Options } from '@/components/controls';

export default async function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const selected = metrics.find(({ key }) => key === first(query.metric)) ?? metrics[0];
  const slugs = ['influenza', 'common-cold', 'viral-gastroenteritis', 'headache', 'urticaria', 'sprain'];
  const [items, announcements, feed, top] = await Promise.all([
    directory(slugs), notices(), reviewFeed(), search({ min: '5', sort: selected.key }),
  ]);
  const ranked = ranking(top.items, selected.key);
  const featured = slugs.map((slug) => items.find((item) => item.slug === slug)).filter((item) => item !== undefined);
  return <div className="wrap home">
    <header className="search-band">
      <h1 className="sr-only">질병 검색</h1>
      <form action="/search" role="search"><SearchBox /></form>
      <nav className="category-nav" aria-label="분류별 질병 검색">
        {categories.map(({ slug, name }) => <Link key={slug} href={urlWith('/search', { category: slug })}>{name}</Link>)}
        <Link href="/symptoms" className="text-link">증상으로 찾기 <ChevronRight size={14} /></Link>
      </nav>
    </header>
    <div className="home-columns">
      <div>
        <section className="recent">
          <SectionTitle title="최근 질병평" link={feed.reviews.length ? '/search?sort=latest' : undefined} label="최근 평가된 질병" />
          {feed.reviews.length ? feed.reviews.map((review) => <ReviewCard key={review.id} review={review} compact />) :
            <Empty title="등록된 질병평이 없습니다."><Link className="text-link" href="/search">질병평 작성</Link></Empty>}
        </section>
        <section className="discover">
          <SectionTitle title="질병 둘러보기" link="/search" />
          <ul className="condition-list">
            {featured.map((item) => <ConditionRow key={item.slug} item={item} discovery />)}
          </ul>
        </section>
      </div>
      <aside className="rail">
        <section>
          <div className="section-title">
            <h2>경험 순위</h2>
            <Options title="순위 기준" trigger={selected.rank} path="/" name="metric" selected={selected.key}
              options={metrics.map(({ key, rank }) => [key, rank])} />
          </div>
          {ranked.length ? <>
            <ol className="ranking">
              {ranked.map((item, i) => <li key={item.slug}>
                <Link href={`/diseases/${item.slug}`}>
                  <span className="position">{i + 1}</span>{item.name}<Average value={item.averages.overall} />
                </Link>
              </li>)}
            </ol>
            <p className="meta">질병평 5개 이상 · 별점은 평균 만족도</p>
          </> : <p className="meta">질병평이 5개 이상인 질병을 집계합니다.</p>}
        </section>
        <section>
          <SectionTitle title="공지사항" link="/support#notices" label="더보기" />
          {announcements.length > 0 && <NoticeList items={announcements.slice(0, 3)} compact />}
        </section>
        <Link className="text-link" href="/proposals/new">질병·원인 제안 <ChevronRight size={14} /></Link>
      </aside>
    </div>
  </div>;
}
