import Link from 'next/link';
import { Badge, ChevronRight, ExternalLink, ThumbsUp } from 'lucide-react';
import { ActionForm } from '@/components/action-form';
import { bases, dateLabel, durations, metrics, publicSource, reportReasons, seasons, symptomLabel, urlWith, type Review } from '@/lib/model';
import { ReviewMenu } from './review-menu';
import { Stars } from './stars';
import { currentUser } from '@/lib/supabase';

export function SourceLink({ url, date, reviewed = false }: { url: string | null; date: string | null; reviewed?: boolean }) {
  const href = publicSource(url);
  if (!href) return null;
  const host = new URL(href).hostname;
  const agency = host === 'kdca.go.kr' || host.endsWith('.kdca.go.kr');
  return (
    <>
      <a className="text-link" href={href} rel="noopener noreferrer">
        {agency ? '질병관리청 국가건강정보포털' : '건강정보 원문'} <ExternalLink size={13} />
      </a>
      {date && <span className="source-date">{reviewed ? '검토일' : '출처 확인일'} <time dateTime={date}>{dateLabel(date)}</time></span>}
    </>
  );
}

function Attribution({ review }: { review: Review }) {
  return (
    <span className="author">
      {review.author}
      {review.cosmetic === 'quiet-badge' && <Badge size={15} aria-label="기록 배지" />}
      {review.cosmetic === 'profile-title' && <span className="tag">기록하는 사람</span>}
    </span>
  );
}

function ReviewOptions({ review, login }: { review: Review; login: string | null }) {
  return <ReviewMenu edit={review.mine ? `/reviews/${review.id}/edit` : undefined} login={login}>
    {review.mine ? <ActionForm task="delete_review" id={review.id}>
        <label className="check"><input type="checkbox" name="confirm" required />공개 질병평을 삭제하고 지급된 포인트를 회수하는 데 동의합니다.</label>
        <button className="button danger small">질병평 삭제</button>
      </ActionForm> : !login && <ActionForm task="report" id={review.id}>
        <label className="field">신고 사유
          <select name="reason" required defaultValue="">
            <option value="" disabled>선택</option>
            {Object.entries(reportReasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="field">추가 설명 (선택)
          <textarea name="detail" rows={3} maxLength={1500} placeholder="연락처나 의료기록을 포함하지 마세요." />
        </label>
        <button className="button secondary small">비공개로 신고 제출</button>
      </ActionForm>}
  </ReviewMenu>;
}

function Helpful({ review, login }: { review: Review; login: string | null }) {
  const helpful = <><ThumbsUp size={14} aria-hidden />도움돼요 <b>{review.helpful}</b></>;
  if (review.mine) return <span>{helpful}</span>;
  if (login) return <Link href={login}>{helpful}</Link>;
  return <ActionForm task="reaction" id={review.id} className="inline-form">
    <input type="hidden" name="add" value={review.reacted ? 'false' : 'true'} />
    <button aria-pressed={review.reacted}>{helpful}</button>
  </ActionForm>;
}

export async function ReviewCard({ review, compact = false }: { review: Review; compact?: boolean }) {
  const user = await currentUser();
  const path = `/diseases/${review.slug}#review-${review.id}`;
  const login = user ? null : urlWith('/login', { next: path });
  const period = review.year ? `${review.year}년${review.season ? ` ${seasons[review.season]}` : ''}` : '경험 시기 미상';
  const excerpt = compact && review.body.length > 160;
  return (
    <article className={`review${review.cosmetic === 'sage-accent' ? ' sage' : ''}`} id={`review-${review.id}`}>
      <div className="review-top">
        <div className="review-byline">
          {compact && <Link className="subject" href={path}>{review.condition_name}</Link>}
          <Stars value={review.scores.overall!} />
          {!compact && <Attribution review={review} />}
        </div>
        <time dateTime={review.created_at}>{dateLabel(review.created_at)}</time>
        <ReviewOptions review={review} login={login} />
      </div>
      <p className="review-body">{excerpt ? `${review.body.slice(0, 160)}… ` : review.body}
        {excerpt && <Link className="text-link" href={path}>전문 보기 <ChevronRight size={14} /></Link>}
      </p>
      <div className="review-actions">
        <Helpful review={review} login={login} />
        {!compact && <details className="experience">
          <summary>경험 정보</summary>
          <div>
            <p>{period} · 본인 보고 {bases[review.basis]} · {review.duration === 'days' ? `회복까지 ${review.days}일` : durations[review.duration]}</p>
            {review.cause && <Link className="text-link" href={`/causes/${review.cause_slug}`}>{review.cause}</Link>}
            {review.symptoms.length > 0 && <p>겪은 증상 · {(review.symptom_details?.map(symptomLabel) ?? review.symptoms).join(' · ')}</p>}
            <p>{metrics.slice(1).map(({ key, label }) => `${label} ${review.scores[key] ?? '해당 없음'}`).join(' · ')}</p>
          </div>
        </details>}
      </div>
    </article>
  );
}
