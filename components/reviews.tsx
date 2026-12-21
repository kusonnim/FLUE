import Link from 'next/link';
import { BadgeCheck, ChevronRight, ExternalLink, Flag, ThumbsUp } from 'lucide-react';
import { ActionForm } from '@/components/action-form';
import { Empty, SectionTitle } from '@/components/ui';
import { bases, dateLabel, durations, metrics, publicSource, reportReasons, score, seasons, urlWith, type Review, type Statistics } from '@/lib/model';
import { currentUser } from '@/lib/supabase';

export function SourceLink({ url, date, reviewed = false }: { url: string | null; date: string | null; reviewed?: boolean }) {
  const href = publicSource(url);
  const host = href ? new URL(href).hostname : '';
  return href ? <div><a className="text-link" href={href} rel="noopener noreferrer">{host === 'kdca.go.kr' || host.endsWith('.kdca.go.kr') ? '질병관리청 국가건강정보포털' : '건강정보 원문'} <ExternalLink size={14} /></a>
    {date && <p className="source-date">{reviewed ? '검토일' : '출처 확인일'} {dateLabel(date)}</p>}</div> : null;
}

export async function ReviewCard({ review, showCondition = false, compact = false }: { review: Review; showCondition?: boolean; compact?: boolean }) {
  const user = await currentUser();
  const path = `/diseases/${review.slug}#review-${review.id}`;
  const login = urlWith('/login', { next: path });
  const period = review.year ? `${review.year}년${review.season ? ` ${seasons[review.season]}` : ''}` : '경험 시기 미상';
  return <article className={`panel review${review.cosmetic === 'sage-accent' ? ' sage' : ''}`} id={`review-${review.id}`}>
    <div className="review-top"><strong>{showCondition && <><Link className="text-link" href={path}>{review.condition_name}</Link> · </>}{review.author} {review.cosmetic === 'quiet-badge' && <BadgeCheck size={15} aria-label="기록 배지" />}{review.cosmetic === 'profile-title' && <span className="chip">기록하는 사람</span>}</strong><time dateTime={review.created_at}>{dateLabel(review.created_at)}</time></div>
    <p className="review-meta">{period} · 본인 보고 {bases[review.basis]} · {review.duration === 'days' ? `회복까지 ${review.days}일` : durations[review.duration]}{review.cause && <> · <Link className="text-link" href={`/causes/${review.cause_slug}`}>{review.cause}</Link></>}</p>
    <div className="metric-chips">{metrics.map(({ key, short }) => <span className="chip" key={key}>{short} {review.scores[key] ?? '해당 없음'}</span>)}</div>
    {review.symptoms.length > 0 && <p className="review-meta">보고된 증상 · {review.symptoms.join(', ')}</p>}
    <p className="review-body">{compact && review.body.length > 150 ? `${review.body.slice(0, 150)}…` : review.body}</p>
    {compact && review.body.length > 150 && <Link className="text-link" href={path}>질병평 전문 <ChevronRight size={15} /></Link>}
    <div className="review-actions">
      {review.mine ? <><span><ThumbsUp size={14} /> 도움돼요 {review.helpful}</span><Link className="text-link" href={`/reviews/${review.id}/edit`}>수정</Link></> : user ?
        <ActionForm task="reaction" id={review.id} className="inline-form"><input type="hidden" name="add" value={review.reacted ? 'false' : 'true'} /><button className="button secondary small" aria-pressed={review.reacted}><ThumbsUp size={14} /> 도움돼요 {review.helpful}</button></ActionForm> : <Link className="button secondary small" href={login}><ThumbsUp size={14} /> 도움돼요 {review.helpful}</Link>}
      {!review.mine && !user && <Link className="text-link" href={login}><Flag size={14} /> 신고</Link>}
      {review.mine && <details><summary>질병평 삭제</summary><ActionForm task="delete_review" id={review.id}><label className="check"><input type="checkbox" name="confirm" required />공개 질병평을 삭제하고 지급된 포인트를 회수하는 데 동의합니다.</label><button className="button danger small">질병평 삭제</button></ActionForm></details>}
      {!review.mine && user && <details><summary><Flag size={14} /> 신고</summary><ActionForm task="report" id={review.id}>
        <label className="field">신고 사유<select name="reason" required defaultValue=""><option value="" disabled>선택</option>{Object.entries(reportReasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="field">추가 설명 (선택)<textarea name="detail" rows={3} maxLength={1500} placeholder="연락처나 의료기록을 포함하지 마세요." /></label>
        <button className="button secondary small">비공개로 신고 제출</button>
      </ActionForm></details>}
    </div>
  </article>;
}

export function Charts({ stats }: { stats: Statistics }) {
  return <>
    <SectionTitle title="경험 통계" description={`자가 보고 경험 ${stats.included}개 집계 · 공개 질병평 총 ${stats.total}개`} />
    {!stats.included ? <Empty title="선택한 조건의 질병평이 없어요.">다른 필터를 적용하거나 첫 질병평을 남겨보세요.</Empty> : <>
      <p className="chart-note">1–5점 응답 분포이며, 의료적 중증도를 평가하지 않아요. 해당 없음 응답은 그 지표에서 제외해요.</p>
      <div className="chart-grid">{metrics.map(({ key, label, burden, low, high }) => {
        const data = stats.metrics[key];
        return <figure key={key} className="chart"><figcaption><span>{label}<br /><small>응답 {data.count}개</small></span><strong>{score(data.average)}</strong></figcaption>
          {data.count ? <table><caption className="sr-only">{label} 1점부터 5점까지 응답 수</caption><tbody>{data.bins.map((count, index) => <tr key={index}><th scope="row">{index + 1}점</th><td><span className="bar-track" aria-hidden="true"><span className={`bar${burden ? ' burden' : ''}`} style={{ width: `${100 * count / data.count}%` }} /></span></td><td>{count}개</td></tr>)}</tbody></table> : <p className="muted">집계할 수 있는 응답이 없어요.</p>}
          <p className="chart-note">1 {low} · 5 {high}</p>
        </figure>;
      })}</div>
      <div className="stats-extra">
        <div><h3>평균 회복 기간</h3><p>{stats.duration.average === null ? '기간 응답 없음' : `${stats.duration.average.toFixed(1)}일`}</p><small>회복 일수를 적은 {stats.duration.count}개 응답</small></div>
        <div><h3>보고된 증상</h3><p>{stats.symptoms.tags.map((tag) => `${tag.name} ${tag.count}개`).join(' · ') || '표시할 증상 없음'}</p><small>증상 문항에 답한 {stats.symptoms.count}개 응답</small></div>
        <div><h3>경험 시기</h3><p>{stats.seasons.map(({ name, count }) => `${seasons[name]} ${count}개`).join(' · ') || '계절 응답 없음'}</p><small>계절을 선택한 응답만 집계</small></div>
      </div>
    </>}
  </>;
}
