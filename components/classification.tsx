import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { branches, type Classification } from '@/lib/kcd';
import { urlWith } from '@/lib/model';
import release from '@/data/kcd/release.json';

export const nodeUrl = (node: string) => urlWith('/classification', { node });
export const hiraPublic = process.env.FLUE_CATALOG_EDITION === 'hira-public';

export function Credits() {
  const master = release.sources['kcd.xlsx'];
  const hira = release.sources['hira.csv'];
  if (hiraPublic) return <p className="kcd-credit">
    <a href={hira.url} rel="noreferrer">{hira.publisher} 상병마스터 (2026.03)</a> · <a href={hira.terms} rel="noreferrer">공공누리 제1유형</a>
    {' / '}KCD-9 기반 · 탐색용 분류와 질병평 연결은 플루에서 구성했어요.
  </p>;
  return <p className="kcd-credit">
    <a href={master.url} rel="noreferrer">{master.publisher} KCD-9 제3차 정오</a> · <a href={master.terms} rel="noreferrer">공공누리 제3유형</a>
    {' / '}<a href={hira.url} rel="noreferrer">{hira.publisher} 상병마스터 (2026.03)</a> · <a href={hira.terms} rel="noreferrer">제1유형</a>
  </p>;
}

export function Code({ item }: { item: Classification }) {
  return <span className="kcd-code">{item.code}{item.marker}</span>;
}

export function NodeList({ items }: { items: Classification[] }) {
  return <ul className="kcd-list">
    {items.map((item) => <li key={item.key}>
      <Link className="kcd-entry" href={nodeUrl(item.key)} prefetch={false}>
        <Code item={item} />
        <span>{item.ko}{item.en && !['chapter','block','group'].includes(item.level) && <small lang="en">{item.en}</small>}</span>
        <ChevronRight size={15} aria-hidden />
      </Link>
      {item.unit && <Link className="text-link kcd-unit" href={`/diseases/${item.unit.slug}`}>{item.unit.name} 질병평</Link>}
    </li>)}
  </ul>;
}

export async function ClassificationDetails({ slug }: { slug: string }) {
  const links = await branches(slug);
  if (!links.length) return null;
  return <details className="kcd-detail">
    <summary>{links[0].version} 분류 <span>{links.map(({ item }) => item.code).join(' · ')}</span></summary>
    {links.map(({ item, parent, children }) => <div className="kcd-branch" key={item.key}>
      <Link href={nodeUrl(parent.key)}>상위 분류 · {parent.ko}</Link>
      <h3><Link href={nodeUrl(item.key)}><Code item={item} /> {item.ko}</Link></h3>
      {item.en && <small lang="en">{item.en}</small>}
      {children.length > 0 && <>
        <ul>{children.map((child) => <li key={child.key}><Link href={nodeUrl(child.key)}><Code item={child} /> {child.ko}</Link></li>)}</ul>
        <Link className="text-link" href={nodeUrl(item.key)}>하위 분류 전체 보기 <ChevronRight size={14} /></Link>
      </>}
    </div>)}
    <Credits />
  </details>;
}
