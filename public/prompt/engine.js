/*
 * PROMPT engine. Pure functions, no page code, no network.
 * The page uses it today; a future API or class tool can import the same file.
 *
 * To change a question, edit STEPS. To add a ready-made example, edit STARTERS.
 */

export const STEPS = [
  {
    id: 'purpose', letter: 'P', name: 'Purpose', heading: 'Purpose',
    ask: 'What do you want to make happen?',
    fields: [
      { id: 'task', label: 'The job', out: 'Task', long: true, max: 1200, placeholder: 'Make a 10-question quiz about volcanoes' },
      { id: 'win', label: 'What would a great result do for you?', out: 'Ideal outcome', max: 400, placeholder: 'I can answer every question without my notes' },
    ],
  },
  {
    id: 'role', letter: 'R', name: 'Role & context', heading: 'Role and context',
    ask: 'Who should the AI be, and who is this for?',
    fields: [
      { id: 'role', label: 'AI plays the part of', out: 'Act as', one: true, max: 200, placeholder: 'A patient science tutor', chips: ['A patient tutor', 'A game designer', 'A video editor', 'A coach', 'A business helper'] },
      { id: 'audience', label: 'Made for', out: 'Audience', one: true, max: 200, placeholder: 'A 7th grader', chips: ['Just me', 'My class', 'My friends', 'Little kids', 'Customers'] },
      { id: 'situation', label: 'What is going on?', out: 'Situation', long: true, max: 800, placeholder: 'I have a test on Friday and plate tectonics confuses me' },
    ],
  },
  {
    id: 'output', letter: 'O', name: 'Output', heading: 'Output',
    ask: 'What should it look like?',
    fields: [
      { id: 'format', label: 'Format', out: 'Format', one: true, max: 200, placeholder: 'A quiz', chips: ['Step-by-step list', 'Table', 'Quiz', 'Script', 'Story', 'Email'] },
      { id: 'sections', label: 'Parts to include', out: 'Sections', max: 400, placeholder: 'Questions, answers, one memory trick for each' },
      { id: 'tone', label: 'Vibe', out: 'Tone', max: 200, placeholder: 'Funny but clear', chips: ['Funny', 'Chill', 'Hyped', 'Serious', 'Super simple'] },
    ],
  },
  {
    id: 'materials', letter: 'M', name: 'Materials', heading: 'Materials',
    ask: 'What can the AI work from?',
    fields: [
      { id: 'source', label: 'Notes, facts or text to use', out: 'Use this source material', long: true, block: true, max: 6000, placeholder: 'Paste your notes here' },
      { id: 'example', label: 'An example you like', out: 'Match the style of this example', long: true, block: true, max: 2000, placeholder: 'Q: What is magma? A: Melted rock under the ground.' },
    ],
  },
  {
    id: 'parameters', letter: 'P', name: 'Parameters', heading: 'Parameters',
    ask: 'What are the rules?',
    fields: [
      { id: 'length', label: 'How long?', out: 'Length', one: true, max: 120, placeholder: 'Fits on one page', chips: ['Under 100 words', 'One page', '5 minutes to read', '10 items'] },
      { id: 'must', label: 'Always', out: 'Must', max: 400, placeholder: 'Use words a 12-year-old knows', chips: ['Use simple words', 'Give real examples', 'Explain hard words'] },
      { id: 'avoid', label: 'Never', out: 'Avoid', max: 400, placeholder: 'Topics we have not covered yet', chips: ['Made-up facts', 'Long paragraphs', 'Doing my homework for me'] },
    ],
  },
  {
    id: 'test', letter: 'T', name: 'Test', heading: 'Test',
    ask: 'How will you know it is right?',
    fields: [
      { id: 'success', label: 'It passes if', out: 'Success criteria', max: 500, placeholder: 'Every answer matches my notes' },
      { id: 'checks', label: 'Make the AI', out: 'Before you finish', max: 500, placeholder: 'Check the maths twice', chips: ['Say when you are not sure', 'List facts I should verify', 'Check your work against the success criteria', 'Ask me questions first if something is missing'] },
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

/** The filled sections, in PROMPT order. */
export function sections(answers) {
  const a = sanitize(answers);
  return STEPS.map((s) => ({
    id: s.id, letter: s.letter, heading: s.heading,
    lines: s.fields.filter((f) => a[f.id]).map((f) => ({ label: f.out, value: a[f.id], block: !!f.block })),
  })).filter((s) => s.lines.length);
}

function lineText(l) {
  if (!l.block) return `${l.label}: ${l.value}`;
  // Make the fence longer than any run of quotes in the pasted text, so it cannot close early.
  const longest = Math.max(2, ...(l.value.match(/"+/g) || []).map((q) => q.length));
  const fence = '"'.repeat(longest + 1);
  return `${l.label}:\n${fence}\n${l.value}\n${fence}`;
}

/** The finished prompt as plain text. */
export function buildPrompt(answers) {
  return sections(answers)
    .map((s) => `# ${s.heading}\n${s.lines.map(lineText).join('\n')}`)
    .join('\n\n');
}

/** What is filled in, and the most useful thing to add next. */
export function progress(answers) {
  const done = sections(answers).map((s) => s.id);
  const ready = !!sanitize(answers).task;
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
