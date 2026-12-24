'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { checkBotId } from 'botid/server';
import { authMailEnabled } from '@/lib/database-config';
import { db, currentUser } from '@/lib/supabase';
import { metrics, safeNext, urlWith } from '@/lib/model';

export type FormState = { error?: string; message?: string };
const authUnavailable = '계정 기능을 사용하려면 서비스 데이터베이스 설정이 필요합니다.';
const errors: Record<string, string> = {
  account_restricted: '이 계정은 현재 새 활동이 제한되어 있어요.', membership_required: '다시 로그인해 주세요.',
  review_rate_limit: '질병평 작성과 수정은 1분에 3회까지 가능해요. 잠시 후 다시 시도해 주세요.',
  invalid_symptoms: '선택한 증상과 증상별 강도를 확인해 주세요.',
  daily_limit: '오늘 제출할 수 있는 횟수를 넘었어요. 내일 다시 시도해 주세요.', insufficient_points: '포인트가 부족해요.',
  duplicate_review: '같은 질병에 동일한 내용의 질병평이 이미 있어요.', duplicate_proposal: '같은 이름의 제안이나 항목이 이미 있어요.',
  nickname_entitlement_required: '추가 닉네임 변경에는 변경권이 필요해요.', review_unavailable: '이 질병평에 해당 작업을 할 수 없어요.',
  condition_unavailable: '해당 질병 항목을 찾을 수 없어요.', already_owned: '이미 보유한 상품이에요.',
  reason_required: '처리 사유를 5자 이상 입력해 주세요.', invalid_cause: '해당 질병에 연결된 공개 원인을 선택해 주세요.',
  attestation_required: '본인의 경험과 공개 여부를 확인해 주세요.', invalid_year: '경험 연도를 확인해 주세요.',
  item_unavailable: '이 상품을 현재 사용할 수 없어요.', request_unavailable: '이미 처리되었거나 접근할 수 없는 요청이에요.',
};
function actionError(error: { message: string; code?: string }): FormState {
  return { error: errors[error.message] ?? (error.code === '23505' ? '이미 사용 중인 이름 또는 제출한 항목이에요.' : '요청을 처리하지 못했어요. 입력값을 확인하고 다시 시도해 주세요.') };
}
function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}
const checked = (form: FormData, name: string) => form.get(name) === 'on';
async function checkSubmission(): Promise<FormState | null> {
  if (process.env.NEXT_PUBLIC_FLUE_BOTID !== '1') return null;
  try {
    const result = await checkBotId({ advancedOptions: { checkLevel: 'basic' } });
    if (result.isHuman) return null;
  } catch {
    // A failed challenge must not silently bypass protection.
  }
  return { error: '자동 요청 방지 확인에 실패했어요. 페이지를 새로고침하고 다시 시도해 주세요.' };
}
const integer = (form: FormData, name: string) => /^\d+$/.test(field(form, name)) ? Number(field(form, name)) : null;

export async function authAction(_: FormState, form: FormData): Promise<FormState> {
  const client = await db();
  if (!client) return { error: authUnavailable };
  const mode = field(form, 'mode');
  const mail = authMailEnabled();
  if (!mail && (mode === 'forgot' || mode === 'update')) return { error: '현재 비밀번호 재설정을 지원하지 않아요.' };
  if (mode === 'signup' || mode === 'login' || mode === 'forgot') {
    const blocked = await checkSubmission();
    if (blocked) return blocked;
  }
  const email = field(form, 'email');
  const password = typeof form.get('password') === 'string' ? String(form.get('password')) : '';
  const next = safeNext(field(form, 'next'));
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  if (mode === 'login') {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error?.status === 429) return { error: '로그인 요청이 많아요. 잠시 후 다시 시도해 주세요.' };
    if (error) return { error: mail && error.code === 'email_not_confirmed' ? '이메일 인증 링크를 확인해 주세요.' : '이메일 또는 비밀번호를 확인해 주세요.' };
    redirect(next);
  }
  if ((mode === 'signup' || mode === 'update') && password.length < 10) return { error: '비밀번호를 10자 이상 입력해 주세요.' };
  if (mode === 'signup') {
    if (!checked(form, 'agree')) return { error: '이용약관과 개인정보 안내를 확인해 주세요.' };
    const options = mail ? { emailRedirectTo: new URL(urlWith('/auth/confirm', { next }), site).href } : undefined;
    const { data, error } = await client.auth.signUp({ email, password, options });
    if (error?.status === 429) return { error: '가입 요청이 많아요. 잠시 후 다시 시도해 주세요.' };
    if (error) return { error: '가입 요청을 처리하지 못했어요. 이메일을 확인하거나 잠시 후 다시 시도해 주세요.' };
    if (data.session) redirect(next);
    if (!mail) return { error: '바로 로그인할 수 없어요. 잠시 후 로그인해 주세요.' };
    return { message: '가입을 계속하려면 받은 편지함의 인증 링크를 열어 주세요.' };
  }
  if (mode === 'forgot') {
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: new URL('/auth/confirm?next=/reset-password', site).href });
    if (error && error.status === 429) return { error: '잠시 후 다시 시도해 주세요.' };
    return { message: '가입된 주소라면 비밀번호 재설정 이메일이 도착해요.' };
  }
  if (mode === 'update') {
    if (!await currentUser()) redirect('/forgot-password');
    const { error } = await client.auth.updateUser({ password });
    if (error) return { error: '비밀번호를 변경하지 못했어요. 재설정 링크를 다시 확인해 주세요.' };
    redirect('/account');
  }
  return { error: '다시 시도해 주세요.' };
}

export async function signOut() {
  const client = await db();
  if (client) await client.auth.signOut({ scope: 'local' });
  redirect('/');
}

export async function reviewAction(_: FormState, form: FormData): Promise<FormState> {
  const client = await db();
  if (!client) return { error: authUnavailable };
  const id = field(form, 'id');
  const slug = field(form, 'slug');
  const edit = field(form, 'edit') === 'true';
  const text = field(form, 'body');
  const values = Object.fromEntries(metrics.map(({ key }) => [key, integer(form, key)]));
  if (metrics.some(({ key }) => !(key === 'recovery' && field(form, key) === 'na') && ((values[key] ?? 0) < 1 || (values[key] ?? 0) > 5))) return { error: '각 경험 점수를 선택해 주세요.' };
  if (text.length < 20 || text.length > 3000) return { error: '경험을 20자 이상 3,000자 이하로 작성해 주세요.' };
  if (!checked(form, 'attest')) return { error: errors.attestation_required };
  const duration = field(form, 'duration');
  const year = integer(form, 'year');
  const days = duration === 'days' ? integer(form, 'days') : null;
  if (duration === 'days' && (!days || days > 3650)) return { error: '회복까지 걸린 일수를 1~3,650일로 입력해 주세요.' };
  if (!year && field(form, 'season')) return { error: '계절을 선택하려면 경험 연도도 입력해 주세요.' };
  const symptoms = form.getAll('symptoms');
  if (!symptoms.length || symptoms.length > 11 || new Set(symptoms).size !== symptoms.length ||
      symptoms.some(slug => typeof slug !== 'string' || !slug)) return { error: errors.invalid_symptoms };
  const ratings = new Map<string, number>();
  for (const [key, value] of form) {
    if (!key.startsWith('severity:')) continue;
    const symptom = key.slice('severity:'.length);
    if (!symptoms.includes(symptom) || ratings.has(symptom) || typeof value !== 'string' || !/^[1-5]$/.test(value)) {
      return { error: errors.invalid_symptoms };
    }
    ratings.set(symptom, Number(value));
  }
  if (symptoms.includes('asymptomatic') ? symptoms.length !== 1 || ratings.size !== 0 : ratings.size !== symptoms.length) {
    return { error: errors.invalid_symptoms };
  }
  const blocked = await checkSubmission();
  if (blocked) return blocked;
  const { error } = await client.rpc('save_review', { p_id: id, p_slug: slug, p_edit: edit, p_values: {
    ...values, body: text, cause_slug: field(form, 'cause') || null, basis: field(form, 'basis'), year,
    season: field(form, 'season') || null, duration, days, age_band: field(form, 'age_band') || null,
    anonymous: field(form, 'display') !== 'nickname', attest: true,
    symptoms, symptom_severities: Object.fromEntries(ratings),
  } });
  if (error) return actionError(error);
  revalidatePath('/', 'layout');
  redirect(`/diseases/${encodeURIComponent(slug)}#review-${encodeURIComponent(id)}`);
}

export async function communityAction(_: FormState, form: FormData): Promise<FormState> {
  const client = await db();
  if (!client) return { error: authUnavailable };
  const task = field(form, 'task');
  const id = field(form, 'id');
  if (task === 'delete_account') {
    if (field(form, 'confirm') !== '계정 삭제') return { error: '확인란에 계정 삭제를 입력해 주세요.' };
    const { error } = await client.rpc('delete_account');
    if (error) return actionError(error);
    await client.auth.signOut({ scope: 'local' });
    revalidatePath('/', 'layout');
    redirect('/');
  }
  if (task === 'delete_review' && !checked(form, 'confirm')) return { error: '삭제 확인란을 선택해 주세요.' };
  const payload = Object.fromEntries(['id', 'add', 'reason', 'detail', 'topic', 'name', 'aliases', 'category', 'cause', 'kind', 'target', 'source', 'title', 'body', 'nickname', 'cosmetic'].map((key) => [key, field(form, key)]));
  const result = task === 'delete_review' ? await client.rpc('delete_review', { p_id: id })
    : task === 'buy' ? await client.rpc('buy_item', { p_id: id, p_slug: field(form, 'slug') })
    : await client.rpc('community_action', { p_task: task, p_data: payload });
  if (result.error) return actionError(result.error);
  revalidatePath('/', 'layout');
  if (task === 'delete_review') redirect('/account#reviews');
  if (task === 'proposal') redirect('/account#proposals');
  if (task === 'inquiry') redirect('/account#inquiries');
  return { message: task === 'report' ? '신고가 접수됐어요. 내 계정에서 확인할 수 있어요.' : task === 'buy' ? '구매했어요. 내 계정에서 보유 상품을 확인할 수 있어요.' : task === 'reaction' ? undefined : '저장했어요.' };
}

export async function staffAction(_: FormState, form: FormData): Promise<FormState> {
  const client = await db();
  if (!client) return { error: authUnavailable };
  const payload = Object.fromEntries(['id', 'action', 'slug', 'reason', 'days', 'amount', 'request_id', 'title', 'body', 'source'].map((key) => [key, field(form, key)]));
  const { error } = await client.rpc('staff_action', { p_task: field(form, 'task'), p_data: payload });
  if (error) return actionError(error);
  revalidatePath('/', 'layout');
  return { message: '처리 내용을 저장했어요.' };
}
