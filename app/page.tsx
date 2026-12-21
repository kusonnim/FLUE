import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { categories, categoryName } from '@/lib/catalog';
import { directory, notices, ranking, reviewFeed } from '@/lib/queries';
import { first, metrics, score, urlWith, type Condition, type Query } from '@/lib/model';
import { CauseLinks, ConditionRow, Empty, NoticeList, SearchBox, SectionTitle } from '@/components/ui';
import { ReviewCard } from '@/components/reviews';

const starters = ['influenza', 'common-cold', 'viral-gastroenteritis', 'headache', 'urticaria', 'sprain'];

function Rankings({ items, selected }: { items: Condition[]; selected: typeof metrics[number] }) {
  const ranked = ranking(items, selected.key);
  return (
    <section id="rankings" className="panel">
      <SectionTitle title="경험 순위" description="질병평 5개 이상" />
      <nav className="tabs rank-tabs" aria-label="경험 순위 기준">
        {metrics.map((metric) => (
          <Link key={metric.key} href={urlWith('/', { metric: metric.key })} scroll={false}
            aria-current={selected.key === metric.key ? 'true' : undefined}>{metric.rank}</Link>
        ))}
      </nav>
      {ranked.length ? (
        <table className="ranking">
          <caption className="sr-only">{selected.rank} 순위</caption>
          <thead><tr><th scope="col">순위</th><th scope="col">질병</th><th scope="col">원인</th><th scope="col">{selected.short}</th><th scope="col">질병평</th></tr></thead>
          <tbody>{ranked.map((item, index) => (
            <tr key={item.slug}>
              <td>{index + 1}</td>
              <th scope="row"><Link href={`/diseases/${item.slug}`}>{item.name}</Link> <small>{categoryName(item.category)}</small></th>
              <td><CauseLinks item={item} /></td>
              <td className={selected.burden ? 'burden' : ''}>{score(item.averages[selected.key])}</td>
              <td>{item.review_count}개</td>
            </tr>
          ))}</tbody>
        </table>
      ) : <Empty title="아직 순위를 집계할 만큼 질병평이 모이지 않았어요." />}
    </section>
  );
}

function Discovery({ items, compact }: { items: Condition[]; compact: boolean }) {
  const featured = starters.map((slug) => items.find((item) => item.slug === slug)).filter((item) => item !== undefined);
  const entries = featured.length ? featured : items.slice(0, 6);
  return (
    <section className="panel">
      <SectionTitle title="질병 둘러보기" link="/search" />
      <ul className={compact ? 'directory-links' : 'condition-list'}>
        {entries.map((item) => compact ? (
          <li key={item.slug}>
            <Link href={`/diseases/${item.slug}`}>{item.name}<span className="meta">{categoryName(item.category)}</span></Link>
          </li>
        ) : <ConditionRow key={item.slug} item={item} />)}
      </ul>
      {!entries.length && <Empty title="공개된 질병 정보가 없어요." />}
    </section>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const [items, announcements, feed, query] = await Promise.all([directory(), notices(), reviewFeed(), searchParams]);
  const selected = metrics.find(({ key }) => key === first(query.metric)) ?? metrics[0];
  const hasReviews = feed.reviews.length > 0;
  return (
    <>
      <section className="search-band">
        <div className="wrap">
          <h1>질병 검색</h1>
          <form action="/search" role="search"><SearchBox home /></form>
          <div className="quick-search">
            <span>바로 찾기</span>
            {['감기', '독감', '장염', '두통'].map((term) => <Link key={term} href={urlWith('/search', { q: term })}>{term}</Link>)}
          </div>
          <nav className="tabs categories" aria-label="분류별 질병 검색">
            <Link href="/search" aria-current="true">전체</Link>
            {categories.map(({ slug, name }) => <Link key={slug} href={urlWith('/search', { category: slug })}>{name}</Link>)}
          </nav>
        </div>
      </section>
      <div className="wrap page home-columns">
        <div className="stack">
          <Rankings items={items} selected={selected} />
          <section>
            <SectionTitle title="최근 질병평" link="/search?sort=latest" label="최근 평가된 질병" />
            <div className="panel review-list">
              {hasReviews ? feed.reviews.map((review) => <ReviewCard key={review.id} review={review} showCondition compact />) :
                <Empty title="아직 공개된 질병평이 없어요."><Link className="text-link" href="/search">질병을 찾아 경험 남기기 <ChevronRight size={14} /></Link></Empty>}
            </div>
          </section>
          {!hasReviews && <Discovery items={items} compact={false} />}
        </div>
        <aside className="stack rail">
          <section className="panel">
            <SectionTitle title="공지사항" link="/support#notices" label="더보기" />
            <NoticeList items={announcements.slice(0, 3)} />
          </section>
          {hasReviews && <Discovery items={items} compact />}
          <section className="suggestion">
            <h2>찾는 질병이 없나요?</h2>
            <Link className="text-link" href="/proposals/new">질병 또는 원인 제안하기 <ChevronRight size={14} /></Link>
          </section>
        </aside>
      </div>
    </>
  );
}
