import assert from 'node:assert/strict';
import test from 'node:test';
import { authMailEnabled } from '../lib/database-config.ts';
import { safeNext } from '../lib/model.ts';

test('hosted recovery requires an explicit mail rollout and local Mailpit is compatible', () => {
  const hosted = { NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co' };
  const local = { NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' };
  for (const mode of [undefined, '', 'team-only', 'instant', 'unknown']) {
    assert.equal(authMailEnabled({ ...hosted, FLUE_AUTH_MAIL_MODE: mode }), false);
  }
  assert.equal(authMailEnabled({ ...hosted, FLUE_AUTH_MAIL_MODE: 'verified' }), true);
  assert.equal(authMailEnabled(local), true);
  assert.equal(authMailEnabled({ ...local, FLUE_AUTH_MAIL_MODE: 'instant' }), false);
});

test('sign-in returns to local review pages and rejects callback or cross-origin destinations', () => {
  const target = '/diseases/kcd-e11/review/new?from=search#form';
  assert.equal(safeNext(target), target);
  for (const path of ['https://example.org', '//example.org', '/a/..//example.org', '/auth/confirm?code=x']) {
    assert.equal(safeNext(path), '/account');
  }
});
