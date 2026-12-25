/*
 * PROMPT engine. Pure functions, no page code, no network.
 * The page uses it today; a future API or class tool can import the same file.
 *
 * To change a question, edit STEPS. To add a ready-made example, edit STARTERS.
 */

export const STEPS = [
  {
    id: 'purpose', letter: 'P', name: 'Purpose',
    ask: 'What do you want to make happen?',
    fields: [
      { id: 'task', label: 'The job', long: true, max: 1200, placeholder: 'Make a 10-question quiz about volcanoes' },
      { id: 'win', label: 'What would a great result do for you?', max: 400, placeholder: 'I can answer every question without my notes' },
    ],
  },
  {
    id: 'role', letter: 'R', name: 'Role & context',
    ask: 'Who should the AI be, and who is this for?',
    fields: [
      { id: 'role', label: 'AI plays the part of', one: true, max: 200, placeholder: 'A patient science tutor', chips: ['A patient tutor', 'A game designer', 'A video editor', 'A coach', 'A business helper'] },
      { id: 'audience', label: 'Made for', one: true, max: 200, placeholder: 'A 7th grader', chips: ['Just me', 'My class', 'My friends', 'Little kids', 'Customers'] },
      { id: 'situation', label: 'What is going on?', long: true, max: 800, placeholder: 'I have a test on Friday and plate tectonics confuses me' },
    ],
  },
  {
    id: 'output', letter: 'O', name: 'Output',
    ask: 'What should it look like?',
    fields: [
      { id: 'format', label: 'Format', one: true, max: 200, placeholder: 'A quiz', chips: ['Step-by-step list', 'Table', 'Quiz', 'Script', 'Story', 'Email'] },
      { id: 'sections', label: 'Parts to include', max: 400, placeholder: 'Questions, answers, one memory trick for each' },
      { id: 'tone', label: 'Vibe', max: 200, placeholder: 'Funny but clear', chips: ['Funny', 'Chill', 'Hyped', 'Serious', 'Super simple'] },
    ],
  },
  {
    id: 'materials', letter: 'M', name: 'Materials',
    ask: 'What can the AI work from?',
    fields: [
      { id: 'source', label: 'Notes, facts or text to use', long: true, max: 6000, placeholder: 'Paste your notes here' },
      { id: 'example', label: 'An example you like', long: true, max: 2000, placeholder: 'Q: What is magma? A: Melted rock under the ground.' },
    ],
  },
  {
    id: 'parameters', letter: 'P', name: 'Parameters',
    ask: 'What are the rules?',
    fields: [
      { id: 'length', label: 'How long?', one: true, max: 120, placeholder: 'Fits on one page', chips: ['Under 100 words', 'One page', '5 minutes to read', '10 items'] },
      { id: 'must', label: 'Always', max: 400, placeholder: 'Use words a 12-year-old knows', chips: ['Use simple words', 'Give real examples', 'Explain hard words'] },
      { id: 'avoid', label: 'Never', max: 400, placeholder: 'Topics we have not covered yet', chips: ['Made-up facts', 'Long paragraphs', 'Doing my homework for me'] },
    ],
  },
  {
    id: 'test', letter: 'T', name: 'Test',
    ask: 'How will you know it is right?',
    fields: [
      { id: 'success', label: 'It passes if', max: 500, placeholder: 'Every answer matches my notes' },
      { id: 'checks', label: 'Make the AI', max: 500, placeholder: 'Check the maths twice', chips: ['Say when you are not sure', 'List facts I should verify', 'Check your work against the success criteria', 'Ask me questions first if something is missing'] },
    ],
  },
];

export const STARTERS = [
  {
    id: 'study', name: 'Study for a test',
    answers: {
      task: 'Make a 10-question practice quiz about volcanoes and plate tectonics', win: 'I can answer every question without my notes',
      role: 'A patient tutor', audience: 'A 7th grader', situation: 'I have a test on Friday and plate tectonics confuses me',
      format: 'Quiz', sections: 'Questions, answers, one memory trick for each', tone: 'Funny',
      length: '10 items', must: 'Use simple words, Explain hard words', avoid: 'Made-up facts',
      success: 'Every answer can be checked in my textbook', checks: 'Say when you are not sure, List facts I should verify',
    },
  },
  {
    id: 'video', name: 'Plan a video',
    answers: {
      task: 'Plan a 45-second video showing how to draw a dragon', win: 'Someone who has never drawn before can follow along',
      role: 'A video editor', audience: 'Beginners who like fantasy art', situation: 'I film on my phone and work alone',
      format: 'Table', sections: 'Time, what we see, what I say', tone: 'Hyped',
      length: '45 seconds in total', must: 'Start with the finished drawing', avoid: 'Copyrighted music, Expensive gear',
      success: 'The times add up to 45 seconds', checks: 'Check your work against the success criteria',
    },
  },
  {
    id: 'game', name: 'Invent a game',
    answers: {
      task: 'Invent a playground game for 6 players', win: 'We can learn the rules in two minutes and play at lunch',
      role: 'A game designer', audience: 'My friends', situation: 'We have one ball, some chalk and 20 minutes',
      format: 'Step-by-step list', sections: 'Setup, rules, how to win, one harder version', tone: 'Super simple',
      length: 'One page', must: 'Keep everyone playing the whole time', avoid: 'Rough contact',
      success: 'A new player can explain the rules back to us', checks: 'Ask me questions first if something is missing',
    },
  },
  {
    id: 'work', name: 'Write a work email',
    answers: {
      task: 'Write an email asking a customer to choose a time for a call', win: 'They reply with a time',
      role: 'A business helper', audience: 'Customers', situation: 'We spoke last week and they asked for a price',
      format: 'Email', sections: 'Subject line, short message, two time options', tone: 'Chill',
      length: 'Under 100 words', must: 'Ask for one thing only', avoid: 'Pressure, Made-up facts',
      success: 'The request is clear in the first two sentences', checks: 'List facts I should verify',
    },
  },
];

const FIELDS = STEPS.flatMap((s) => s.fields);
const clean = (v) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim();

/** Keep only known questions, trimmed to their length limit. Safe for untrusted input. */
export function sanitize(answers) {
  const out = {};
  const src = answers && typeof answers === 'object' ? answers : {};
  for (const f of FIELDS) {
    const v = typeof src[f.id] === 'string' ? clean(src[f.id]).slice(0, f.max) : '';
    if (v) out[f.id] = v;
  }
  return out;
}

const sentence = (v) => {
  const t = v[0].toUpperCase() + v.slice(1);
  return /[.!?:;)\]"'”’]$/.test(t) ? t : `${t}.`;
};

function roleLine(v) {
  if (/^you are\b/i.test(v)) return sentence(v);
  const known = v.match(/^(an?|the|my|our|your)\s+(.+)$/is);
  if (known) return sentence(`You are ${known[1].toLowerCase()} ${known[2]}`);
  const word = v.split(/\s/)[0];
  // Acronyms go by the sound of their first letter: "an SEO expert", "a UX designer".
  const an = /^[A-Z]{2,}$/.test(word) ? /^[AEFHILMNORSX]/.test(word) : /^[aeiou]/i.test(word) && !/^(uni|use|eu|one)/i.test(word);
  return sentence(`You are ${an ? 'an' : 'a'} ${v}`);
}

/** Quick picks written out as full instructions. A pick that is not listed here is used as typed. */
const FULL = {
  must: {
    'Use simple words': 'Use simple words.',
    'Give real examples': 'Give real examples.',
    'Explain hard words': 'Explain any hard word the first time you use it.',
  },
  avoid: {
    'Made-up facts': 'Do not make up facts.',
    'Long paragraphs': 'Do not write long paragraphs.',
    'Doing my homework for me': 'Do not do my homework for me. Guide me with hints and questions.',
  },
  checks: {
    'Ask me questions first if something is missing': 'Before you start, check for missing or unclear information. If you find any, ask me and wait for my answers.',
    'Say when you are not sure': 'If you are not sure about something, say so.',
    'List facts I should verify': 'At the end, list the facts I should verify.',
    'Check your work against the success criteria': 'Before you finish, check your work against these constraints and fix anything that fails.',
  },
};

/** Split an answer into written-out quick picks and whatever the person typed. */
function rules(id, value, typed) {
  if (!value) return [];
  const known = [], rest = [];
  for (const p of value.split(/\s*,\s*/)) (Object.hasOwn(FULL[id], p) ? known : rest).push(p);
  if (!known.length) return [typed(value)];
  const own = rest.filter(Boolean).join(', ');
  return [...known.map((p) => FULL[id][p]), ...(own ? [typed(own)] : [])];
}

/** Wrap pasted text in tags, picking a tag name the text does not contain, so it cannot close early. */
function tagged(name, text) {
  let tag = name;
  for (let n = 2; text.includes(`</${tag}>`); n++) tag = `${name}_${n}`;
  return `<${tag}>\n${text}\n</${tag}>`;
}

const bullets = (lines) => lines.filter(Boolean).map((l) => `- ${l}`).join('\n');

/** The finished prompt as titled blocks. Empty blocks are left out. */
export function promptBlocks(answers) {
  const a = sanitize(answers);
  const list = (label, v) => v && `${label}: ${v}`;
  return [
    ['ROLE', a.role && roleLine(a.role)],
    ['CONTEXT', bullets([
      ...(a.situation || '').split(/\s*\n\s*/).filter(Boolean).map((l) => sentence(l.replace(/^[-*•]\s+/, ''))),
      a.audience === 'Just me' ? 'I am the only reader.' : list('Audience', a.audience),
      list('My goal', a.win),
    ])],
    ['TASK', a.task && sentence(a.task)],
    ['INPUT', a.source && `Use this source material:\n${tagged('source_material', a.source)}`],
    ['CONSTRAINTS', bullets([
      a.source && 'If the source material does not cover something, say so. Do not guess.',
      list('Length', a.length),
      list('Tone', a.tone),
      ...rules('must', a.must, (v) => `Always: ${v}`),
      ...rules('avoid', a.avoid, (v) => `Avoid: ${v}`),
      list('The result passes only if', a.success),
      ...rules('checks', a.checks, sentence),
    ])],
    ['OUTPUT FORMAT', bullets([list('Format', a.format), list('Include', a.sections)])],
    ['EXAMPLE', a.example && `Match the style of this example. Do not copy its content.\n${tagged('example', a.example)}`],
  ].filter(([, text]) => text).map(([title, text]) => ({ title, text }));
}

/** The finished prompt as plain text. */
export function buildPrompt(answers) {
  return promptBlocks(answers).map((b) => `${b.title}\n${b.text}`).join('\n\n');
}

/** What is filled in, and the most useful thing to add next. */
export function progress(answers) {
  const a = sanitize(answers);
  const done = STEPS.filter((s) => s.fields.some((f) => a[f.id])).map((s) => s.id);
  const ready = !!a.task;
  const order = ['purpose', 'output', 'test', 'role', 'parameters', 'materials'];
  const why = {
    purpose: 'Start with the job. Everything else builds on it.',
    output: 'Add Output so the answer comes back in the shape you want.',
    test: 'Add Test so you can check the answer.',
    role: 'Add Role & context so the answer fits the right person.',
    parameters: 'Add Parameters to set limits.',
    materials: 'Add Materials if you have notes or an example.',
  };
  const next = ready ? order.find((id) => !done.includes(id)) || null : 'purpose';
  return { done, ready, next, tip: next ? why[next] : 'All six letters are in. Copy it and try it.' };
}

/** Turn a quick pick on or off inside a comma-separated answer. */
export function toggleChip(value, chip, one) {
  const parts = clean(value).split(/\s*,\s*/).filter(Boolean);
  const on = parts.includes(chip);
  if (one) return on && parts.length === 1 ? '' : chip;
  return (on ? parts.filter((p) => p !== chip) : [...parts, chip]).join(', ');
}

export const hasChip = (value, chip) => clean(value).split(/\s*,\s*/).includes(chip);

/** Simple pattern check for private details. It catches common shapes, not everything. */
export function privateInfo(answers) {
  const text = Object.values(sanitize(answers)).join('\n');
  const found = [];
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text)) found.push('an email address');
  if (/(?:^|[^\d])(?:\+?\d{1,2}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]?\d{4}(?!\d)/.test(text)) found.push('a phone number');
  if (/\b\d{1,5}\s+(?:[A-Z][a-z]+\s){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd)\b/.test(text)) found.push('a street address');
  if (/\bpass(?:word|code)\s*(?:is|:|=)\s*\S+/i.test(text)) found.push('a password');
  return found;
}
