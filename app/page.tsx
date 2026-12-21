import Link from 'next/link';
import { Activity, ArrowRight, AudioLines, Bandage, Bell, BookOpen, ChartNoAxesColumn, ChevronRight, CircleDot, Eye, HeartPulse, Layers, MessageSquareText, ScanHeart, Waves } from 'lucide-react';
import { categories } from '@/lib/catalog';
import { directory, notices, ranking, reviewFeed } from '@/lib/queries';
import { first, metrics, score, urlWith, type Query } from '@/lib/model';
import { ConditionRow, Empty, NoticeList, SearchBox, SectionTitle } from '@/components/ui';
import { ReviewCard } from '@/components/reviews';

const categoryIcons = [AudioLines, Waves, Layers, CircleDot, Bandage, Eye];

export default async function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const [items, announcements, feed, query] = await Promise.all([directory(), notices(), reviewFeed(), searchParams]);
  const selected = metrics.find(({ key }) => key === first(query.metric)) ?? metrics[0];
  const ranked = ranking(items, selected.key);
  const recently = items.filter((item) => item.latest).sort((a, b) => (b.latest ?? '').localeCompare(a.latest ?? '')).slice(0, 3);
  const starters = ['influenza', 'common-cold', 'viral-gastroenteritis', 'headache', 'urticaria', 'sprain'];
  const featured = starters.map((slug) => items.find((item) => item.slug === slug)).filter((item) => item !== undefined);
  return <>
    <section className="hero"><div className="wrap hero-grid">
      <div className="hero-main">
        <p className="eyebrow"><span /> 질병 경험 아카이브</p>
        <h1>어떤 질병을<br />찾고 있나요?</h1>
        <p className="hero-copy">공공 건강정보를 확인하고, 먼저 겪어 본 사람들의 이야기를 읽어보세요.</p>
        <SearchBox />
        <div className="quick-search"><span>바로 찾기</span>{['감기', '독감', '장염', '두통'].map((term) => <Link key={term} href={urlWith('/search', { q: term })}>{term}</Link>)}</div>
      </div>
      <aside className="symptom-promo">
        <div className="promo-icon"><ScanHeart size={28} strokeWidth={1.7} /></div>
        <div><h2>지금 아픈가요?</h2><p>질병 이름을 몰라도 괜찮아요.<br />{' '}증상별로 공공 건강정보를 찾아보세요.</p></div>
        <Link href="/symptoms" className="promo-link">증상으로 찾기 <ArrowRight size={18} /></Link>
        <Activity className="promo-watermark" size={225} strokeWidth={0.75} aria-hidden="true" />
      </aside>
    </div></section>

    <div className="wrap home-main">
      <section className="category-section" aria-labelledby="category-heading">
        <div className="section-title"><h2 id="category-heading">분류별로 찾기</h2><Link className="text-link" href="/search">전체 질병 <ChevronRight size={16} /></Link></div>
        <div className="categories">{categories.map((category, index) => {
          const Icon = categoryIcons[index];
          return <Link href={urlWith('/search', { category: category.slug })} className="category-tile" key={category.slug}><span className={`category-icon ${category.slug}`}><Icon size={19} strokeWidth={1.75} /></span><span>{category.name}</span><ChevronRight className="category-arrow" size={15} /></Link>;
        })}</div>
      </section>

      <div className="home-columns">
        <div className="home-primary">
          <section className="panel catalog-panel">
            <div className="panel-heading"><div className="section-icon"><BookOpen size={19} /></div><SectionTitle title="질병 둘러보기" link="/search" label="전체 보기" /></div>
            <ul className="condition-list">{(featured.length ? featured : items.slice(0, 6)).map((item) => <ConditionRow key={item.slug} item={item} compact />)}</ul>
            {!items.length && <Empty title="공개된 질병 정보가 없어요." />}
          </section>
          <section id="rankings" className="panel padded">
            <div className="panel-heading"><div className="section-icon"><ChartNoAxesColumn size={19} /></div><SectionTitle title="경험 순위" description="질병평 5개 이상인 항목의 경험 점수를 비교해요." /></div>
            <nav className="chips rank-tabs" aria-label="경험 순위 기준">{metrics.map((metric) => <Link key={metric.key} href={`${urlWith('/', { metric: metric.key })}#rankings`} aria-current={selected.key === metric.key ? 'true' : undefined}>{metric.rank}</Link>)}</nav>
            {ranked.length ? <ol className="ranking">{ranked.map((item) => <li key={item.slug}><Link href={`/diseases/${item.slug}`}>{item.name}</Link><span>{score(item.averages[selected.key])}점 · {item.review_count}개</span></li>)}</ol> : <Empty title="순위를 집계할 만큼 질병평이 모이지 않았어요." />}
          </section>
          <section className="recent-reviews"><SectionTitle title="최근 질병평" link="/search" label="질병 검색" />
            {feed.reviews.length ? feed.reviews.map((review) => <ReviewCard key={review.id} review={review} showCondition compact />) : <div className="panel"><Empty title="아직 공개된 질병평이 없어요."><Link className="text-link" href="/search">질병을 찾아 경험 남기기 <ChevronRight size={16} /></Link></Empty></div>}
          </section>
        </div>

        <aside className="home-sidebar">
          <section className="panel padded"><div className="panel-heading"><div className="section-icon"><Bell size={18} /></div><SectionTitle title="공지사항" link="/support#notices" /></div><NoticeList items={announcements.slice(0, 3)} /></section>
          <section className="panel padded sidebar-note"><div className="section-icon"><MessageSquareText size={20} /></div><h2>찾는 질병이 없나요?</h2><p>질병이나 원인 항목의 추가·수정을 제안할 수 있어요.</p><Link className="text-link" href="/proposals/new">항목 제안하기 <ChevronRight size={16} /></Link></section>
          <section className="panel padded activity-panel"><div className="panel-heading"><div className="section-icon"><HeartPulse size={19} /></div><SectionTitle title="최근 리뷰 활동" /></div>{recently.length ? <ul className="activity-list">{recently.map((item) => <li key={item.slug}><Link href={`/diseases/${item.slug}#reviews`}>{item.name}</Link><span className="muted">{item.review_count}개</span></li>)}</ul> : <p className="muted">질병평이 등록되면 여기에 표시돼요.</p>}</section>
        </aside>
      </div>
    </div>
  </>;
}
