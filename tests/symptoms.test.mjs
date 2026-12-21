import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateRules, symptomLabEnabled } from '../lib/symptom-engine.ts';

const rules = { version: 1, scope: ['demo'], urgent: ['stop'], required: ['a'], candidates: [{ id: 'b', label: 'Fixture', present: ['a'], absent: ['b'] }] };

test('the lab cannot be enabled in production', () => {
  assert.equal(symptomLabEnabled('production', 'true'), false);
  assert.equal(symptomLabEnabled('test', 'true'), false);
  assert.equal(symptomLabEnabled('development', 'false'), false);
  assert.equal(symptomLabEnabled('development', 'true'), true);
});

test('safety interruption takes precedence over scope and match', () => {
  assert.equal(evaluateRules(rules, 'outside', { stop: 'yes', a: 'yes', b: 'no' }).state, 'interrupt');
  assert.equal(evaluateRules(rules, 'outside', { stop: 'no', a: 'yes', b: 'no' }).state, 'outside_scope');
  assert.deepEqual(evaluateRules(rules, 'demo', { stop: 'unknown', a: 'yes', b: 'no' }), { state: 'insufficient', missing: ['stop'] });
});

test('unknown is never counted as an explicit negative', () => {
  assert.equal(evaluateRules(rules, 'demo', { stop: 'no', a: 'yes', b: 'unknown' }).state, 'insufficient');
  assert.equal(evaluateRules(rules, 'demo', { stop: 'no', a: 'yes', b: 'no' }).state, 'matches');
  assert.equal(evaluateRules(rules, 'demo', {}).state, 'insufficient');
});
