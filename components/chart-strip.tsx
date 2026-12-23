'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useChartMotion } from './use-chart-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function ChartStrip({ children, revision }: { children: ReactNode; revision: string }) {
  const strip = useRef<HTMLDivElement>(null);
  useChartMotion(strip, revision);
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
    <div className="chart-grid" ref={strip} data-pie-in-view={pieInView}>{children}</div>
  </>;
}
