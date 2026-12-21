import { bases, metrics, score, seasons, type Statistics } from '@/lib/model';
import { ChartStrip } from './chart-strip';

const palette = ['#188477', '#72bfb2', '#e4b451', '#8291bf', '#cbd2da'];

function percentage(count: number, total: number) {
  const value = 100 * count / total;
  if (count && value < 0.1) return '0.1% 미만';
  if (count < total && value > 99.9) return '99.9% 초과';
  return value.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '%';
}

function Confirmation({ stats }: { stats: Statistics }) {
  const counts = stats.basis_counts;
  if (!counts || !stats.included) return null;
  const entries = (Object.keys(bases) as (keyof typeof bases)[]).map((key, index) => ({
    label: bases[key], color: palette[index], count: counts[key] ?? 0,
  })).filter(({ count }) => count > 0);
  // Do not chart a partial response from an older or inconsistent database.
  if (entries.reduce((total, row) => total + row.count, 0) !== stats.included) return null;
  const segments = entries.map(({ color, count }, index) => {
    const before = entries.slice(0, index).reduce((n, row) => n + row.count, 0);
    return `${color} ${100 * before / stats.included}% ${100 * (before + count) / stats.included}%`;
  });
  return <figure className="confirmation">
    <figcaption>
      <h3>경험 확인 방식</h3>
      <span className="meta">응답 {stats.included}개</span>
    </figcaption>
    <div className="pie" aria-hidden style={{ background: segments.length === 1 ? entries[0].color : `conic-gradient(${segments.join(',')})` }} />
    <ul>
      {entries.map(({ label, color, count }) => <li key={label}>
        <i style={{ backgroundColor: color }} aria-hidden /><span>{label}</span>
        <span>{count}개</span><strong>{percentage(count, stats.included)}</strong>
      </li>)}
    </ul>
  </figure>;
}

export function Charts({ stats }: { stats: Statistics }) {
  const { duration, symptoms } = stats;
  return <>
    <ChartStrip>
      {metrics.map(({ key, label, low, high }) => {
        const data = stats.metrics[key];
        return <figure className="chart" key={key}>
          <figcaption><h3>{label}</h3>
            <span className="chart-value">{score(data.average)}</span> <span className="meta">응답 {data.count}개</span>
          </figcaption>
          {data.count ? <>
            <div className="plot" role="group" aria-label={`${label} 점수 분포`}>
              {data.bins.map((count, i) => <span key={i} className="column" role="img"
                aria-label={`${i + 1}점, ${count}개 · ${percentage(count, data.count)}`}>
                <span className="track"><span className="bar" style={{ height: `${100 * count / data.count}%` }} /></span>
                {i + 1}
              </span>)}
            </div>
            <p className="scale">
              <span><span className="sr-only">1점 </span>{low}</span>
              <span><span className="sr-only">5점 </span>{high}</span>
            </p>
          </> : <p className="no-data">해당하는 응답 없음</p>}
        </figure>;
      })}
      <Confirmation stats={stats} />
    </ChartStrip>
    <p className="chart-caption">
      공개 질병평 {stats.total}개 중 {stats.included}개 · 막대는 ‘해당 없음’을 제외한 응답 비율(0~100%)이에요.
      {' '}경험과 확인 방식은 작성자의 자가 보고로, 별도 검증을 거치지 않았으며 의학적 중증도를 나타내지 않아요.
      {stats.included < 5 && ' 응답이 적어 개인차가 크게 반영될 수 있어요.'}
    </p>
    <details className="extra-stats">
      <summary>회복 기간 · 증상 · 계절</summary>
      <div className="extra-groups">
        <section>
          <h3>평균 회복 기간</h3>
          {duration.average === null ? <p>회복 일수 응답 없음</p> :
            <p><strong>{duration.average.toFixed(1)}일</strong> 응답 {duration.count}개</p>}
        </section>
        <section>
          <h3>보고된 증상 <span className="meta">응답 {symptoms.count}개</span></h3>
          {symptoms.tags.length ? <ul>{symptoms.tags.map(({ name, count }) =>
            <li key={name}>{name}<b>{count}개</b></li>)}</ul> : <p>표시할 증상 없음</p>}
        </section>
        <section>
          <h3>경험 계절</h3>
          {stats.seasons.length ? <ul>{stats.seasons.map(({ name, count }) =>
            <li key={name}>{seasons[name]}<b>{count}개</b></li>)}</ul> : <p>계절 응답 없음</p>}
        </section>
      </div>
    </details>
  </>;
}
