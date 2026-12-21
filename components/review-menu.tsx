'use client';

import Link from 'next/link';
import { Ellipsis } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Dialog } from './dialog';

export function ReviewMenu({ edit, login, children }: { edit?: string; login: string | null; children: ReactNode }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  return <div className="review-menu" ref={menu} onKeyDown={(event) => {
    if (open && event.key === 'Escape' && !menu.current?.querySelector('dialog[open]')) close();
  }}>
    <button type="button" ref={trigger} className="more" aria-label="질병평 더보기"
      aria-expanded={open} aria-controls={id} onClick={(event) => {
        setAbove(window.innerHeight - event.currentTarget.getBoundingClientRect().bottom < 110);
        setOpen(!open);
      }}><Ellipsis size={20} aria-hidden /></button>
    <div id={id} className={`review-options${above ? ' above' : ''}`} hidden={!open}>
      {edit && <Link href={edit}>수정</Link>}
      {login ? <Link href={login}>신고</Link> :
        <Dialog title={edit ? '질병평 삭제' : '질병평 신고'} trigger={edit ? '삭제' : '신고'}
          className={edit ? 'remove' : 'report'} onDismiss={close}>{children}</Dialog>}
    </div>
  </div>;
}
