import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { categoryName } from '@/lib/catalog';
import { dateLabel, kinds, score, urlWith, type Condition, type Notice } from '@/lib/model';

export function SearchBox({ value, home = false }: { value?: string; home?: boolean }) {
  return (
    <div className="search-box">
      {!home && <h1>질병 검색</h1>}
      <input aria-label="질병명, 별칭, 원인 또는 코드" name="q" defaultValue={value} placeholder="질병명, 별칭, 원인 또는 코드로 검색" maxLength={100} />
      <button className="button primary" type="submit">검색</button>
      {home && <Link className="button secondary" href="/symptoms">증상으로 찾기 <ChevronRight size={15} /></Link>}
    </div>
  );
}

export function SectionTitle({ title, description, link, label }: { title: string; description?: string; link?: string; label?: string }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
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
  const code = [item.code_system, item.code_version, item.code].filter(Boolean).join(' ');
  return (
    <li className="condition-row">
      <div>
        <div className="condition-title">
          <Link href={`/diseases/${item.slug}`}>{item.name}</Link>
          <span className="tag">{categoryName(item.category)}</span>
          <span className="meta">{kinds[item.kind]}</span>
        </div>
        <div className="meta">{[...item.aliases, code].filter(Boolean).join(' · ')}</div>
      </div>
      <div className="condition-cause"><CauseLinks item={item} /></div>
      <div className="condition-score">
        {item.review_count
          ? <span><span className="sr-only">만족도 </span><strong>{score(item.averages.overall)}</strong> / 5</span>
          : <span>평가 없음</span>}
        <span>질병평 {item.review_count}개</span>
      </div>
    </li>
  );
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
