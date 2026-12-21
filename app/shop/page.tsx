import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { Badge, Feather, Palette, Tag } from 'lucide-react';
import { ActionForm } from '@/components/action-form';
import { Dialog } from '@/components/dialog';
import { memberData } from '@/lib/member-data';
import { urlWith } from '@/lib/model';
import { shop } from '@/lib/queries';

export const metadata = { title: '포인트샵' };
const icons = { 'nickname-change': Feather, 'profile-title': Tag, 'quiet-badge': Badge, 'sage-accent': Palette };
const login = urlWith('/login', { next: '/shop' });

export default async function ShopPage() {
  const [items, account] = await Promise.all([shop(), memberData()]);
  return <div className="wrap page reading shop">
    <header className="shop-head">
      <h1>포인트샵</h1>
      {account ? <Link className="shop-price" href="/account#points">{account.balance.toLocaleString('ko-KR')} P</Link> :
        <Link className="text-link" href={login}>로그인</Link>}
    </header>
    <ul className="shop-grid">{items.map((item) => {
      const owned = account?.entitlements[item.slug] ?? 0;
      const Icon = icons[item.slug as keyof typeof icons] ?? Tag;
      const preview = <span className={`product-icon ${item.slug}`}><Icon size={35} strokeWidth={1.6} aria-hidden /></span>;
      return <li key={item.slug}>
        <Dialog title={item.name} className="product" trigger={<>
          {preview}<strong>{item.name}</strong><span className="price">{item.price} P</span>
          {owned > 0 && <span className="owned">보유 {owned}개</span>}
        </>}>
          <div className="product-info">
            {preview}
            <p>{item.description}</p>
            <strong className="price">{item.price} P</strong>
            {owned > 0 && <p>보유 {owned}개 · <Link className="text-link" href="/account#profile">내 계정에서 사용</Link></p>}
            {!account ? <Link className="button primary" href={login}>로그인 후 구매</Link> :
              (item.kind === 'consumable' || !owned) && (
                account.restriction ? <p role="status">활동 제한 중에는 구매할 수 없어요.</p> :
                account.balance < item.price ? <p role="status">포인트 부족 · {item.price - account.balance} P가 더 필요해요.</p> :
                <ActionForm task="buy" id={randomUUID()}>
                  <input type="hidden" name="slug" value={item.slug} />
                  <p>{item.price} P를 사용해 구매할까요? 구매 후 {account.balance - item.price} P가 남아요.</p>
                  <button type="submit" className="button primary">구매하기</button>
                </ActionForm>
              )}
          </div>
        </Dialog>
      </li>;
    })}</ul>
    <details className="shop-policy">
      <summary>포인트 적립 및 사용 안내</summary>
      <p>기본 적립은 이메일 인증 가입 30 P, 질병별 첫 질병평 30 P, 승인된 항목 제안 20 P예요. 포인트로 프로필과 질병평을 꾸밀 수 있어요.</p>
      <p>작성자가 질병평을 삭제하거나 운영진이 내리면 해당 질병평으로 받은 포인트가 회수돼요. 잔액이 부족해도 질병평을 삭제할 수 있어요.</p>
    </details>
  </div>;
}
