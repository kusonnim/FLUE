import { ExternalLink } from 'lucide-react';
import { SymptomIndex } from '@/components/symptom-index';
import { SourceLink } from '@/components/reviews';
import { symptomLabEnabled } from '@/lib/symptom-engine';
import { directory, symptomDirectory } from '@/lib/queries';

export const metadata = { title: '증상으로 찾기' };
export default async function Symptoms() {
  const symptoms = (await symptomDirectory()).filter(({ slug }) => slug !== 'other' && slug !== 'asymptomatic');
  const conditions = await directory(symptoms.flatMap((item) => item.conditions));
  const Lab = symptomLabEnabled(process.env.NODE_ENV, process.env.FLUE_DEV_SYMPTOM_LAB) ? (await import('@/components/symptom-lab')).SymptomLab : null;
  return <div className="wrap page reading stack"><h1>증상으로 찾기</h1>
    <section className="urgent"><h2>응급 상황이라면</h2>
      <p>한국에서 긴급한 구조나 구급 도움이 필요하면 <a href="tel:119">119에 전화하세요</a>.</p>
      <a className="text-link" href="https://www.119.go.kr/Center119/main.do" rel="noopener noreferrer">소방청 119 안전신고센터 <ExternalLink size={14} /></a>
    </section>
    {Lab && <Lab />}
    <SymptomIndex symptoms={symptoms} resources={conditions.map(({ name, slug, source_url, checked_on }) => ({
      name, slug, source: source_url && <SourceLink url={source_url} date={checked_on} />,
    }))} />
  </div>;
}
