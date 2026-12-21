'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { Menu } from 'lucide-react';

export function MobileNav({ links, guest }: { links: string[][]; guest: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const toggle = useRef<HTMLElement>(null);
  const close = () => { if (menu.current) menu.current.open = false; };
  return <details ref={menu} className="mobile-menu" onKeyDown={(event) => {
    if (event.key === 'Escape' && menu.current?.open) { close(); toggle.current?.focus(); }
  }}><summary ref={toggle} aria-label="주 메뉴 열기"><Menu size={21} /></summary>
    <nav aria-label="모바일 주 메뉴">{links.map(([href, title]) => <Link key={href} href={href} onClick={close}>{title}</Link>)}{guest && <Link href="/signup" onClick={close}>회원가입</Link>}</nav>
  </details>;
}
