'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import { Stars } from './stars';
import { reviewAction } from '@/app/actions';
import { ActionForm } from '@/components/action-form';
import { bases, durations, metrics, seasons, symptomLabel, type Condition, type Metric } from '@/lib/model';

const intensity = ['매우 약함', '약함', '보통', '심함', '매우 심함'];

export type EditableReview = Record<Metric, number | null> & {
  id: string; condition_slug: string; cause_slug: string | null; body: string; basis: keyof typeof bases;
  year: number | null; season: keyof typeof seasons | null; duration: keyof typeof durations; days: number | null;
  anonymous: boolean; symptom_answered: boolean; symptoms: string[]; symptom_severities?: Record<string, number>; age_band: string | null;
};

export function ReviewForm({ id, item, symptoms, review }: { id: string; item: Condition; symptoms: { slug: string; name: string }[]; review?: EditableReview }) {
  const [rating, setRating] = useState(review?.overall ?? 0);
  const [hover, setHover] = useState(0);
  const [duration, setDuration] = useState(review?.duration ?? 'unknown');
  const [ratings, setRatings] = useState<Record<string, number | null>>(() =>
    Object.fromEntries((review?.symptoms ?? []).map(slug => [slug, review?.symptom_severities?.[slug] ?? null])));
  const selected = symptoms.filter(({ slug }) => Object.hasOwn(ratings, slug));
  function selectSymptom(slug: string, checked: boolean) {
    setRatings(previous => {
      const next = { ...previous };
      if (checked) next[slug] = null;
      else delete next[slug];
      return next;
    });
  }
  const [preview, setPreview] = useState<{ body: string; rating: number; scores: string; author: string } | null>(null);
  function showPreview(form: HTMLFormElement | null) {
    if (!form) return;
    const values = new FormData(form);
    setPreview({
      body: String(values.get('body') ?? ''),
      rating: Number(values.get('overall')),
      scores: metrics.slice(1).map(({ key, short }) =>
        `${short} ${values.get(key) === 'na' ? '해당 없음' : values.get(key) ?? '미선택'}`).join(' · '),
      author: values.get('display') === 'nickname' ? '내 공개 닉네임' : '익명',
    });
  }

  return <ActionForm action={reviewAction} id={id} className="form writer">
    <input type="hidden" name="slug" value={item.slug} />
    <input type="hidden" name="edit" value={review ? 'true' : 'false'} />
    <section className="rating-row satisfaction" role="radiogroup" aria-required="true" aria-labelledby="overall-label" aria-describedby="overall-scale">
      <div>
        <h2 id="overall-label">전반적 만족도</h2>
        <p className="meta" id="overall-scale">1 매우 불만족 · 5 매우 만족</p>
      </div>
      <div className="star-picker" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((value) => (
          <label key={value} className="option" onMouseEnter={() => setHover(value)}>
            <input type="radio" name="overall" value={value} checked={rating === value} onChange={() => setRating(value)} required />
            <span><Star size={32} strokeWidth={1.5} fill="currentColor" className={(hover || rating) >= value ? 'gold' : 'unfilled'} aria-hidden />
              <span className="sr-only">{value}점</span>
            </span>
          </label>
        ))}
      </div>
    </section>
    <section className="ratings">
      {metrics.slice(1).map(({ key, label, low, high }) => (
        <div className="rating-row" key={key} role="radiogroup" aria-required="true"
          aria-labelledby={`label-${key}`} aria-describedby={`scale-${key}`}>
          <div>
            <strong id={`label-${key}`}>{label}</strong>
            <p className="meta" id={`scale-${key}`}>1 {low} · 5 {high}</p>
          </div>
          <div className="rating-options">
            {[1, 2, 3, 4, 5].map((value) => (
              <label className="option" key={value}>
                <input type="radio" name={key} value={value} defaultChecked={review?.[key] === value} required />
                <span>{value}<span className="sr-only">점</span></span>
              </label>
            ))}
            {key === 'recovery' && <label className="option">
              <input type="radio" name={key} value="na" defaultChecked={Boolean(review && review.recovery === null)} required />
              <span>해당 없음</span>
            </label>}
          </div>
        </div>
      ))}
    </section>
    <details className="optional-info">
      <summary>추가 경험 정보 <span className="meta">확인 방식, 시기, 증상 등 (선택)</span></summary>
    <section>
      <div className="form-grid">
        <label className="field">확인 방식<select name="basis" defaultValue={review?.basis ?? 'unknown'}>{Object.entries(bases).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="field">알고 있는 원인<select name="cause" defaultValue={review?.cause_slug ?? ''}><option value="">모름 또는 해당 없음</option>{item.causes.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>
        <label className="field">경험 연도 (선택)<input name="year" placeholder="연도 입력" type="number" min={1900} max={new Date().getFullYear()} defaultValue={review?.year ?? ''} /></label>
        <label className="field">계절 (선택)<select name="season" defaultValue={review?.season ?? ''}><option value="">잘 모름</option>{Object.entries(seasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="field">경험 기간<select name="duration" value={duration} onChange={(event) => setDuration(event.target.value as keyof typeof durations)}>{Object.entries(durations).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        {duration === 'days' && <label className="field">회복까지 걸린 일수<input name="days" type="number" min={1} max={3650} defaultValue={review?.days ?? ''} required /></label>}
        <label className="field">경험 당시 연령대 (선택, 비공개)<select name="age_band" defaultValue={review?.age_band ?? ''}><option value="">선택 안 함</option><option value="under-18">18세 미만</option><option value="18-29">18–29세</option><option value="30-49">30–49세</option><option value="50-64">50–64세</option><option value="65-plus">65세 이상</option></select></label>
      </div>
      <p className="meta">알고 있는 범위에서 선택해 주세요. 증빙 자료는 필요하지 않아요.</p>
    </section>
    <section>
      <h2 id="symptom-title">겪은 증상 <span className="meta">(선택)</span></h2>
      <div className="symptom-options" role="group" aria-labelledby="symptom-title">
        {symptoms.map(({ slug, name }) => (
          <label className="option" key={slug}>
            <input type="checkbox" name="symptoms" value={slug} checked={Object.hasOwn(ratings, slug)}
              onChange={event => selectSymptom(slug, event.target.checked)} />
            <span>{name}</span>
          </label>
        ))}
      </div>
      {selected.length > 0 && <div className="intensity">
        <h3>증상별 강도 <span className="meta">(선택)</span></h3>
        <p className="meta">{intensity.map((label, i) => `${i + 1} ${label}`).join(' · ')}</p>
        {selected.map(({ slug, name }) => (
          <div className="intensity-row" key={slug}>
            <strong id={`symptom-${slug}`}>{name}</strong>
            <div className="rating-options" role="radiogroup" aria-labelledby={`symptom-${slug}`}>
              {intensity.map((label, i) => <label className="option" key={label}>
                <input type="radio" name={`severity:${slug}`} value={i + 1} checked={ratings[slug] === i + 1}
                  onChange={() => setRatings(previous => ({ ...previous, [slug]: i + 1 }))} />
                <span>{i + 1}<span className="sr-only">점 {label}</span></span>
              </label>)}
            </div>
            <button type="button" aria-label={`${name} 강도 지우기`} disabled={ratings[slug] == null}
              onClick={() => setRatings(previous => ({ ...previous, [slug]: null }))}>지우기</button>
          </div>
        ))}
      </div>}
      <label className="check">
        <input type="checkbox" name="symptom_answered" defaultChecked={review?.symptom_answered} />
        <span>증상 항목에 답했어요. 목록에 해당하는 증상이 없었다면 이 항목만 선택해 주세요.</span>
      </label>
    </section>
    </details>
    <section>
      <label className="field story">
        <span>경험 이야기 <span className="meta">20~3,000자</span></span>
        <textarea name="body" rows={5} minLength={20} maxLength={3000} defaultValue={review?.body ?? ''} required
          placeholder="증상이 일상에 어떤 영향을 주었는지, 회복 과정은 어땠는지 적어보세요." />
      </label>
      <p className="meta">이름, 연락처, 진료 문서나 다른 사람을 식별할 수 있는 내용을 넣지 마세요.</p>
      <label className="display-choice">공개 작성자 표시
        <select name="display" defaultValue={review?.anonymous === false ? 'nickname' : 'anonymous'}>
          <option value="anonymous">익명</option><option value="nickname">공개 닉네임</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" name="attest" required />
        <span>본인이 겪은 경험이며, 이 질병평이 누구에게나 공개되는 데 동의합니다.</span>
      </label>
      <div className="writer-actions">
        <button className="button secondary" type="button" onClick={(event) => showPreview(event.currentTarget.form)}>미리보기</button>
        <button className="button primary">{review ? '수정 저장' : '질병평 공개'}</button>
      </div>
      {preview && <div className="review-preview info-block" aria-live="polite">
        <h3>공개 미리보기 · {preview.author}</h3>
        {preview.rating > 0 ? <Stars value={preview.rating} /> : <p>만족도 미선택</p>}
        <details><summary>경험 정보</summary>
          {selected.length > 0 && <p>겪은 증상 · {selected.map(({ slug, name }) =>
            symptomLabel({ name, severity: ratings[slug] })).join(' · ')}</p>}
          <p className="meta">{preview.scores}</p>
        </details>
        <p className="review-body">{preview.body || '작성한 내용이 없어요.'}</p>
      </div>}
    </section>
  </ActionForm>;
}
