import Link from 'next/link';
import { ExternalLink, LifeBuoy } from 'lucide-react';
import { PageIntro } from '@/components/ui';
import { SourceLink } from '@/components/reviews';
import { symptomLabEnabled } from '@/lib/symptom-engine';
import { directory, symptomDirectory } from '@/lib/queries';

export const metadata = { title: '증상으로 찾기' };
export default async function Symptoms() {
  const [symptoms, conditions] = await Promise.all([symptomDirectory(), directory()]);
  const Lab = symptomLabEnabled(process.env.NODE_ENV, process.env.FLUE_DEV_SYMPTOM_LAB) ? (await import('@/components/symptom-lab')).SymptomLab : null;
  return <div className="wrap page stack"><PageIntro title="증상으로 찾기" description="증상에 관한 공공기관의 건강정보를 찾아볼 수 있어요." />
    <section className="panel padded urgent info-block"><div className="panel-heading"><LifeBuoy size={23} /><h2>응급 상황이라면</h2></div>
      <p>한국에서 긴급한 구조나 구급 도움이 필요하면 <a href="tel:119">119에 전화하세요</a>.</p>
      <a className="text-link" href="https://www.119.go.kr/Center119/main.do" rel="noopener noreferrer">소방청 119 안전신고센터 <ExternalLink size={14} /></a>
    </section>
    {Lab && <Lab />}
    <section className="stack" aria-labelledby="symptom-index"><div className="info-block"><h2 id="symptom-index">증상별 건강정보</h2><p className="muted">아래 목록은 자료를 찾기 위한 색인이에요. 같은 증상도 원인이 다양할 수 있어요. 증상 답변을 수집하거나 진단을 제공하지 않아요.</p></div>
      <div className="symptom-grid">{symptoms.map((symptom) => <details key={symptom.slug} className="panel padded">
        <summary><strong>{symptom.name}</strong></summary>
        <ul className="plain-list">{symptom.conditions.flatMap((slug) => {
          const item = conditions.find((entry) => entry.slug === slug);
          return item && item.source_url ? [<li key={slug}><strong>{item.name}</strong><SourceLink url={item.source_url} date={item.checked_on} /><Link href={`/diseases/${slug}`} className="text-link">FLUE 항목 보기</Link></li>] : [];
        })}</ul>
      </details>)}</div>
    </section>
  </div>;
}
