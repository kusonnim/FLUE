import { bases, metrics, score, seasons, type Statistics } from '@/lib/model';
import { ChartStrip } from './chart-strip';

const palette = ['#188477', '#72bfb2', '#e4b451', '#8291bf', '#cbd2da'];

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
  return <figure className="confirmation" tabIndex={0}>
    <div className="pie" aria-hidden style={{ background: segments.length === 1 ? entries[0].color : `conic-gradient(${segments.join(',')})` }} />
    <figcaption>
      <h3>경험 확인 방식 <span className="meta">본인 보고 · {stats.included}개</span></h3>
      <ul>
        {entries.map(({ label, color, count }) => {
          const percent = 100 * count / stats.included;
          return <li key={label}>
            <i style={{ backgroundColor: color }} aria-hidden />{label}
            <span>{count}개</span>
            <strong>{percent < 0.1 ? '0.1% 미만' : percent.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '%'}</strong>
          </li>;
        })}
      </ul>
      <p className="meta">작성자가 선택한 방식이며 별도 검증을 거치지 않았어요.</p>
    </figcaption>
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
            <div className="plot" tabIndex={0} role="img"
              aria-label={`${label} 점수 분포. ${data.bins.map((count, i) => `${i + 1}점 ${count}개`).join(', ')}`}>
              {data.bins.map((count, i) => <div key={i} className="column" aria-hidden>
                <div className="track">
                  <div className="bar" style={{ height: `${100 * count / data.count}%` }} />
                  <span className="bar-count">{count}개</span>
                </div>
                <span>{i + 1}</span>
              </div>)}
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
    <p className="chart-caption">막대는 응답 비율(0~100%)이며 ‘해당 없음’은 제외했어요.</p>
    <details className="extra-stats">
      <summary>회복 기간 · 증상 · 계절 보기</summary>
      <dl>
        <dt>평균 회복 기간</dt><dd>{duration.average === null ? '회복 일수 응답 없음' : `${duration.average.toFixed(1)}일 · 응답 ${duration.count}개`}</dd>
        <dt>보고된 증상</dt><dd>응답 {symptoms.count}개 · {symptoms.tags.map((tag) => `${tag.name} ${tag.count}개`).join(' · ') || '표시할 증상 없음'}</dd>
        <dt>경험 시기</dt><dd>{stats.seasons.map(({ name, count }) => `${seasons[name]} ${count}개`).join(' · ') || '계절 응답 없음'}</dd>
      </dl>
    </details>
  </>;
}
