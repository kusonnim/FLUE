'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
  ['/search', '질병 검색'],
  ['/symptoms', '증상으로 찾기'],
  ['/shop', '포인트샵'],
  ['/support', '헬프센터'],
];

export function Navigation() {
  const path = usePathname();
  const inCatalog = path === '/' || path === '/classification' || /^\/(diseases|causes|reviews)\//.test(path);
  return (
    <nav className="main-nav" aria-label="주 메뉴">
      {links.map(([href, label]) => {
        const active = path.startsWith(href + '/') || (href === '/search' && inCatalog);
        return <Link key={href} href={href} aria-current={path === href ? 'page' : active ? 'location' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
