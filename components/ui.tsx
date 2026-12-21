import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { categoryName } from '@/lib/catalog';
import { dateLabel, kinds, score, urlWith, type Condition, type Notice } from '@/lib/model';

export function SearchBox({ value = '' }: { value?: string }) {
  return <form className="search-box" action="/search" role="search">
    <Search size={22} aria-hidden="true" />
    <input aria-label="질병명, 별칭, 원인 또는 코드" name="q" defaultValue={value} placeholder="질병명, 별칭, 원인 또는 코드로 검색" maxLength={100} />
    <button className="button primary" type="submit">검색 <ArrowRight size={17} /></button>
  </form>;
}

export function SectionTitle({ title, description, link, label }: { title: string; description?: string; link?: string; label?: string }) {
  return <div className="section-title"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>
    {link && <Link className="text-link" href={link}>{label ?? '전체 보기'} <ChevronRight size={16} /></Link>}
  </div>;
}

export function PageIntro({ title, description }: { title: string; description?: string }) {
  return <div className="page-intro"><h1>{title}</h1>{description && <p>{description}</p>}</div>;
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="empty"><strong>{title}</strong>{children && <div>{children}</div>}</div>;
}

export function ConditionRow({ item, compact = false }: { item: Condition; compact?: boolean }) {
  return <li className="condition-row">
    <div className="condition-identity">
      <span className={`category-tag ${item.category}`}>{categoryName(item.category)}</span>
      <div className="condition-title"><Link href={`/diseases/${item.slug}`}>{item.name}</Link>{!compact && <span className="muted">{kinds[item.kind]}</span>}</div>
      {!compact && <p className="condition-meta">{[item.aliases.join(' · '), item.code && [item.code_system, item.code_version, item.code].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}</p>}
    </div>
    <div className="condition-cause">{item.causes.length ? item.causes.map((cause) => <Link key={cause.slug} href={`/causes/${cause.slug}`}>{cause.name}<ArrowUpRight size={13} /></Link>) : <span>원인 다양·미상</span>}</div>
    <div className="condition-score">{item.review_count ? <strong>{score(item.averages.overall)} <small>/ 5</small></strong> : <span>평가 없음</span>}<small>질병평 {item.review_count}개</small></div>
    <Link aria-label={`${item.name} 상세 보기`} className="row-arrow" href={`/diseases/${item.slug}`}><ChevronRight size={17} /></Link>
  </li>;
}

export function NoticeList({ items }: { items: Notice[] }) {
  return items.length ? <ul className="notice-list">{items.map((item) => <li key={item.slug}><Link href={`/support/notices/${item.slug}`}><span>{item.title}</span><time dateTime={item.published_at}>{dateLabel(item.published_at)}</time></Link></li>)}</ul> : <Empty title="등록된 공지가 없어요." />;
}

export function Pagination({ path, params, page, total, size }: { path: string; params: Record<string, string | number | undefined>; page: number; total: number; size: number }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages === 1 && page === 1) return null;
  return <nav className="pagination" aria-label="페이지 이동">
    {page > 1 && <Link className="button secondary small" href={urlWith(path, { ...params, page: Math.min(pages, page - 1) })}><ChevronLeft size={16} /> 이전</Link>}
    <span>{page} / {pages}</span>
    {page < pages && <Link className="button secondary small" href={urlWith(path, { ...params, page: page + 1 })}>다음 <ChevronRight size={16} /></Link>}
  </nav>;
}
