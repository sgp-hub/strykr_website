import { STEPS, STARTERS, sections, buildPrompt, progress, sanitize, toggleChip, hasChip, privateInfo } from './engine.js';

const $ = (id) => document.getElementById(id);
const KEY = 'strykr-prompt';
let step = 0;
let answers = load();
let done = progress(answers).done;

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'on') for (const [e, fn] of Object.entries(v)) n.addEventListener(e, fn);
    else if (k in n && k !== 'list') n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}

// Tab-only storage, so a shared school computer does not keep anyone's answers.
function load() { try { return sanitize(JSON.parse(sessionStorage.getItem(KEY) || '{}')); } catch { return {}; } }
function save() { try { sessionStorage.setItem(KEY, JSON.stringify(answers)); } catch { /* private mode: keep going */ } }

function setAnswer(id, value) {
  answers = { ...answers, [id]: value };
  save(); say(''); $('open').hidden = true;
  renderTiles(); renderResult();
}

function replaceAll(next, message) {
  const before = answers;
  answers = next; step = 0; save(); $('open').hidden = true;
  render();
  if (!Object.keys(sanitize(before)).length) return say(message);
  say(message, () => { answers = before; save(); render(); say('Your answers are back.'); });
}

function say(text, undo) {
  $('status').replaceChildren(text);
  if (undo) $('status').append(' ', el('button', { type: 'button', textContent: 'Undo', on: { click: undo } }));
}

function go(n, focus) {
  step = n; renderTiles(); renderStep();
  if (focus) $('ask').focus();
}

const tiles = STEPS.map((s, i) => el('button', { type: 'button', className: 'tile', 'data-hue': i, on: { click: () => go(i, true) } },
  el('b', { textContent: s.letter }), el('span', { textContent: s.name })));
tiles.forEach((t) => { t.addEventListener('animationend', () => t.classList.remove('pop')); $('tiles').append(el('li', {}, t)); });

function renderTiles() {
  const now = progress(answers).done;
  STEPS.forEach((s, i) => {
    const on = now.includes(s.id), t = tiles[i];
    t.classList.toggle('on', on);
    if (on && !done.includes(s.id)) t.classList.add('pop');
    t.setAttribute('aria-label', `${s.name}, ${on ? 'filled in' : 'empty'}`);
    if (i === step) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current');
  });
  done = now;
}

function renderStep() {
  const s = STEPS[step];
  $('stepName').textContent = s.name;
  $('ask').textContent = s.ask;
  $('fields').dataset.hue = step;
  $('fields').replaceChildren(...s.fields.map((f) => {
    const id = `f-${f.id}`;
    const input = el(f.long ? 'textarea' : 'input', { id, maxLength: f.max, placeholder: f.placeholder, value: answers[f.id] || '', autocomplete: 'off' });
    const chips = (f.chips || []).map((c) => el('button', { type: 'button', className: 'chip', textContent: c, on: { click: () => {
      const v = toggleChip(input.value, c, f.one).slice(0, f.max);
      input.value = v; setAnswer(f.id, v); sync();
    } } }));
    const sync = () => chips.forEach((b) => b.setAttribute('aria-pressed', String(hasChip(input.value, b.textContent))));
    input.addEventListener('input', () => { setAnswer(f.id, input.value); sync(); });
    sync();
    const field = el('div', { className: 'field' }, el('label', { htmlFor: id, textContent: f.label }), input);
    if (chips.length) field.append(el('div', { className: 'chips', role: 'group', 'aria-label': `Quick picks for: ${f.label}` }, ...chips));
    return field;
  }));
  $('back').hidden = step === 0;
  $('next').textContent = step < STEPS.length - 1 ? `Next: ${STEPS[step + 1].name}` : 'See my prompt';
}

function renderResult() {
  const p = progress(answers);
  $('parts').replaceChildren(...sections(answers).map((s) => el('div', { className: 'part', 'data-hue': STEPS.findIndex((x) => x.id === s.id) },
    el('span', { className: 'part-letter', textContent: s.letter, 'aria-hidden': 'true' }),
    el('div', {}, el('h3', { textContent: s.heading }), ...s.lines.map((l) => el('p', { className: l.block ? 'long' : '', textContent: `${l.label}: ${l.value}` }))))));
  $('count').textContent = `${p.done.length} of 6 letters`;
  $('tip').textContent = p.tip;
  $('copy').setAttribute('aria-disabled', String(!p.ready));
  const found = privateInfo(answers);
  const warn = found.length ? `This looks like it has ${found.join(' and ')}. Take it out before you share.` : '';
  if ($('warn').textContent !== warn) $('warn').textContent = warn;
}

function render() { renderTiles(); renderStep(); renderResult(); }

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browser: use the fallback */ }
  const t = el('textarea', { value: text, readOnly: true });
  t.style.cssText = 'position:fixed;top:0;opacity:0';
  document.body.append(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* reported below */ }
  t.remove(); $('copy').focus();
  return ok;
}

$('starters').append(...STARTERS.map((s) => el('button', { type: 'button', className: 'starter', textContent: s.name,
  on: { click: () => replaceAll({ ...s.answers }, `Example loaded: ${s.name}. Change anything you like.`) } })));
$('back').addEventListener('click', () => go(Math.max(0, step - 1), true));
$('next').addEventListener('click', () => {
  if (step < STEPS.length - 1) return go(step + 1, true);
  $('resultTitle').focus(); $('result').scrollIntoView({ block: 'start' });
});
$('copy').addEventListener('click', async () => {
  if (!progress(answers).ready) { go(0); $('f-task').focus(); return say('Fill in the job first.'); }
  if (await copyText(buildPrompt(answers))) { say('Copied. Now paste it into an AI app.'); $('open').hidden = false; }
  else say('Your browser blocked copying. Select the prompt above and copy it yourself.');
});
$('reset').addEventListener('click', () => replaceAll({}, 'Cleared.'));

const speech = window.speechSynthesis;
if (!speech) $('read').hidden = true;
else {
  const stop = () => { $('read').textContent = 'Read aloud'; };
  $('read').addEventListener('click', () => {
    if (speech.speaking) { speech.cancel(); return stop(); }
    const text = buildPrompt(answers).replace(/^# (.+)$/gm, '$1.');
    if (!text) return say('Nothing to read yet.');
    const u = new SpeechSynthesisUtterance(text);
    u.onend = u.onerror = stop;
    $('read').textContent = 'Stop reading';
    speech.speak(u);
  });
  addEventListener('pagehide', () => speech.cancel());
}
render();
