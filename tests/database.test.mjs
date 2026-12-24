import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migrations = new URL('../supabase/migrations/', import.meta.url);
const alice = '10000000-0000-4000-8000-000000000001';
const bob = '10000000-0000-4000-8000-000000000002';
const staff = '10000000-0000-4000-8000-000000000003';
const unverified = '10000000-0000-4000-8000-000000000004';
const reviewId = '20000000-0000-4000-8000-000000000001';
const seed = { attest: true, body: '가상 테스트 자료입니다. 집계와 포인트 회수를 확인하는 문장입니다.', basis: 'lab', cause_slug: 'influenza-virus', year: 2025, season: 'winter', duration: 'days', days: 3, overall: 2, pain: 4, disruption: 3, recovery: null, repeat: 1, anonymous: true, symptoms: ['fever'], symptom_severities: { fever: 4 } };

test('catalog, role isolation, review lifecycle, staff queues, and ledger', async (t) => {
  const database = await PGlite.create();
  t.after(() => database.close());
  await database.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    insert into auth.users values ('${alice}',now()),('${bob}',now()),('${staff}',now()),('${unverified}',null);`);
  const legacyUser = randomUUID(), legacyReview = randomUUID();
  for (const name of (await readdir(migrations)).filter((filename) => filename.endsWith('.sql')).sort()) {
    if (name.endsWith('_require_review_symptoms.sql')) {
      // Seed a genuine unscored review through the previous RPC.
      await database.query('insert into auth.users values ($1,now())', [legacyUser]);
      await query('authenticated', legacyUser, "select public.save_review($1,'common-cold',$2,false) as value",
        [legacyReview, { ...seed, symptom_answered: true, cause_slug: null, symptom_severities: {} }]);
    }
    await database.exec(await readFile(new URL(name, migrations), 'utf8'));
  }
  await database.query("insert into flue.staff values($1,'admin')", [staff]);

  async function query(role, user, statement, parameters = []) {
    return database.transaction(async (tx) => {
      await tx.exec(role === 'anon' ? 'set local role anon' : 'set local role authenticated');
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user ?? '']);
      return (await tx.query(statement, parameters)).rows[0]?.value;
    });
  }
  const guest = (sql, args) => query('anon', null, sql, args);
  const member = (user, sql, args) => query('authenticated', user, sql, args);
  const snapshot = (user) => member(user, 'select public.member_snapshot() as value');
  const save = (user, values, id = reviewId, edit = false) => member(user, "select public.save_review($1,'influenza',$2,$3) as value", [id, values, edit]);
  const feed = (basis = '') => guest("select public.review_feed('influenza',$1,null,'','','',0,12) as value", [basis]);
  const action = (user, task, data) => member(user, 'select public.community_action($1,$2) as value', [task,data]);
  const moderate = (user, task, data) => member(user, 'select public.staff_action($1,$2) as value', [task,data]);

  await t.test('published catalog is searchable with Korean aliases and Latin cause names', async () => {
    assert.equal(await guest('select count(*)::int as value from public.condition_directory'), 20);
    for (const term of ['독 감', 'ＩＮＦＬＵＥＮＺＡ', 'Influenza virus']) {
      const results = await guest("select public.search_conditions($1,'','','',0,'',0) as value", [term]);
      assert.equal(results.total, 1);
      assert.equal(results.items[0].slug, 'influenza');
    }
    await assert.rejects(guest('select * from flue.reviews'), /permission denied/);
    await assert.rejects(guest('select public.member_snapshot()'), /permission denied/);
    await assert.rejects(snapshot(unverified), /membership_required/);
    await assert.rejects(moderate(bob, 'review', { id: reviewId, action: 'hide', reason: '테스트 처리 사유' }), /staff_required/);
  });

  await t.test('review writes and aggregates, de-identification, and owner isolation', async () => {
    assert.equal((await feed()).stats.included, 0);
    await assert.rejects(save(alice, { ...seed, pain: 6 }), /check constraint/);
    assert.equal((await snapshot(alice)).balance, 30);
    assert.equal(await save(alice, seed), reviewId);
    assert.equal(await save(alice, seed), reviewId);
    assert.equal((await snapshot(alice)).balance, 60);
    await assert.rejects(save(alice, seed, randomUUID()), /duplicate_review/);
    assert.equal(await member(bob, 'select public.own_review($1) as value', [reviewId]), null);
    await assert.rejects(save(bob, seed, reviewId, true), /review_unavailable/);
    await assert.rejects(member(bob, 'select * from flue.ledger'), /permission denied/);
    const page = await feed('clinician_or_lab');
    assert.equal(page.reviews[0].author, '익명');
    assert.equal(page.reviews[0].mine, false);
    assert.equal(JSON.stringify(page).includes(alice), false);
    assert.deepEqual(page.stats.basis_counts, { lab: 1 });
    assert.equal(page.stats.metrics.recovery.count, 0);
    assert.deepEqual(page.stats.metrics.pain.bins, [0,0,0,1,0]);
    assert.equal(page.stats.duration.average, 3);
    await save(alice, { ...seed, pain: 5, basis: 'guess' }, reviewId, true);
    assert.equal((await feed('clinician_or_lab')).stats.included, 0);
    assert.deepEqual((await feed('clinician_or_lab')).stats.basis_counts, {});
    const outsidePage = await guest("select public.review_feed('influenza','',2025,'winter','influenza-virus','helpful',12,12) as value");
    assert.deepEqual(outsidePage.reviews, []);
    assert.deepEqual(outsidePage.stats.basis_counts, { guess: 1 });
    const differentSeason = await guest("select public.review_feed('influenza','',2025,'summer','','',0,12) as value");
    assert.deepEqual(differentSeason.stats.basis_counts, {});
    assert.equal((await feed()).stats.metrics.pain.average, 5);
    assert.equal((await snapshot(alice)).balance, 60);
  });

  await t.test('review limits survive deletes and retries, expire and isolate accounts', async () => {
    const user = randomUUID();
    const id = randomUUID();
    await database.query('insert into auth.users values ($1,now())', [user]);
    const remove = (key) => member(user, 'select public.delete_review($1)', [key]);
    const expire = () => database.query("update flue.review_write_windows set recent=array[now()-interval '61 seconds'] where user_id=$1", [user]);
    await assert.rejects(member(user, 'select * from flue.review_write_windows'), /permission denied/);
    await assert.rejects(guest('select public.save_review($1,$2,$3,false)', [id, 'influenza', seed]), /permission denied/);
    assert.deepEqual((await snapshot(user)).roles, []);
    await assert.rejects(member(user, 'select public.staff_queue()'), /staff_required/);
    await Promise.all([save(user, seed, id), save(user, seed, id)]);
    await assert.rejects(save(user, { ...seed, body: seed.body.replaceAll(' ', '   ') }, randomUUID()), /duplicate_review/);
    await save(user, { ...seed, pain: 1 }, id, true);
    await save(user, { ...seed, pain: 2 }, id, true);
    await assert.rejects(save(user, { ...seed, pain: 3 }, id, true), /review_rate_limit/);
    assert.equal((await snapshot(user)).balance, 60);
    await remove(id);
    await assert.rejects(save(user, seed, randomUUID()), /review_rate_limit/);
    await assert.rejects(save(user, seed, id), /review_unavailable/);
    await expire();
    for (let i = 0; i < 4; i++) {
      if (i === 3) await expire();
      const key = await save(user, { ...seed, body: seed.body + i }, randomUUID());
      await remove(key);
    }
    await assert.rejects(save(user, seed, randomUUID()), /daily_limit/);
    const account = await snapshot(user);
    assert.equal(account.balance, 30);
    for (const event of ['registration', 'review', 'reversal']) {
      assert.equal(account.ledger.filter((entry) => entry.event === event).length, 1);
    }
    await member(user, 'select public.delete_account()');
    assert.equal((await database.query('select from flue.review_write_windows where user_id=$1', [user])).rows.length, 0);
  });

  await t.test('purchases are idempotent and every debit is accounted for', async () => {
    const buy = (id, slug) => member(alice, 'select public.buy_item($1,$2) as value', [id,slug]);
    const id = randomUUID();
    assert.equal(await buy(id,'profile-title'), 10);
    assert.equal(await buy(id,'profile-title'), 10);
    await assert.rejects(buy(randomUUID(),'profile-title'), /already_owned/);
    await assert.rejects(buy(randomUUID(),'nickname-change'), /insufficient_points/);
    const race = await Promise.allSettled([0,1].map(() => member(bob,'select public.buy_item($1,$2) as value',[randomUUID(),'nickname-change'])));
    assert.equal(race.filter((entry) => entry.status === 'fulfilled').length, 1);
    assert.equal((await snapshot(bob)).balance, 0);
  });

  await t.test('reports, hide/restore, appeals, timed sanctions and deletion', async () => {
    await action(bob, 'reaction', { id: reviewId, add: 'true' });
    await action(bob, 'reaction', { id: reviewId, add: 'true' });
    assert.equal((await feed()).reviews[0].helpful, 1);
    await action(bob, 'report', { id: reviewId, reason: 'privacy', detail: '가상 신고 예시' });
    await action(bob, 'report', { id: reviewId, reason: 'privacy', detail: '중복 보고' });
    assert.equal((await snapshot(alice)).reports.length, 0);
    const reports = (await snapshot(bob)).reports;
    assert.equal(reports.length, 1);
    const queue = await member(staff, 'select public.staff_queue() as value');
    assert.equal(queue.reports[0].id, reports[0].id);
    assert.equal(JSON.stringify(queue).includes(bob), false);
    await moderate(staff, 'report', { id: reports[0].id, action: 'hide', reason: '테스트 숨김 사유' });
    assert.equal((await feed()).stats.total, 0);
    const hidden = await snapshot(alice);
    assert.equal(hidden.balance, -20);
    await action(alice, 'appeal', { id: hidden.moderation[0].id, body: '가상 이의 제기 사유입니다.' });
    const appealed = await snapshot(alice);
    await moderate(staff, 'appeal', { id: appealed.appeals[0].id, action: 'accept', reason: '테스트 이의 제기 승인' });
    assert.equal((await feed()).stats.total, 1);
    assert.equal((await snapshot(alice)).balance, 10);
    await moderate(staff, 'review', { id: reviewId, action: 'restrict', days: '1', reason: '테스트 작성 제한' });
    await assert.rejects(save(alice, seed, randomUUID()), /account_restricted/);
    await member(alice, 'select public.delete_review($1) as value', [reviewId]);
    await member(alice, 'select public.delete_review($1) as value', [reviewId]);
    assert.equal((await snapshot(alice)).balance, -20);
    assert.equal((await feed()).reviews.length, 0);
  });

  await t.test('proposals and inquiry replies are private until explicit staff action', async () => {
    await action(bob, 'proposal', { topic: 'condition', name: '가상 테스트 항목', kind: 'condition', source: 'https://example.invalid/catalog', category: 'digestive', aliases: '' });
    const [proposal] = (await snapshot(bob)).proposals;
    assert.equal((await snapshot(alice)).proposals.length, 0);
    assert.equal(await guest("select count(*)::int as value from public.condition_directory where slug='test-entry'"), 0);
    await moderate(staff, 'proposal', { id: proposal.id, action: 'approve', slug: 'test-entry', reason: '가상 자료의 승인 테스트' });
    assert.equal(await guest("select count(*)::int as value from public.condition_directory where slug='test-entry'"), 1);
    assert.equal((await snapshot(bob)).balance, 20);
    await action(bob, 'inquiry', { title: '가상 문의', body: '테스트용 비공개 문의입니다.' });
    const [inquiry] = (await snapshot(bob)).inquiries;
    await moderate(staff, 'inquiry', { id: inquiry.id, reason: '테스트용 비공개 답변입니다.' });
    assert.equal((await snapshot(bob)).inquiries[0].replies.length, 1);
    assert.equal((await snapshot(alice)).inquiries.length, 0);
    await member(alice, 'select public.delete_account() as value');
    await assert.rejects(snapshot(alice), /membership_required/);
  });

  await t.test('direct RPC enforces complete symptom answers on creation, retries and edits', async () => {
    const user = randomUUID(), id = randomUUID();
    await database.query('insert into auth.users values ($1,now())', [user]);
    const write = (values, edit = false) => save(user, { ...seed, ...values }, id, edit);
    const read = () => member(user, 'select public.own_review($1) as value', [id]);
    const five = ['fever', 'headache', 'cough', 'nausea', 'other'];
    const four = { fever: 1, headache: 2, cough: 3, nausea: 4 };
    const partial = { symptoms: five, symptom_severities: four };
    for (const bad of [
      { symptoms: undefined, symptom_severities: undefined, symptom_answered: true },
      { symptoms: [], symptom_severities: {}, symptom_answered: true },
      { symptom_severities: undefined }, { symptom_severities: {} }, partial,
      { symptoms: ['other'], symptom_severities: {} },
      { symptoms: ['fake'], symptom_severities: { fake: 3 } },
      { symptoms: ['fever','fever'] }, { symptoms: ['fever'], symptom_severities: { fever: 2, cough: 5 } },
      { symptoms: ['fever','asymptomatic'] }, { symptoms: ['asymptomatic','asymptomatic'], symptom_severities: {} },
      { symptoms: ['asymptomatic'], symptom_severities: { asymptomatic: 1 } },
      { symptoms: ['asymptomatic'], symptom_severities: {}, asymptomatic: false },
      { asymptomatic: true },
    ]) await assert.rejects(write(bad), /invalid_symptoms/);
    assert.equal(await read(), null);
    assert.equal((await snapshot(user)).balance, 30);
    const complete = { symptoms: five, symptom_severities: { ...four, other: 5 }, symptom_answered: false };
    await write(complete);
    await assert.rejects(write(partial), /invalid_symptoms/);
    await assert.rejects(write(partial, true), /invalid_symptoms/);
    assert.deepEqual((await read()).symptom_severities, complete.symptom_severities);
    assert.equal((await read()).symptom_answered, true);
    await write({ symptoms: ['asymptomatic'], symptom_severities: undefined }, true);
    assert.deepEqual((await read()).symptoms, ['asymptomatic']);
    assert.deepEqual((await read()).symptom_severities, {});
    assert.equal((await read()).symptom_answered, true);
    assert.equal((await snapshot(user)).balance, 60);
    const second = randomUUID();
    await save(user, { ...seed, body: seed.body + ' 무증상', symptoms: ['asymptomatic'], symptom_severities: {} }, second);
    assert.deepEqual((await member(user, 'select public.own_review($1) as value', [second])).symptoms, ['asymptomatic']);
    assert.equal((await snapshot(user)).balance, 60);
  });

  await t.test('historical NULLs survive migration and contribute to frequency, never severity', async () => {
    const ids = [legacyReview, randomUUID(), randomUUID()];
    const users = [legacyUser, randomUUID(), randomUUID()];
    for (const u of users.slice(1)) await database.query('insert into auth.users values ($1,now())', [u]);
    const write = (i, data, edit = false) => member(users[i], "select public.save_review($1,'common-cold',$2,$3) as value",
      [ids[i], { ...seed, cause_slug: null, ...data }, edit]);
    const read = (basis = '', offset = 0) => guest("select public.review_feed('common-cold',$1,null,'','','',$2,12) as value", [basis, offset]);
    const own = () => member(users[1], 'select public.own_review($1) as value', [ids[1]]);
    const fever = async (basis, offset) => (await read(basis, offset)).stats.symptoms.tags.find(t => t.name === '발열');
    assert.deepEqual((await read('guess')).stats.symptoms.tags, []);
    await assert.rejects(write(0, { symptom_severities: {} }, true), /invalid_symptoms/);
    assert.deepEqual(await fever(), { name: '발열', count: 1, severity_count: 0, average: null });
    assert.deepEqual((await read()).reviews[0].symptom_details, [{ name: '발열', severity: null }]);
    for (const invalid of [
      { symptoms: ['missing'] }, { symptoms: ['fever', 'fever'] }, { symptoms: [null] }, { symptoms: 'fever' },
      { symptoms: [], symptom_severities: { fever: 3 } }, { symptom_severities: { cough: 1 } },
      { symptom_severities: [] }, { symptom_severities: null },
      ...[0, 6, -1, 1.5, '4', true, null, {}, [3]].map(fever => ({ symptom_severities: { fever } })),
    ]) await assert.rejects(write(1, invalid), /invalid_symptoms/);
    assert.equal(await own(), null);
    const entry = { symptoms: ['fever', 'cough', 'headache'], symptom_severities: { fever: 5, cough: 2, headache: 3 }, basis: 'guess' };
    await write(1, entry);
    await write(1, entry);
    assert.equal((await snapshot(users[1])).balance, 60);
    assert.deepEqual((await own()).symptom_severities, entry.symptom_severities);
    await assert.rejects(write(1, { ...entry, symptom_severities: { fever: 1, cough: 7 } }, true), /invalid_symptoms/);
    assert.deepEqual((await own()).symptom_severities, entry.symptom_severities);
    await assert.rejects(guest('select severity from flue.review_symptoms'), /permission denied/);
    await assert.rejects(database.query('update flue.review_symptoms set severity=0 where review_id=$1', [ids[1]]), /check constraint/);
    await write(2, { symptom_severities: { fever: 2 } });
    assert.deepEqual(await fever('', 12), { name: '발열', count: 3, severity_count: 2, average: 3.5 });
    assert.equal((await fever('lab')).average, 2);
    assert.equal((await fever('guess')).average, 5);
    assert.equal((await read()).stats.metrics.pain.average, 4);
    await moderate(staff, 'review', { id: ids[2], action: 'hide', reason: '테스트 가림 처리' });
    assert.deepEqual(await fever(), { name: '발열', count: 2, severity_count: 1, average: 5 });
    await assert.rejects(write(1, { symptoms: ['fever', 'headache'] }, true), /invalid_symptoms/);
    assert.deepEqual((await own()).symptom_severities, entry.symptom_severities);
    await write(1, { symptoms: ['headache'], symptom_severities: { headache: 1 } }, true);
    assert.deepEqual((await own()).symptom_severities, { headache: 1 });
    assert.equal((await fever()).average, null);
    await member(users[1], 'select public.delete_review($1)', [ids[1]]);
    assert.equal((await database.query('select * from flue.review_symptoms where review_id=$1', [ids[1]])).rows.length, 0);
    assert.equal((await snapshot(users[1])).balance, 30);
    assert.equal((await read()).stats.included, 1);
    await write(0, { symptom_severities: { fever: 3 } }, true);
    assert.equal((await fever()).average, 3);
  });
});
