import { useLayoutEffect, useRef, type RefObject } from 'react';

// Invert the x coordinate of cubic-bezier(.22, 1, .36, 1) for a shared
// timeline across the SVG, transforms and text. No work after the last frame.
function ease(t: number) {
  if (t <= 0 || t >= 1) return t;
  let low = 0, high = 1;
  for (let i = 0; i < 12; i++) {
    const u = (low + high) / 2;
    const x = 3 * (1 - u) ** 2 * u * .22 + 3 * (1 - u) * u ** 2 * .36 + u ** 3;
    if (x < t) low = u;
    else high = u;
  }
  return 1 - (1 - (low + high) / 2) ** 3;
}

function chart(node: HTMLElement) {
  const key = node.dataset.motion!;
  const extra = node.closest('.extra-stats') !== null;
  const segments = Array.from(node.querySelectorAll<SVGPathElement>('[data-share]'));
  const bars = Array.from(node.querySelectorAll<HTMLElement>('[data-ratio]'));
  const counter = node.querySelector<HTMLElement>('[data-average]');
  const target = segments.length ? segments.map(s => Number(s.dataset.share)) :
    bars.map(b => Number(b.dataset.ratio)).concat(counter ? [Number(counter.dataset.average)] : []);

  function paint(values: number[]) {
    let start = 0;
    segments.forEach((segment, i) => {
      segment.setAttribute('stroke-dashoffset', String(-start));
      segment.setAttribute('stroke-dasharray', values[i] + ' 100');
      start += values[i];
    });
    bars.forEach((bar, i) => {
      bar.style.transform = `scale${extra ? 'X' : 'Y'}(${values[i]})`;
    });
    if (counter) {
      const text = values[bars.length].toFixed(1);
      if (counter.textContent !== text) counter.textContent = text;
    }
    node.dataset.drawn = '';
  }
  return { node, key, target, extra, paint, pie: segments.length > 0 };
}

export function useChartMotion(strip: RefObject<HTMLDivElement | null>, revision: string) {
  // The last painted values survive filter updates, including interrupted runs.
  const displayed = useRef(new Map<string, number[]>());
  useLayoutEffect(() => {
    const grid = strip.current!;
    const panel = grid.closest('details')!;
    const extra = panel.querySelector<HTMLDetailsElement>('.extra-stats')!;
    const groups = Array.from(panel.querySelectorAll<HTMLElement>('[data-motion]'), chart);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const values = displayed.current;
    const started = new Set<string>();
    const running = new Map<string, (time: number) => boolean>();
    let frame = 0;
    for (const key of values.keys()) {
      if (!groups.some(group => group.key === key)) values.delete(key);
    }

    function tick(time: number) {
      frame = 0;
      for (const [key, update] of running) if (update(time)) running.delete(key);
      if (running.size) frame = requestAnimationFrame(tick);
    }

    function playVisible() {
      if (!panel.open) return;
      const bounds = grid.getBoundingClientRect();
      const now = performance.now();
      let delay = 0;
      for (const group of groups) {
        const { key, node, target, paint, pie } = group;
        if (started.has(key)) continue;
        if (group.extra) {
          if (!extra.open) continue;
        } else {
          const rect = node.getBoundingClientRect();
          if (!rect.width || rect.right <= bounds.left + 1 || rect.left >= bounds.right - 1) continue;
        }
        started.add(key);
        const previous = values.get(key);
        const from = previous?.length === target.length ? previous : target.map(() => 0);
        if (reduced.matches || target.every((n, i) => n === from[i])) {
          paint(target);
          values.set(key, target);
          continue;
        }
        const begin = now + delay;
        delay += 50;
        const update = (time: number) => {
          const progress = ease(Math.min(1, Math.max(0, (time - begin) / (pie ? 800 : 600))));
          let remaining = progress * 100;
          const next = progress === 1 ? target : target.map((end, i) => {
            // For a fresh pie, uncover fixed segments with one clockwise sweep.
            // On filtering, interpolate each slice and recompute adjacent offsets.
            if (pie && !previous) {
              const visible = Math.min(end, remaining);
              remaining -= visible;
              return visible;
            }
            return from[i] + (end - from[i]) * progress;
          });
          paint(next);
          values.set(key, next);
          return progress === 1;
        };
        update(now);
        running.set(key, update);
      }
      if (running.size && !frame) frame = requestAnimationFrame(tick);
    }

    function toggle(event: Event) {
      const disclosure = event.currentTarget as HTMLDetailsElement;
      if (!disclosure.open) {
        for (const { key, node } of groups) {
          if (!disclosure.contains(node)) continue;
          running.delete(key);
          started.delete(key);
          values.delete(key);
          delete node.dataset.drawn;
        }
      } else playVisible();
    }
    function finish() {
      if (!reduced.matches) return;
      for (const update of running.values()) update(Infinity);
      running.clear();
    }

    playVisible();
    const observer = new IntersectionObserver(playVisible, { root: grid, threshold: .01 });
    for (const group of groups) if (!group.extra) observer.observe(group.node);
    panel.addEventListener('toggle', toggle);
    extra.addEventListener('toggle', toggle);
    reduced.addEventListener('change', finish);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener('change', finish);
      panel.removeEventListener('toggle', toggle);
      extra.removeEventListener('toggle', toggle);
    };
  }, [strip, revision]);
}
