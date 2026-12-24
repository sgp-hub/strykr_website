// Run: node --test tests/prompt-engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, STARTERS, buildPrompt, progress, sanitize, toggleChip, hasChip, privateInfo } from '../public/prompt/engine.js';

test('the steps spell PROMPT and field ids are unique', () => {
  assert.equal(STEPS.map((s) => s.letter).join(''), 'PROMPT');
  const ids = STEPS.flatMap((s) => s.fields.map((f) => f.id));
  assert.equal(new Set(ids).size, ids.length);
});
test('empty answers give an empty prompt that is not ready', () => {
  assert.equal(buildPrompt({}), '');
  assert.equal(progress({}).ready, false);
  assert.equal(progress(null).next, 'purpose');
});
test('empty sections are left out and order is kept', () => {
  assert.equal(buildPrompt({ checks: 'Say when you are not sure', task: ' Make a quiz ', tone: '  ' }),
    '# Purpose\nTask: Make a quiz\n\n# Test\nBefore you finish: Say when you are not sure');
});
test('pasted text cannot close its own fence', () => {
  const out = buildPrompt({ source: 'a """ b' });
  assert.ok(out.includes('""""\na """ b\n""""'));
});
test('unknown keys, wrong types and long text are handled', () => {
  const s = sanitize({ task: 'x'.repeat(5000), hack: 'no', role: 7 });
  assert.equal(s.task.length, 1200);
  assert.deepEqual(Object.keys(s), ['task']);
});
test('quick picks toggle', () => {
  assert.equal(toggleChip('', 'Funny'), 'Funny');
  assert.equal(toggleChip('Funny', 'Chill'), 'Funny, Chill');
  assert.equal(toggleChip('Funny, Chill', 'Funny'), 'Chill');
  assert.equal(toggleChip('My class', 'Just me', true), 'Just me');
  assert.equal(toggleChip('Just me', 'Just me', true), '');
  assert.ok(!STEPS.flatMap((s) => s.fields.flatMap((f) => f.chips || [])).some((c) => c.includes(',')));
  assert.ok(hasChip('Funny, Chill', 'Chill'));
});
test('starters use real fields, fit the limits and hold no private details', () => {
  for (const s of STARTERS) {
    assert.deepEqual(sanitize(s.answers), s.answers, s.id);
    assert.ok(progress(s.answers).ready);
    assert.deepEqual(privateInfo(s.answers), []);
  }
});
test('private details are flagged and ordinary numbers are not', () => {
  assert.deepEqual(privateInfo({ task: 'Email kid@example.com or 555-010-1234' }), ['an email address', 'a phone number']);
  assert.deepEqual(privateInfo({ task: 'I live at 12 Oak Street' }), ['a street address']);
  assert.deepEqual(privateInfo({ task: 'The answer is 3.14159265 and 2026-12-24, about 1000000 people' }), []);
});
