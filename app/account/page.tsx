import Link from 'next/link';
import { signOut } from '@/app/actions';
import { ActionForm } from '@/components/action-form';
import { Empty, PageIntro, SectionTitle } from '@/components/ui';
import { memberData, requireMember } from '@/lib/member-data';
import { dateLabel, reportReasons } from '@/lib/model';
import { directory, shop } from '@/lib/queries';

const states: Record<string, string> = {
  open: '접수', resolved: '처리 완료', dismissed: '조치 없음', published: '공개', hidden: '숨김', removed: '내려감',
  accepted: '수용', rejected: '반려', approved: '승인', answered: '답변 완료',
};
const events: Record<string, string> = { registration: '이메일 인증 가입', review: '질병별 첫 질병평', reversal: '질병평 포인트 회수', restore: '질병평 복원', proposal: '항목 제안 승인', purchase: '포인트샵 구매', adjustment: '운영 조정' };
const decisions: Record<string, string> = { hide: '질병평 숨김', remove: '질병평 내림', warn: '운영 경고', restrict: '활동 제한' };
export const metadata = { title: '내 계정' };

export default async function AccountPage() {
  await requireMember('/account');
  const [account, items] = await Promise.all([memberData(), shop()]);
  if (!account) throw new Error('Account unavailable');
  const catalog = await directory(account.reviews.map((review) => review.condition_slug));
  return <div className="wrap narrow page stack account">
    <div className="account-summary"><PageIntro title="내 계정" /> <form action={signOut}><button className="button secondary small">로그아웃</button></form></div>
    {account.restriction && <p className="feedback error" role="status">{dateLabel(account.restriction)}까지 새 활동이 제한되어 있어요.</p>}
    <nav className="chips" aria-label="내 계정 메뉴">{[['profile','공개 프로필'],['reviews','내 질병평'],['points','포인트'],['reports','신고와 이의 제기'],['proposals','제안'],['inquiries','문의']].map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}{account.roles.length > 0 && <Link href="/admin">운영 도구</Link>}</nav>
    <section className="panel padded stack" id="profile"><SectionTitle title="공개 프로필" />
      <details><summary className="text-link">{account.profile.nickname} · 프로필 수정</summary>
      <ActionForm task="profile"><label className="field">닉네임<input name="nickname" minLength={2} maxLength={24} defaultValue={account.profile.nickname} required /></label>
        <p>{account.profile.nickname_changed ? `추가 변경권 ${account.entitlements['nickname-change'] ?? 0}개 보유. 개인정보 보호를 위한 변경은 헬프센터에 문의해 주세요.` : '첫 닉네임 변경은 무료예요.'}</p>
        <label className="field">꾸미기<select name="cosmetic" defaultValue={account.profile.cosmetic ?? ''}><option value="">사용 안 함</option>{items.filter((item) => item.kind === 'cosmetic' && account.entitlements[item.slug] > 0).map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label><button className="button primary small">프로필 저장</button>
      </ActionForm>
      </details>
    </section>
    <section className="panel padded" id="reviews"><SectionTitle title="내 질병평" />
      {account.reviews.length ? <ul className="plain-list">{account.reviews.map((review) => <li key={review.id} className="ticket"><div className="toolbar"><Link className="text-link" href={`/diseases/${review.condition_slug}#review-${review.id}`}>{catalog.find((item) => item.slug === review.condition_slug)?.name ?? review.condition_slug}</Link><small>{dateLabel(review.created_at)} · {states[review.state]}</small></div>
        {review.state === 'published' && <Link className="text-link" href={`/reviews/${review.id}/edit`}>수정</Link>}
        <details><summary className="text-link">질병평 삭제</summary><ActionForm task="delete_review" id={review.id}><label className="check"><input type="checkbox" name="confirm" required />이 질병평을 삭제합니다.</label><button className="button danger small">삭제 확인</button></ActionForm></details></li>)}</ul> : <Empty title="작성한 질병평이 없어요." />}
    </section>
    <section className="panel padded" id="points"><SectionTitle title="포인트 내역" link="/shop" label="포인트샵" /><p className="shop-price">{account.balance.toLocaleString('ko-KR')} P</p>
      {items.some((item) => account.entitlements[item.slug] > 0) && <div className="inventory">
        <h3>보유 상품</h3>
        {items.filter((item) => account.entitlements[item.slug] > 0).map((item) =>
          <span key={item.slug}>{item.name} {account.entitlements[item.slug]}개</span>)}
      </div>}
      <details><summary>적립 및 사용 내역</summary><ul className="plain-list">{account.ledger.map((entry) => <li key={entry.event_key} className="account-summary"><span>{events[entry.event]} <small className="muted">{dateLabel(entry.created_at)}</small></span><strong>{entry.amount > 0 ? '+' : ''}{entry.amount} P</strong></li>)}</ul></details>
    </section>
    <section className="panel padded" id="reports"><SectionTitle title="신고와 이의 제기" />
      {account.reports.length || account.moderation.length ? <ul className="plain-list">{account.reports.map((report) => <li key={report.id}><strong>{reportReasons[report.reason as keyof typeof reportReasons]}</strong> · {states[report.state]}{report.decision && <p>{report.decision}</p>}</li>)}
      {account.moderation.map((entry) => {
        const appeal = account.appeals.find((item) => item.moderation_id === entry.id);
        return <li key={entry.id} className="ticket"><strong>{decisions[entry.action]}</strong><p>{entry.reason}</p><small>{dateLabel(entry.created_at)}</small>
          {appeal ? <p>이의 제기 {states[appeal.state]}{appeal.decision && ` · ${appeal.decision}`}</p> : <details><summary className="text-link">이의 제기</summary><ActionForm task="appeal" id={entry.id}><label className="field">이의 제기 내용<textarea name="body" minLength={10} maxLength={1500} required /></label><button className="button secondary small">이의 제기 제출</button></ActionForm></details>}
        </li>;
      })}</ul> : <Empty title="신고 또는 운영 조치 내역이 없어요." />}
    </section>
    <section className="panel padded" id="proposals"><SectionTitle title="항목 제안" link="/proposals/new" label="제안하기" />
      {account.proposals.length ? <ul className="plain-list">{account.proposals.map((entry) => <li key={entry.id}><strong>{entry.name}</strong> · {states[entry.state]}{entry.decision && <p>{entry.decision}</p>}</li>)}</ul> : <Empty title="제안 내역이 없어요." />}
    </section>
    <section className="panel padded" id="inquiries"><SectionTitle title="비공개 문의" link="/support#contact" label="문의하기" />
      {account.inquiries.length ? <ul className="plain-list">{account.inquiries.map((entry) => <li key={entry.id} className="ticket"><strong>{entry.title} · {states[entry.state]}</strong><p className="body-text">{entry.body}</p>{entry.replies.map((reply) => <p className="feedback" key={reply.date}>운영 답변 · {reply.body}</p>)}</li>)}</ul> : <Empty title="문의 내역이 없어요." />}
    </section>
    <section className="panel padded info-block"><h2>계정 삭제</h2><p>계정을 삭제하면 본인의 질병평은 공개 목록에서 사라지고, 인증 계정과 계정에 연결된 기록이 삭제돼요.</p><details><summary className="text-link">계정 삭제 확인</summary><ActionForm task="delete_account"><label className="field">확인란에 ‘계정 삭제’ 입력<input name="confirm" required autoComplete="off" /></label><button className="button danger small">계정 삭제</button></ActionForm></details></section>
  </div>;
}
