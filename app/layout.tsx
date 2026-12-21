import type { Metadata } from 'next';
import Link from 'next/link';
import { Activity, UserRound } from 'lucide-react';
import { MobileNav } from '@/components/mobile-nav';
import { currentUser } from '@/lib/supabase';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'FLUE 플루 · 질병 경험 아카이브', template: '%s · FLUE' },
  description: '질병 정보를 찾고, 아팠던 경험을 읽고 나누는 곳. 플루의 건강정보와 질병평은 누구나 볼 수 있어요.',
};

const navigation = [['/search', '질병 검색'], ['/symptoms', '증상으로 찾기'], ['/shop', '포인트샵'], ['/support', '헬프센터']];

function Wordmark() {
  return <Link href="/" className="wordmark" aria-label="FLUE 홈"><span className="brand-mark"><Activity size={21} strokeWidth={2.5} /></span>FLUE<span className="brand-period">.</span></Link>;
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  return <html lang="ko"><body>
    <a className="skip" href="#main">본문으로 건너뛰기</a>
    <header className="site-header">
      <div className="wrap header-inner">
        <Wordmark />
        <nav className="main-nav" aria-label="주 메뉴">{navigation.map(([href, title]) => <Link key={href} href={href}>{title}</Link>)}</nav>
        <div className="header-actions">
          {user ? <Link className="button secondary small" href="/account"><UserRound size={16} /> 내 계정</Link> : <><Link className="header-login" href="/login">로그인</Link><Link className="button secondary small signup" href="/signup">회원가입</Link></>}
          <MobileNav links={navigation} guest={!user} />
        </div>
      </div>
    </header>
    <main id="main">{children}</main>
    <footer className="site-footer"><div className="wrap footer-inner">
      <div><Wordmark /><p>질병 정보를 찾고, 경험을 나누는 곳.</p></div>
      <nav aria-label="하단 메뉴"><Link href="/policies#terms">이용약관</Link><Link href="/policies#privacy">개인정보 안내</Link><Link href="/policies#community">커뮤니티 규칙</Link><Link href="/support">헬프센터</Link></nav>
    </div></footer>
  </body></html>;
}
