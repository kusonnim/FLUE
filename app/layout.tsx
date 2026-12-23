import type { Metadata } from 'next';
import Link from 'next/link';
import { Navigation } from '@/components/navigation';
import { currentUser } from '@/lib/supabase';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'FLUE 플루 · 질병 경험 아카이브', template: '%s · FLUE' },
  description: '질병 정보를 찾고, 아팠던 경험을 읽고 나누는 곳. 플루의 건강정보와 질병평은 누구나 볼 수 있어요.',
};

function Wordmark() {
  return <Link href="/" className="wordmark" aria-label="FLUE 홈">FLUE</Link>;
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  return (
    <html lang="ko">
      <body>
        <a className="skip" href="#main">본문으로 건너뛰기</a>
        <header className="site-header">
          <div className="wrap header-inner">
            <Wordmark />
            <Navigation />
            <div className="header-actions">
              {user ? <Link className="text-link" href="/account">내 계정</Link> : <>
                <Link href="/login">로그인</Link>
                <Link className="text-link" href="/signup">회원가입</Link>
              </>}
            </div>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <div className="wrap footer-inner">
            <Wordmark />
            <nav aria-label="하단 메뉴">
              <Link href="/policies#terms">이용약관</Link>
              <Link href="/policies#privacy">개인정보 안내</Link>
              <Link href="/policies#community">커뮤니티 규칙</Link>
              <Link href="/support">헬프센터</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
