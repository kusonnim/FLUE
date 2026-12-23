import Link from 'next/link';
import { authAction } from '@/app/actions';
import { ActionForm } from '@/components/action-form';
import { PageIntro } from '@/components/ui';
import { first, safeNext, urlWith, type Query } from '@/lib/model';
import { databaseConfig } from '@/lib/supabase';

const modes = { login: '로그인', signup: '회원가입', forgot: '비밀번호 재설정', update: '새 비밀번호 설정' };

export function AuthPage({ mode, query = {} }: { mode: keyof typeof modes; query?: Query }) {
  const next = safeNext(first(query.next));
  const configured = Boolean(databaseConfig());
  return <div className="wrap page"><div className="auth"><PageIntro title={modes[mode]} />
    <section className="padded stack">
      {first(query.notice) === 'expired' && <p role="alert" className="feedback error">링크가 만료되었거나 이미 사용됐어요.</p>}
      {configured && process.env.FLUE_AUTH_MAIL_MODE === 'team-only' && (mode === 'signup' || mode === 'forgot') &&
        <p className="feedback">지금은 운영팀 계정으로만 {mode === 'signup' ? '가입 인증' : '비밀번호 재설정'} 이메일을 받을 수 있어요. 일반 회원가입은 준비 중이에요.</p>}
      {!configured ? <p className="feedback">현재 공개 열람 모드예요. 질병 정보와 공개 질병평은 계속 읽을 수 있어요.</p> :
        <ActionForm action={authAction}>
          <input type="hidden" name="mode" value={mode} /><input type="hidden" name="next" value={next} />
          {mode !== 'update' && <label className="field">이메일<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>}
          {mode !== 'forgot' && <label className="field">비밀번호<input type="password" name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'login' ? undefined : '10자 이상'} minLength={mode === 'login' ? 1 : 10} required /></label>}
          {mode === 'signup' && <label className="check"><input type="checkbox" name="agree" required /><span><Link className="text-link" href="/policies">이용약관과 개인정보 안내</Link>를 확인했습니다.</span></label>}
          <button className="button primary">{mode === 'forgot' ? '재설정 이메일 보내기' : modes[mode]}</button>
        </ActionForm>}
      <nav className="detail-links" aria-label="계정 도움말">{mode === 'login' ? <><Link className="text-link" href={urlWith('/signup', { next })}>회원가입</Link><Link className="text-link" href="/forgot-password">비밀번호 재설정</Link></> : <Link className="text-link" href={urlWith('/login', { next })}>로그인으로 돌아가기</Link>}<Link className="text-link" href="/search">질병 정보 둘러보기</Link></nav>
    </section>
  </div></div>;
}
