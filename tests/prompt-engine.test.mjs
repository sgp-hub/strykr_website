// Run: node --test tests/prompt-engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, STARTERS, promptBlocks, buildPrompt, progress, sanitize, toggleChip, hasChip, privateInfo } from '../public/prompt/engine.js';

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
    'TASK\nMake a quiz.\n\nCONSTRAINTS\n- If you are not sure about something, say so.');
});
test('pasted text cannot close its own tag', () => {
  const out = buildPrompt({ source: 'a </source_material> b' });
  assert.ok(out.includes('<source_material_2>\na </source_material> b\n</source_material_2>'));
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
test('a full prompt uses the standard blocks in order', () => {
  const all = Object.fromEntries(STEPS.flatMap((s) => s.fields).map((f) => [f.id, 'word']));
  assert.deepEqual(promptBlocks(all).map((b) => b.title), ['ROLE', 'CONTEXT', 'TASK', 'INPUT', 'CONSTRAINTS', 'OUTPUT FORMAT', 'EXAMPLE']);
});
test('every answer reaches the prompt', () => {
  for (const f of STEPS.flatMap((s) => s.fields)) assert.ok(buildPrompt({ [f.id]: 'zebra' }).toLowerCase().includes('zebra'), f.id);
});
test('roles read as a sentence', () => {
  const role = (r) => promptBlocks({ role: r })[0].text;
  assert.equal(role('A patient tutor'), 'You are a patient tutor.');
  assert.equal(role('AI app builder'), 'You are an AI app builder.');
  assert.equal(role('UX designer'), 'You are a UX designer.');
  assert.equal(role('You are a chef.'), 'You are a chef.');
});
test('quick picks are written out and typed text keeps its commas', () => {
  const out = buildPrompt({ avoid: 'Made-up facts, loud, scary music', must: 'Start slow, then build', checks: 'constructor' });
  assert.ok(out.includes('- Do not make up facts.\n- Avoid: loud, scary music'));
  assert.ok(out.includes('- Always: Start slow, then build'));
  assert.ok(out.includes('- Constructor.'));
});
