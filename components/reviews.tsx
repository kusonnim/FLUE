import Link from 'next/link';
import { Badge, ChevronRight, ExternalLink } from 'lucide-react';
import { ActionForm } from '@/components/action-form';
import { bases, dateLabel, durations, metrics, publicSource, reportReasons, score, seasons, urlWith, type Review, type Statistics } from '@/lib/model';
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

function ReviewActions({ review, login }: { review: Review; login: string | null }) {
  const helpful = <>도움돼요 <b>{review.helpful}</b></>;
  if (review.mine) {
    return (
      <>
        <span>{helpful}</span>
        <Link href={`/reviews/${review.id}/edit`}>수정</Link>
        <details>
          <summary>질병평 삭제</summary>
          <ActionForm task="delete_review" id={review.id}>
            <label className="check"><input type="checkbox" name="confirm" required />공개 질병평을 삭제하고 지급된 포인트를 회수하는 데 동의합니다.</label>
            <button className="button danger small">질병평 삭제</button>
          </ActionForm>
        </details>
      </>
    );
  }
  if (login) return <><Link href={login}>{helpful}</Link><Link href={login}>신고</Link></>;
  return (
    <>
      <ActionForm task="reaction" id={review.id} className="inline-form">
        <input type="hidden" name="add" value={review.reacted ? 'false' : 'true'} />
        <button aria-pressed={review.reacted}>{helpful}</button>
      </ActionForm>
      <details>
        <summary>신고</summary>
        <ActionForm task="report" id={review.id}>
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
        </ActionForm>
      </details>
    </>
  );
}

export async function ReviewCard({ review, showCondition = false, compact = false }: { review: Review; showCondition?: boolean; compact?: boolean }) {
  const user = await currentUser();
  const path = `/diseases/${review.slug}#review-${review.id}`;
  const period = review.year ? `${review.year}년${review.season ? ` ${seasons[review.season]}` : ''}` : '경험 시기 미상';
  const excerpt = compact && review.body.length > 180;
  return (
    <article className={`review${review.cosmetic === 'sage-accent' ? ' sage' : ''}`} id={`review-${review.id}`}>
      <div className="review-top">
        {showCondition ? <Link className="review-subject" href={path}>{review.condition_name}</Link> : <Attribution review={review} />}
        <span className="tag">{period}</span>
        <span className="meta">본인 보고 · {bases[review.basis]} · {review.duration === 'days' ? `회복까지 ${review.days}일` : durations[review.duration]}</span>
        {review.cause && <Link className="text-link" href={`/causes/${review.cause_slug}`}>{review.cause}</Link>}
        <time dateTime={review.created_at}>{dateLabel(review.created_at)}</time>
      </div>
      <div className="metric-chips">
        {metrics.map(({ key, short, burden }) => {
          const value = review.scores[key];
          return <span key={key} className={burden && value !== null && value >= 4 ? 'burden' : ''}>{short} <b>{value ?? '해당 없음'}</b></span>;
        })}
      </div>
      <p className="review-body">{excerpt ? `${review.body.slice(0, 180)}… ` : review.body}
        {excerpt && <Link className="text-link" href={path}>전문 보기 <ChevronRight size={14} /></Link>}
      </p>
      {review.symptoms.length > 0 && (
        <div className="symptom-tags" aria-label="보고된 증상">
          {review.symptoms.map((name) => <span key={name}>#{name}</span>)}
        </div>
      )}
      <div className="review-actions">
        <ReviewActions review={review} login={user ? null : urlWith('/login', { next: path })} />
        {showCondition && <Attribution review={review} />}
      </div>
    </article>
  );
}

export function Charts({ stats }: { stats: Statistics }) {
  const duration = stats.duration;
  const symptoms = stats.symptoms;
  return (
    <>
      <div className="chart-grid">
        {metrics.map(({ key, label, burden, low, high }) => {
          const data = stats.metrics[key];
          return (
            <figure key={key} className={burden ? 'chart burden' : 'chart'}>
              <figcaption>
                <h3>{label}</h3>
                <div className="chart-value">
                  <strong>{score(data.average)}</strong>
                  <span>응답 {data.count}개</span>
                </div>
              </figcaption>
              {data.count ? (
                <table>
                  <caption className="sr-only">{label} 1점부터 5점까지 응답 수</caption>
                  <tbody>{data.bins.map((count, index) => (
                    <tr key={index}>
                      <th scope="row">{index + 1}점</th>
                      <td><span className="bar-track" aria-hidden="true"><span className="bar" style={{ width: `${100 * count / data.count}%` }} /></span></td>
                      <td>{count}<span className="sr-only">개</span></td>
                    </tr>
                  ))}</tbody>
                </table>
              ) : <p className="meta">해당하는 응답 없음</p>}
              <p className="chart-note">1 {low} · 5 {high}</p>
            </figure>
          );
        })}
      </div>
      <div className="stats-extra">
        <div>
          <h3>평균 회복 기간</h3>
          {duration.average === null ? '회복 일수 응답 없음' : <>{duration.average.toFixed(1)}일 <span className="meta">· 일수 응답 {duration.count}개</span></>}
        </div>
        <div>
          <h3>보고된 증상 <span className="meta">응답 {symptoms.count}개</span></h3>
          {symptoms.tags.map((tag) => `${tag.name} ${tag.count}개`).join(' · ') || '표시할 증상 없음'}
        </div>
        <div>
          <h3>경험 시기 <span className="meta">계절 응답 {stats.seasons.reduce((total, entry) => total + entry.count, 0)}개</span></h3>
          {stats.seasons.map(({ name, count }) => `${seasons[name]} ${count}개`).join(' · ') || '계절 응답 없음'}
        </div>
      </div>
    </>
  );
}
