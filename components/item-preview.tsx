import { Tag } from 'lucide-react';

function Illustration({ slug }: { slug: string }) {
  switch (slug) {
    case 'nickname-change':
      return <>
        <rect x="13" y="22" width="43" height="34" rx="5" fill="white" />
        <path d="M20 31h12m-12 7h8m-8 10h8m12 0h7" />
        <g transform="rotate(36 46 31)">
          <path d="M40 44V13q0-4 4-4h4q4 0 4 4v31l-6 10z" fill="var(--fill)" />
          <path d="M40 44h12l-6 10zM40 17h12v5H40z" fill="white" />
          <path d="M44 26v14" stroke="white" />
        </g>
      </>;
    case 'profile-title':
      return <>
        <path d="M16 31H6l6 9-6 9h17v-8m33-10h10l-6 9 6 9H49v-8" fill="var(--fill)" />
        <path d="m16 43 7 6v-6m33 0-7 6v-6" fill="currentColor" />
        <rect x="15" y="21" width="42" height="22" rx="3" fill="var(--fill)" />
        <path d="M20 26h32" stroke="white" opacity=".7" />
        <path d="m36 20 4 8 9 1-6.5 6 1.5 9-8-4-8 4 1.5-9-6.5-6 9-1z" fill="#fff8dd" />
      </>;
    case 'quiet-badge':
      return <>
        <path d="m25 37-7 23 10-4 6 7 5-23m8-3 7 23-10-4-6 7-5-23" fill="var(--fill)" />
        <path d="M30 12q6-7 12 0 9-2 11 7 8 4 3 12 4 8-5 12-2 8-11 6-5 6-11-1-9 2-10-7-8-4-3-12-4-8 4-12 2-8 10-5Z" fill="var(--fill)" />
        <circle cx="36" cy="30" r="14" fill="white" />
        <path d="m36 20 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffd37e" />
      </>;
    case 'sage-accent':
      return <>
        <g transform="rotate(-9 36 36)">
          <rect x="14" y="14" width="37" height="46" rx="5" fill="white" />
          <path d="M22 14v46h-3a5 5 0 0 1-5-5V19a5 5 0 0 1 5-5Z" fill="var(--fill)" />
          <path d="M28 23h13m-13 6h8" />
        </g>
        <path d="M40 49C34 36 41 25 62 21c1 20-4 29-22 28Z" fill="var(--fill)" />
        <path d="m32 55 22-25m-8 9v-5m-2 8 7-1" />
      </>;
    default:
      return <Tag x={14} y={14} size={44} fill="var(--fill)" />;
  }
}

export function ItemPreview({ slug }: { slug: string }) {
  return <span className={`product-icon ${slug}`} aria-hidden>
    <svg viewBox="0 0 72 72" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="36" cy="62" rx="22" ry="3" fill="currentColor" opacity=".1" stroke="none" />
      <path d="M14 9v7m-3.5-3.5h7M60 50v6m-3-3h6" stroke="var(--fill)" />
      <Illustration slug={slug} />
    </svg>
  </span>;
}
