'use client';

import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { X } from 'lucide-react';

// A filter submission loads a fresh document. Its server-rendered dialog
// buttons cannot handle clicks until React attaches the event handlers.
const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function Dialog({ title, trigger, children, className = 'tool-button', onDismiss }: {
  title: string; trigger: ReactNode; children: ReactNode; className?: string; onDismiss?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} disabled={!ready} aria-haspopup="dialog" aria-controls={id} onClick={() => {
      setOpen(true);
      ref.current?.showModal();
    }}>{trigger}</button>
    <dialog id={id} ref={ref} aria-labelledby={id + '-title'} onClose={() => { setOpen(false); onDismiss?.(); }}
      onClick={(event) => {
        const target = event.target;
        if (target === event.currentTarget || (target instanceof Element && target.closest('a'))) ref.current?.close();
      }}>
      <div className="dialog-content">
        <div className="dialog-title">
          <h2 id={id + '-title'}>{title}</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="닫기"><X size={19} /></button>
        </div>
        {open && children}
      </div>
    </dialog>
  </>;
}
