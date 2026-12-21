'use client';

import { useState } from 'react';
import { evaluateRules, type Answer, type Responses, type RuleSet } from '@/lib/symptom-engine';

const rules: RuleSet = { version: 1, scope: ['sample'], urgent: ['stop'], required: ['a', 'b'], candidates: [
  { id: 'a', label: '가상 항목 A', present: ['a'], absent: ['b'] },
  { id: 'b', label: '가상 항목 B', present: ['b'], absent: [] },
] };
const questions = [['stop', '가상 중단 조건'], ['a', '가상 특성 A'], ['b', '가상 특성 B']] as const;

export function SymptomLab() {
  const [scope, setScope] = useState('unknown');
  const [answers, setAnswers] = useState<Responses>({});
  const [step, setStep] = useState(0);
  const result = evaluateRules(rules, scope, answers);
  const reset = () => { setAnswers({}); setStep(0); setScope('unknown'); };
  const [key, label] = questions[Math.min(step, questions.length - 1)];
  return <section className="panel padded stack rule-screen"><h2>개발용 규칙 실험실</h2><p>가상 자료로 규칙 동작을 점검하는 화면이에요. 실제 건강정보는 아래 공개 색인을 이용해 주세요.</p>
    {result.state === 'interrupt' ? <p role="status" className="feedback error">가상 안전 중단 조건이 적용됐어요.</p> : <>
      <label className="field">가상 지원 범위<select value={scope} onChange={(event) => setScope(event.target.value)}><option value="unknown">알 수 없음</option><option value="sample">지원되는 가상 범위</option><option value="unsupported">지원 범위 밖</option></select></label>
      {step < questions.length ? <div className="form"><h3>{step + 1} / {questions.length} · {label}</h3><div className="chips">{([['yes', '예'], ['no', '아니요'], ['unknown', '잘 모르겠어요']] as const).map(([value, text]) => <button key={value} className="button secondary small" aria-pressed={answers[key] === value} onClick={() => setAnswers({ ...answers, [key]: value as Answer })}>{text}</button>)}</div>
        <button className="button primary small" disabled={answers[key] === undefined} onClick={() => setStep(step + 1)}>다음</button></div> : <div role="status" className="feedback">{result.state === 'matches' ? result.candidates.map((item) => item.label).join(', ') : result.state === 'outside_scope' ? '가상 지원 범위 밖이에요.' : '판단에 필요한 가상 정보가 부족해요.'}</div>}
    </>}
    <div className="chips">{step > 0 && <button className="button secondary small" onClick={() => { if (result.state === 'interrupt') { setAnswers({ ...answers, stop: undefined }); setStep(0); } else setStep(step - 1); }}>이전</button>}<button className="button secondary small" onClick={reset}>답변 초기화</button></div>
  </section>;
}
