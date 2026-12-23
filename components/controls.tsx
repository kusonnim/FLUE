import Link from 'next/link';
import { ArrowDownUp, Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { urlWith } from '@/lib/model';
import { Dialog } from './dialog';
import { ValidatedForm } from './validated-form';

type Params = Record<string, string | number | undefined>;

export function HiddenParams({ params }: { params: Params }) {
  return Object.entries(params).map(([key, value]) => value === '' || value === undefined ? null :
    <input type="hidden" key={key} name={key} value={value} />);
}

export function Options({ title, trigger, options, selected, name, path, params = {} }: {
  title: string; trigger?: string; options: [string, string][]; selected: string; name: string; path: string; params?: Params;
}) {
  return <Dialog title={title} trigger={trigger ? <>{trigger} <ChevronDown size={15} /></> :
    <><ArrowDownUp size={15} /> 정렬{selected && <span className="active-dot" />}</>}>
    <nav className="choices" aria-label={title}>
      {options.map(([key, label]) => <Link key={key} href={urlWith(path, { ...params, [name]: key })}
        aria-current={selected === key ? 'true' : undefined} scroll={name !== 'metric'}>
        {label}{selected === key && <Check size={17} aria-hidden />}
      </Link>)}
    </nav>
  </Dialog>;
}

export function Filters({ path, params, count, children }: {
  path: string; params: Params; count: number; children: React.ReactNode;
}) {
  return <Dialog title="필터" trigger={<><SlidersHorizontal size={15} /> 필터{count > 0 && <b>{count}</b>}</>}>
    <ValidatedForm className="form" action={path} clientFilter={path.startsWith('/diseases/')}>
      <HiddenParams params={params} />
      {children}
      <div className="filter-actions">
        <Link className="text-link" href={urlWith(path, params)} scroll={!path.startsWith('/diseases/')}>필터 초기화</Link>
        <button className="button primary" type="submit">적용</button>
      </div>
    </ValidatedForm>
  </Dialog>;
}
