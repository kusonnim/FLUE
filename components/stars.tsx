import { Star } from 'lucide-react';
import { score } from '@/lib/model';

export function Average({ value }: { value: number | null }) {
  if (value === null) return <span className="unrated"><span aria-hidden>—</span><span className="sr-only">평가 없음</span></span>;
  return <span className="average"><span className="sr-only">평균 만족도 </span>
    <Star size={17} className="gold" fill="currentColor" aria-hidden />{score(value)}
  </span>;
}

export function Stars({ value }: { value: number }) {
  return <span className="stars" role="img" aria-label={`만족도 5점 만점에 ${value}점`}>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={17} aria-hidden
      className={i <= value ? 'gold' : 'unfilled'} fill={i <= value ? 'currentColor' : 'none'} />)}
  </span>;
}
