'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';

type Symptom = { name: string; slug: string; conditions: string[] };
type Resource = { name: string; slug: string; source: ReactNode };
const normalize = (value: string) => value.normalize('NFKC').replace(/\s/g, '').toLowerCase();

export function SymptomIndex({ symptoms, resources }: { symptoms: Symptom[]; resources: Resource[] }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const matches = symptoms.filter(({ name }) => normalize(name).includes(normalize(query)));
  const current = matches.find(({ slug }) => slug === selected) ?? (matches.length === 1 ? matches[0] : undefined);
  const slugs = new Set(current ? current.conditions : matches.flatMap((item) => item.conditions));
  const results = resources.filter(({ slug }) => slugs.has(slug)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  return <section className="symptom-index">
    <div className="symptom-picker">
      <label className="search-box">
        <Search size={19} aria-hidden />
        <input type="search" aria-label="증상 검색" placeholder="증상 이름 검색" value={query}
          onChange={(event) => { setQuery(event.target.value); setSelected(''); }} />
      </label>
      <div className="symptom-options" role="group" aria-label="증상 선택">
        {matches.map(({ slug, name }) => <button key={slug} type="button" aria-pressed={slug === current?.slug}
          onClick={() => {
            if (current?.slug === slug) { setSelected(''); setQuery(''); }
            else setSelected(slug);
          }}>{name}</button>)}
        {(query || selected) && <button type="button" className="clear" onClick={() => { setQuery(''); setSelected(''); }}>초기화</button>}
      </div>
      <p className="meta">공공기관 자료를 찾는 색인이에요. 증상 답변을 수집하거나 진단을 제공하지 않아요.</p>
    </div>
    <div className="section-title" aria-live="polite">
      <h2>{current ? current.name + ' 관련 자료' : query ? '검색 결과' : '전체 자료'}</h2>
      <span className="total">{results.length}건</span>
    </div>
    {results.length ? <ul className="resources">
      {results.map(({ slug, name, source }) => <li key={slug}>
        <Link className="subject" href={`/diseases/${slug}`}>{name}</Link>
        {source}
      </li>)}
    </ul> : <p className="empty">{matches.length ? '등록된 관련 자료가 없어요.' : '일치하는 증상이 없어요. 다른 이름으로 검색해 보세요.'}</p>}
  </section>;
}
