import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { PageIntro, SectionTitle } from '@/components/ui';
import { memberData } from '@/lib/member-data';
import { urlWith } from '@/lib/model';
import { shop } from '@/lib/queries';

export const metadata = { title: '포인트샵' };

export default async function ShopPage() {
  const [items, account] = await Promise.all([shop(), memberData()]);
  return <div className="wrap page stack"><PageIntro title="포인트샵" description="포인트로 공개 프로필과 질병평에 사용할 꾸미기 상품을 선택할 수 있어요." />
    <section className="panel padded account-summary"><div><h2>보유 포인트</h2><p className="muted">가입 인증, 첫 질병평 또는 승인된 항목 제안으로 포인트가 적립돼요.</p></div>
      {account ? <Link className="shop-price" href="/account#points">{account.balance.toLocaleString('ko-KR')} P</Link> : <Link className="button secondary" href={urlWith('/login', { next: '/shop' })}>로그인</Link>}</section>
    <div className="shop-grid">{items.map((item) => {
      const owned = account?.entitlements[item.slug] ?? 0;
      return (
        <article key={item.slug} className="panel padded">
          <h2>{item.name}</h2>
          <p className="muted">{item.description}</p>
          <div className="account-summary">
            <span className="shop-price">{item.price} P</span>
            {owned > 0 && <span className="tag">보유 {owned}개</span>}
          </div>
          {!account && <Link className="text-link" href={urlWith('/login', { next: '/shop' })}>로그인 후 구매</Link>}
          {account && (item.kind === 'consumable' || !owned) && (
            <details>
              <summary className="text-link">구매 확인</summary>
              <ActionForm task="buy" id={randomUUID()}>
                <input type="hidden" name="slug" value={item.slug} />
                <p>{item.price} P를 사용해 {item.name} 상품을 구매합니다.</p>
                <button className="button primary small" disabled={account.balance < item.price || Boolean(account.restriction)}>
                  {account.restriction ? '활동 제한 중' : account.balance < item.price ? '포인트 부족' : '구매하기'}
                </button>
              </ActionForm>
            </details>
          )}
          {account && item.kind === 'cosmetic' && owned > 0 && <Link className="text-link" href="/account#profile">내 계정에서 사용</Link>}
        </article>
      );
    })}</div>
    <section className="panel padded info-block"><SectionTitle title="포인트 이용 안내" /><p>기본 적립은 이메일 인증 가입 30 P, 질병별 첫 질병평 30 P, 승인된 항목 제안 20 P예요. 작성자가 질병평을 삭제하거나 운영진이 내리면 해당 질병평으로 받은 포인트가 회수돼요. 잔액이 부족해도 질병평을 삭제할 수 있어요.</p></section>
  </div>;
}
