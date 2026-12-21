import Link from 'next/link';
import { ChevronLeft, ChevronRight, Search, type LucideIcon } from 'lucide-react';
import { Average } from './stars';
import { dateLabel, urlWith, type Condition, type Notice } from '@/lib/model';

export function SearchBox({ value, classification = false }: { value?: string; classification?: boolean }) {
  const label = classification ? '분류명 또는 KCD 코드' : '질병명, 별칭, 원인 또는 코드';
  return <div className="search-box">
    <Search size={21} aria-hidden />
    <input aria-label={label} name="q" defaultValue={value} placeholder={label} maxLength={100} />
    <button type="submit">검색</button>
  </div>;
}

export function SectionTitle({ title, description, link, label, icon: Icon }: {
  title: string; description?: string; link?: string; label?: string; icon?: LucideIcon;
}) {
  return (
    <div className="section-title">
      <h2>{Icon && <Icon size={19} aria-hidden />}{title}</h2>
      {description && <span className="meta">{description}</span>}
      {link && <Link className="text-link" href={link}>{label ?? '전체 보기'} <ChevronRight size={14} /></Link>}
    </div>
  );
}

export function PageIntro({ title, description }: { title: string; description?: string }) {
  return <div className="page-intro"><h1>{title}</h1>{description && <p>{description}</p>}</div>;
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="empty"><span>{title}</span>{children}</div>;
}

export function CauseLinks({ item }: { item: Condition }) {
  return item.causes.length ? (
    <span className="cause-links">
      {item.causes.map((cause) => <Link key={cause.slug} href={`/causes/${cause.slug}`}>{cause.name}</Link>)}
    </span>
  ) : <span className="muted">원인 다양·미상</span>;
}

export function ConditionRow({ item }: { item: Condition }) {
  return <li className="condition-row">
    <div>
      <Link className="subject" href={`/diseases/${item.slug}`}>{item.name}</Link>
      {item.code_system === 'KCD' && <small className="row-code"> {item.code}</small>}
      {item.causes.length > 0 && <div><CauseLinks item={item} /></div>}
    </div>
    <Average value={item.averages.overall} />
    <span className="review-count">질병평 {item.review_count}개</span>
  </li>;
}

export function NoticeList({ items }: { items: Notice[] }) {
  return items.length ? (
    <ul className="notice-list">
      {items.map((item) => (
        <li key={item.slug}>
          <Link href={`/support/notices/${item.slug}`}>
            <span>{item.title}</span>
            <time dateTime={item.published_at}>{dateLabel(item.published_at)}</time>
          </Link>
        </li>
      ))}
    </ul>
  ) : <Empty title="등록된 공지가 없어요." />;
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
