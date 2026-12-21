'use client';

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const ActiveBar = createContext<{ id: string; show: (id: string) => void } | null>(null);

export function RatingBar({ rating, height, description }: { rating: number; height: number; description: string }) {
  const id = useId();
  const active = useContext(ActiveBar)!;
  const visible = active.id === id;
  const hide = () => { if (visible) active.show(''); };
  return <button type="button" className="column" aria-label={`${rating}점, ${description}`}
    onPointerEnter={(event) => { if (event.pointerType === 'mouse') active.show(id); }}
    onPointerLeave={(event) => { if (event.pointerType === 'mouse') hide(); }}
    onFocus={() => active.show(id)}
    onBlur={hide} onClick={() => active.show(id)}>
    <span className="track" aria-hidden><span className="bar" style={{ height: `${height}%` }} /></span>
    {rating}
    {visible && <span role="tooltip" className="bar-tip" style={{ left: `${(rating - 1) * 25}%`, transform: `translateX(-${(rating - 1) * 25}%)` }}>
      {description}
    </span>}
  </button>;
}

export function ChartStrip({ children }: { children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);
  const [active, show] = useState('');
  const [edges, setEdges] = useState({ start: true, end: false });
  const [pieInView, setPieInView] = useState(true);
  useEffect(() => {
    const node = strip.current!;
    const pie = node.querySelector('.confirmation');
    if (!pie) return;
    // Don't reserve the full legend height when only bar charts are on screen.
    const observer = new IntersectionObserver(([entry]) => setPieInView(entry.isIntersecting), { root: node });
    observer.observe(pie);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!active) return;
    const dismiss = () => show('');
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [active]);

  useEffect(() => {
    const node = strip.current!;
    const update = () => setEdges({
      start: node.scrollLeft <= 1,
      end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 1,
    });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    node.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      node.removeEventListener('scroll', update);
    };
  }, []);

  function move(direction: -1 | 1) {
    const node = strip.current!;
    show('');
    // Match the end-aligned scroll snap points even at fractional column widths.
    const edge = node.getBoundingClientRect().right;
    const offsets = Array.from(node.children, (figure) => figure.getBoundingClientRect().right - edge);
    if (direction < 0) offsets.reverse();
    const distance = offsets.find((offset) => direction * offset > 1);
    if (distance !== undefined) node.scrollBy({ left: distance });
  }

  return <>
    <div className="chart-controls">
      <button type="button" aria-label="이전 차트" aria-disabled={edges.start} onClick={() => !edges.start && move(-1)}>
        <ChevronLeft size={18} aria-hidden />
      </button>
      <button type="button" aria-label="다음 차트" aria-disabled={edges.end} onClick={() => !edges.end && move(1)}>
        <ChevronRight size={18} aria-hidden />
      </button>
    </div>
    <ActiveBar.Provider value={{ id: active, show }}>
      <div className="chart-grid" ref={strip} data-pie-in-view={pieInView} onTouchMove={() => show('')}>{children}</div>
    </ActiveBar.Provider>
  </>;
}
