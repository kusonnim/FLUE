'use client';

import { startTransition, useActionState } from 'react';
import { ValidatedForm } from './validated-form';
import { communityAction, type FormState } from '@/app/actions';

export function FormFeedback({ state }: { state: FormState }) {
  return <>{state.error && <p className="feedback error" role="alert">{state.error}</p>}{state.message && <p className="feedback" role="status">{state.message}</p>}</>;
}

export function ActionForm({ children, task, id, action = communityAction, className = 'form' }: {
  children: React.ReactNode; task?: string; id?: string; action?: (state: FormState, form: FormData) => Promise<FormState>; className?: string;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return <ValidatedForm className={className} action={submit} aria-busy={pending} onSubmit={(event) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => submit(data));
  }}>
    {task && <input type="hidden" name="task" value={task} />}{id && <input type="hidden" name="id" value={id} />}
    <fieldset className="action-fields" disabled={pending}>{children}</fieldset>
    {pending && <span className="sr-only" role="status">처리 중</span>}
    {!pending && <FormFeedback state={state} />}
  </ValidatedForm>;
}
