import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { staffAction } from '@/app/actions';
import { ActionForm } from '@/components/action-form';
import { Empty, PageIntro, SectionTitle } from '@/components/ui';
import { memberData, requireMember } from '@/lib/member-data';
import { dateLabel, first, publicSource, reportReasons, type Query } from '@/lib/model';
import { search, shopDefaults } from '@/lib/queries';

type StaffQueue = {
  moderate: boolean; edit: boolean;
  reports: { id: string; review_id: string; reason: keyof typeof reportReasons; detail: string; review_body: string; review_state: string; condition_slug: string }[];
  appeals: { id: string; review_id: string; review_state: string; reason: string; body: string }[];
  inquiries: { id: string; title: string; body: string }[];
  proposals: { id: string; name: string; topic: string; aliases: string[]; kind: string; category: string; source_url: string; detail: string }[];
  health: { id: string; condition_slug: string; version: number; overview: string; source_url: string; state: string; checked_on: string | null }[];
  audit: { id: string; action: string; target: string; reason: string; created_at: string }[];
};
const reviewChoices = { hide: '숨기기', remove: '내리기', restore: '복원하기', warn: '작성자 경고', restrict: '작성자 활동 제한' };
const reviewStates: Record<string, string> = { published: '공개', hidden: '숨김', removed: '내려감', deleted: '삭제' };
const versionStates: Record<string,string> = { draft: '초안', reviewed: '검토 완료', published: '공개', retired: '이전 버전' };
export const metadata = { title: '운영 도구', robots: { index: false } };

function Reason({ label = '처리 사유' }: { label?: string }) {
  return <label className="field">{label}<textarea name="reason" rows={2} minLength={5} maxLength={1500} required /></label>;
}
function ReviewDecision({ report = false }: { report?: boolean }) {
  return <><label className="field">조치<select name="action" defaultValue={report ? 'dismiss' : 'hide'}>{report && <option value="dismiss">신고 종결</option>}{Object.entries(reviewChoices).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label><label className="field">활동 제한 일수 (제한 조치에만 사용)<input name="days" type="number" min={1} max={365} /></label><Reason /></>;
}

export default async function Admin({ searchParams }: { searchParams: Promise<Query> }) {
  const client = await requireMember('/admin');
  const [{ data, error }, account, query] = await Promise.all([client.rpc('staff_queue'), memberData(), searchParams]);
  if (error?.code === '42501' || !account?.roles.length) notFound();
  if (error) throw new Error('Staff queue unavailable');
  const queue = data as StaffQueue;
  const admin = account.roles.includes('admin');
  const clinical = account.roles.includes('clinical_reviewer');
  const term = first(query.q).slice(0,100).toLowerCase();
  const { items: catalog } = await search({ q: first(query.catalog) });
  const matches = (...values: string[]) => !term || values.some((value) => value.toLowerCase().includes(term));
  return <div className="wrap page stack admin"><PageIntro title="운영 도구" />
    <form className="filters" action="/admin"><label>대기열 검색<input name="q" defaultValue={term} maxLength={100} /></label><button className="button secondary small">검색</button><Link className="text-link" href="/admin">초기화</Link></form>
    {queue.moderate && <>
      <section className="panel padded stack"><SectionTitle title="신고 대기열" />
        {!queue.reports.some((report) => matches(report.condition_slug, report.reason, report.review_id,report.detail)) && <Empty title="표시할 신고가 없어요." />}
        {queue.reports.filter((report) => matches(report.condition_slug, report.reason, report.review_id,report.detail)).map((report) => <details key={report.id}><summary><strong>{reportReasons[report.reason]}</strong> · {report.condition_slug} <span className="tag">{reviewStates[report.review_state] ?? report.review_state}</span></summary>
          <p className="body-text">{report.detail}</p><blockquote className="body-text">{report.review_body}</blockquote><p className="muted">질병평 ID · {report.review_id}</p>
          <ActionForm action={staffAction} task="report" id={report.id}><ReviewDecision report /><button className="button primary small">신고 처리</button></ActionForm>
        </details>)}
        <details><summary>질병평 ID로 직접 조치</summary><ActionForm action={staffAction} task="review"><label className="field">질병평 ID<input name="id" required /></label><ReviewDecision /><button className="button primary small">조치 적용</button></ActionForm></details>
      </section>
      <section className="panel padded stack"><h2>이의 제기</h2>{!queue.appeals.some((item) => matches(item.review_id,item.reason)) && <Empty title="표시할 이의 제기가 없어요." />}
        {queue.appeals.filter((item) => matches(item.review_id,item.reason)).map((item) => <details key={item.id}><summary>{item.reason} <span className="tag">{reviewStates[item.review_state] ?? item.review_state}</span></summary><p className="body-text">{item.body}</p><ActionForm action={staffAction} task="appeal" id={item.id}><label className="field">결정<select name="action"><option value="reject">반려</option><option value="accept">수용</option></select></label><Reason /><button className="button primary small">이의 제기 처리</button></ActionForm></details>)}
      </section>
      <section className="panel padded stack"><h2>비공개 문의</h2>{!queue.inquiries.some((item) => matches(item.title,item.body)) && <Empty title="표시할 비공개 문의가 없어요." />}
        {queue.inquiries.filter((item) => matches(item.title,item.body)).map((item) => <details key={item.id}><summary>{item.title}</summary><p className="body-text">{item.body}</p><ActionForm action={staffAction} task="inquiry" id={item.id}><Reason label="비공개 답변" /><button className="button primary small">답변 등록</button></ActionForm></details>)}
      </section>
    </>}
    {queue.edit && <>
      <section className="panel padded stack"><h2>항목 제안</h2>{!queue.proposals.some((item) => matches(item.name,item.detail)) && <Empty title="표시할 제안이 없어요." />}
        {queue.proposals.filter((item) => matches(item.name,item.detail)).map((item) => <details key={item.id}><summary>{item.name} · {item.kind}</summary><p>{item.aliases.join(', ')}</p><p>{item.detail}</p><a className="text-link" href={publicSource(item.source_url)} rel="noopener noreferrer">제안 근거 열기</a>
          <ActionForm action={staffAction} task="proposal" id={item.id}><label className="field">결정<select name="action"><option value="reject">반려</option><option value="approve">승인</option></select></label>{item.topic !== 'correction' && <label className="field">승인 시 공개 주소용 식별자<input name="slug" pattern="[a-z0-9\-]+" placeholder="예: common-cold" /></label>}<Reason /><button className="button primary small">제안 처리</button></ActionForm></details>)}
      </section>
      <section className="panel padded stack"><h2>카탈로그 및 공지</h2>
        <form action="/admin" className="filters"><label>질병 항목 검색<input name="catalog" defaultValue={first(query.catalog)} maxLength={100} /></label><button className="button secondary small">검색</button></form>
        <details><summary>질병 항목 공개 상태</summary><ActionForm action={staffAction} task="catalog"><label className="field">질병 항목 식별자<input name="slug" list="catalog-slugs" required /></label><datalist id="catalog-slugs">{catalog.map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}</datalist><label className="field">공개 상태<select name="action"><option value="publish">공개</option><option value="unpublish">비공개</option></select></label><Reason /><button className="button primary small">변경 저장</button></ActionForm></details>
        <details><summary>공지 작성 또는 수정</summary><ActionForm action={staffAction} task="notice"><label className="field">주소용 식별자<input name="slug" pattern="[a-z0-9\-]+" required /></label><label className="field">제목<input name="title" minLength={3} maxLength={100} required /></label><label className="field">본문<textarea name="body" minLength={10} maxLength={5000} required /></label><label className="field">공개 상태<select name="action"><option value="draft">비공개 초안</option><option value="publish">공개</option></select></label><Reason /><button className="button primary small">공지 저장</button></ActionForm></details>
      </section>
    </>}
    {(queue.edit || clinical) && <section className="panel padded stack"><h2>건강정보 버전</h2>
      {!queue.health.some((version) => matches(version.condition_slug)) && <Empty title="표시할 버전이 없어요." />}
      {queue.edit && <details><summary>건강정보 초안 작성</summary><ActionForm action={staffAction} task="health_draft"><label className="field">질병 항목<input name="slug" list="catalog-slugs" required /></label><label className="field">본문<textarea name="body" required rows={5} /></label><label className="field">검토할 출처<input type="url" name="source" required /></label><Reason /><button className="button secondary small">검토용 초안 저장</button></ActionForm></details>}
      {queue.health.filter((version) => matches(version.condition_slug)).map((version) => <details key={version.id}><summary>{version.condition_slug} · 버전 {version.version} <span className="tag">{versionStates[version.state]}</span></summary><p className="body-text">{version.overview}</p><a className="text-link" href={publicSource(version.source_url)}>건강정보 출처</a>
        {clinical && version.state === 'draft' && <ActionForm task="health_review" action={staffAction} id={version.id}><Reason /><button className="button secondary small">임상 검토 완료</button></ActionForm>}
        {admin && (version.state === 'reviewed' || version.state === 'retired') && <ActionForm task="health_publish" action={staffAction} id={version.id}><Reason /><button className="button secondary small">이 버전 공개</button></ActionForm>}
      </details>)}
    </section>}
    {admin && <section className="panel padded stack"><h2>포인트 및 상품</h2><details><summary>포인트 조정</summary><ActionForm action={staffAction} task="adjustment"><input type="hidden" name="request_id" value={randomUUID()} /><label className="field">작성자 확인용 질병평 ID<input name="id" required /></label><label className="field">조정 포인트<input type="number" name="amount" min={-10000} max={10000} required /></label><Reason /><button className="button secondary small">조정 적용</button></ActionForm></details>
      <details><summary>적립 설정</summary><ActionForm action={staffAction} task="rates"><label className="field">적립 종류<select name="slug"><option value="registration">가입</option><option value="review">첫 질병평</option><option value="proposal">제안 승인</option></select></label><label className="field">적립 포인트<input type="number" name="amount" min={0} max={10000} required /></label><Reason /><button className="button secondary small">설정 저장</button></ActionForm></details>
      <details><summary>상품 가격과 판매 상태</summary><ActionForm action={staffAction} task="shop"><label className="field">상품<select name="slug">{shopDefaults.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label><label className="field">상태<select name="action"><option value="activate">판매 중</option><option value="deactivate">판매 중지</option></select></label><label className="field">가격<input type="number" name="amount" min={1} max={10000} required /></label><Reason /><button className="button secondary small">상품 저장</button></ActionForm></details>
    </section>}
    <section className="panel padded"><h2>최근 감사 기록</h2>{queue.audit.length ? <ul className="plain-list">{queue.audit.map((entry) => <li key={entry.id}><strong>{entry.action}</strong> · {dateLabel(entry.created_at)}<p>{entry.reason}</p></li>)}</ul> : <Empty title="감사 기록이 없어요." />}</section>
  </div>;
}
