'use client';

import { useRouter } from 'next/navigation';

import { useId, useState, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type Issue = { id: string; message: string; target: Element };

function problem(control: Control, form: HTMLFormElement) {
  const { validity, type, name, required } = control;
  const value = type === 'password' ? control.value : control.value.trim();
  const selected = (key: string) => (form.elements.namedItem(key) as Control | null)?.value;
  if (name === 'symptoms' && !form.querySelector('[name="symptoms"]:checked')) {
    return '겪은 증상을 하나 이상 선택해 주세요. 증상이 없었다면 무증상을 선택해 주세요.';
  }
  if (name.startsWith('severity:') && validity.valueMissing) return '이 증상의 강도를 선택해 주세요.';
  if (validity.badInput || validity.stepMismatch) return '정수로 입력해 주세요.';
  if (validity.valueMissing || (required && !value)) {
    if (type === 'checkbox') return '확인란을 선택해 주세요.';
    if (type === 'radio') return '평가를 선택해 주세요.';
    return control instanceof HTMLSelectElement ? '항목을 선택해 주세요.' : '필수 항목을 입력해 주세요.';
  }
  if (name === 'year' && form.elements.namedItem('attest') && selected('season') && !value) return '계절을 선택하려면 경험 연도도 입력해 주세요.';
  if (name === 'days' && selected('action') === 'restrict' && !value) return '활동 제한 일수를 입력해 주세요.';
  if (name === 'slug' && selected('action') === 'approve' && !value) return '승인할 항목의 식별자를 입력해 주세요.';
  if (name === 'confirm' && selected('task') === 'delete_account' && value !== '계정 삭제') return '‘계정 삭제’를 입력해 주세요.';
  if (!value) return;
  if (validity.typeMismatch || validity.patternMismatch) {
    if (type === 'email') return '이메일 주소를 확인해 주세요.';
    if (type === 'url') return '출처의 전체 주소를 https://로 시작해 입력해 주세요.';
    return '영문 소문자, 숫자와 하이픈만 사용해 주세요.';
  }
  if (control instanceof HTMLInputElement) {
    if (validity.rangeOverflow) return `${control.max} 이하로 입력해 주세요.`;
    if (validity.rangeUnderflow) return `${control.min} 이상으로 입력해 주세요.`;
  }
  if (!(control instanceof HTMLSelectElement) && value.length < control.minLength) {
    return `${control.minLength}자 이상 입력해 주세요.`;
  }
  if (!validity.valid) return '입력한 값을 확인해 주세요.';
}

export function ValidatedForm({ children, onSubmit, clientFilter, ...props }: ComponentProps<'form'> & { clientFilter?: boolean }) {
  const router = useRouter();
  const prefix = useId();
  const [issues, setIssues] = useState<Issue[]>([]);

  function validate(form: HTMLFormElement) {
    const errors = new Map<string, Issue>();
    let first: Control | undefined;
    for (const control of Array.from(form.elements)) {
      if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement)) continue;
      if (!control.willValidate) continue;
      const message = problem(control, form);
      const id = `${prefix}-${control.name}`;
      if (!message) {
        control.removeAttribute('aria-invalid');
        control.removeAttribute('aria-errormessage');
        continue;
      }
      first ??= control;
      control.setAttribute('aria-invalid', 'true');
      control.setAttribute('aria-errormessage', id);
      // Checkbox and radio groups each share one inline error.
      const target = control.closest('[role="radiogroup"], .symptom-options') ?? control.closest('label') ?? form;
      errors.set(control.name, { id, message, target });
    }
    setIssues([...errors.values()]);
    return first;
  }

  return (
    <form {...props} ref={(form) => { if (form) form.noValidate = true; }}
      onChange={(event) => {
        if (!issues.length) return;
        const form = event.currentTarget;
        // Symptom changes mount or remove required radio groups in this render.
        if (event.target instanceof HTMLInputElement && event.target.name === 'symptoms') {
          queueMicrotask(() => validate(form));
        } else validate(form);
      }}
      onSubmit={(event) => {
        const first = validate(event.currentTarget);
        if (first) {
          event.preventDefault();
          const disclosure = first.closest('details');
          if (disclosure) disclosure.open = true;
          first.focus();
          return;
        }
        if (clientFilter && typeof props.action === 'string') {
          event.preventDefault();
          const form = event.currentTarget;
          const params = new URLSearchParams();
          for (const [name, value] of new FormData(form)) {
            if (typeof value === 'string' && value) params.set(name, value);
          }
          form.closest('dialog')?.close();
          router.push(params.size ? `${props.action}?${params}` : props.action, { scroll: false });
        }
        onSubmit?.(event);
      }}>
      {issues.length > 0 && <div className="feedback error" role="alert">표시된 항목 {issues.length}개를 확인해 주세요.</div>}
      {children}
      {issues.map(({ id, message, target }) => createPortal(<span id={id} className="field-error">{message}</span>, target, id))}
    </form>
  );
}
