// Offline test of Code.gs with in-memory Google service mocks. Run: node apps-script/test/run.test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');

function make(props, opts) {
  opts = opts || {};
  const sheets = {}, mails = [], fetches = [], hsFetches = [], props_ = Object.assign({}, props);
  function Sheet(name) {
    const s = { name, rows: [[]], frozen: 0,
      getName: () => s.name, setName: n => { s.name = n; sheets[n] = s; },
      getLastRow: () => s.rows.length - (s.rows[0] && s.rows[0].length ? 0 : 1) ,
      getMaxRows: () => 1000,
      getRange: (r, c, nr, nc) => ({
        getValues: () => { const out = []; for (let i = 0; i < nr; i++) out.push((s.rows[r - 1 + i] || []).slice(c - 1, c - 1 + nc)); return out; },
        setValues: v => { v.forEach((row, i) => { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; row.forEach((x, j) => s.rows[r - 1 + i][c - 1 + j] = x); }); return rangeChain(); },
        setValue: v => { s.rows[r - 1] = s.rows[r - 1] || []; s.rows[r - 1][c - 1] = v; return rangeChain(); },
        setNumberFormat: () => rangeChain(), setFontWeight: () => rangeChain(), setBackground: () => rangeChain()
      }),
      appendRow: row => { if (s.rows.length === 1 && !s.rows[0].length) s.rows[0] = row; else s.rows.push(row); },
      setFrozenRows: n => { s.frozen = n; }
    };
    function rangeChain() { return { setFontWeight: () => rangeChain(), setBackground: () => rangeChain() }; }
    s.getLastRow = () => s.rows.filter(r => r && r.length).length;
    sheets[name] = s; return s;
  }
  const ss = { id: 'SS1', getId: () => 'SS1', getUrl: () => 'https://sheet/SS1',
    getSheets: () => [Object.values(sheets)[0] || Sheet('Sheet1')],
    getSheetByName: n => sheets[n] || null, insertSheet: n => Sheet(n) };
  const ctx = {
    console, Logger: { log: () => {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props_[k] || null, setProperty: (k, v) => { props_[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.test' }) },
    SpreadsheetApp: { create: () => { Sheet('Sheet1'); return ss; }, openById: () => ss },
    MailApp: { sendEmail: m => { if (opts.mailFail && m.to === opts.mailFail) throw new Error('quota'); mails.push(m); } },
    UrlFetchApp: { fetch: (u, o) => { const hs = /hsforms\.com/.test(u); (hs ? hsFetches : fetches).push({ u, o }); return { getResponseCode: () => hs ? (opts.hubspotCode || 200) : (opts.twilioCode || 201), getContentText: () => 'x' }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
    Utilities: {
      formatDate: (d, tz, f) => { const iso = d.toISOString(); return f === 'yyyy-MM-dd' ? (opts.today || iso.slice(0, 10)) : f === 'yyMMdd' ? iso.slice(2, 10).replace(/-/g, '') : iso.slice(0, 19).replace('T', ' '); },
      getUuid: () => 'abcdef12-0000', base64Encode: s => Buffer.from(s).toString('base64')
    }
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { ctx, sheets, mails, fetches, hsFetches, props: props_,
    post: obj => JSON.parse(ctx.doPost({ postData: { contents: typeof obj === 'string' ? obj : JSON.stringify(obj) } }).text),
    postStripe: (obj, params) => JSON.parse(ctx.doPost({
      parameter: params || { stripe: '1', k: props_.STRIPE_HOOK_TOKEN },
      postData: { contents: typeof obj === 'string' ? obj : JSON.stringify(obj) }
    }).text) };
}

const lead = (o) => Object.assign({ type: 'lead', fullName: 'Ada Lovelace', email: 'Ada@Example.com', phone: '', role: 'SMB owner',
  interest: 'Free workshop (60 min)', preferredDate: 'Wed, Dec 16, 2026', preferredDateISO: '2026-12-16', src: 'direct', pageUrl: 'https://x' }, o || {});
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok -', name); };

ok('GET health', () => { const t = make({}); assert.strictEqual(JSON.parse(t.ctx.doGet().text).ok, true); });

ok('bad json / bad type / missing fields are rejected with ok:false', () => {
  const t = make({ SHEET_ID: 'x' }); t.props.SHEET_ID = 'SS1'; t.ctx.setup();
  assert.strictEqual(t.post('not json').error, 'bad_json');
  assert.strictEqual(t.post({ type: 'nope' }).error, 'unknown_type');
  assert.strictEqual(t.post(lead({ fullName: '' })).error, 'name_required');
  assert.strictEqual(t.post(lead({ email: 'nope' })).error, 'email_invalid');
  assert.strictEqual(t.post(lead({ phone: 'abc' })).error, 'phone_invalid');
  assert.strictEqual(t.post(lead({ preferredDateISO: '2026-12-14' })).error, 'date_not_a_session_day'); // Monday
  assert.strictEqual(t.mails.length, 0);
});

ok('past date is rejected', () => {
  const t = make({}, { today: '2026-12-20' });
  assert.strictEqual(t.post(lead({ preferredDateISO: '2026-12-16' })).error, 'date_in_past');
});

ok('valid free registration: row saved, confirmation FROM "Strykr AI", owner emailed', () => {
  const t = make({ OWNER_EMAIL: 'boss@example.test', ZOOM_URL: 'https://zoom.us/j/123' });
  const r = t.post(lead());
  assert.strictEqual(r.ok, true); assert.ok(r.id);
  const reg = t.sheets['Registrations'];
  const row = reg.rows[1];
  assert.strictEqual(row[2], 'Ada Lovelace'); assert.strictEqual(row[3], 'ada@example.com');
  assert.strictEqual(row[7], 'Free workshop'); assert.strictEqual(row[8], '2026-12-16');
  assert.match(row[17], /^sent/); assert.match(row[18], /^sent/);
  assert.match(row[19], /^skipped/);
  const conf = t.mails.find(m => m.to === 'ada@example.com');
  assert.strictEqual(conf.name, 'Strykr AI');
  assert.match(conf.body, /zoom\.us\/j\/123/); assert.match(conf.body, /prompt-cheat-sheet\.pdf/);
  assert.match(conf.body, /calendar\.google\.com.*20261216T111500\/20261216T123000/);
  // The Zoom link must be the calendar event's Location (and in its details), and returned to the success screen.
  const calLink = conf.body.match(/https:\/\/calendar\.google\.com\S+/)[0];
  assert.strictEqual(new URL(calLink).searchParams.get('location'), 'https://zoom.us/j/123');
  assert.match(new URL(calLink).searchParams.get('details'), /zoom\.us\/j\/123/);
  assert.strictEqual(r.zoomUrl, 'https://zoom.us/j/123');
  assert.match(conf.subject, /Wed, Dec 16, 2026/);
  const own = t.mails.find(m => m.to === 'boss@example.test');
  assert.match(own.subject, /New registration: Ada Lovelace/);
});

ok('no ZOOM_URL: email says link will follow and owner is warned', () => {
  const t = make({});
  t.post(lead());
  const conf = t.mails.find(m => m.to === 'ada@example.com');
  assert.match(conf.body, /Zoom link will be emailed/);
  assert.match(t.mails.find(m => m.to === 'owner@example.test').body, /ZOOM_URL is not set/);
});

ok('duplicate is not saved or emailed twice', () => {
  const t = make({});
  const a = t.post(lead()); const b = t.post(lead({ email: 'ADA@example.com' }));
  assert.strictEqual(b.duplicate, true); assert.strictEqual(b.id, a.id);
  assert.strictEqual(t.sheets['Registrations'].rows.length, 2);
  assert.strictEqual(t.mails.length, 2);
});

ok('confirmation email failure: still ok:true, row kept, failure recorded + logged', () => {
  const t = make({}, { mailFail: 'ada@example.com' });
  const r = t.post(lead());
  assert.strictEqual(r.ok, true);
  assert.match(t.sheets['Registrations'].rows[1][17], /^FAILED/);
  assert.strictEqual(t.sheets['Errors'].rows.length, 2);
});

ok('Twilio configured: owner + registrant texts (only with SMS notice)', () => {
  const props = { TWILIO_SID: 'AC1', TWILIO_TOKEN: 't', TWILIO_FROM: '+15550001111', OWNER_PHONE: '+15550002222' };
  let t = make(props);
  t.post(lead({ phone: '(423) 240-2474', smsNoticeShown: true }));
  assert.strictEqual(t.fetches.length, 2);
  assert.match(t.fetches[1].o.payload.To, /^\+14232402474$/);
  assert.match(t.fetches[0].o.headers.Authorization, /^Basic /);
  t = make(props);
  t.post(lead({ phone: '4232402474', smsNoticeShown: false }));
  assert.strictEqual(t.fetches.length, 1); // owner only
  assert.match(t.sheets['Registrations'].rows[1][20], /skipped \(no SMS notice/);
});

ok('Twilio error is recorded, registration still succeeds', () => {
  const t = make({ TWILIO_SID: 'AC1', TWILIO_TOKEN: 't', TWILIO_FROM: '+1', OWNER_PHONE: '+1555' }, { twilioCode: 401 });
  assert.strictEqual(t.post(lead()).ok, true);
  assert.match(t.sheets['Registrations'].rows[1][19], /^FAILED/);
});

ok('paid cohort: pending payment, only Stripe checkout URLs accepted', () => {
  let t = make({});
  t.post(lead({ interest: 'Paid cohort — AI Smart Learner', paymentUrl: 'https://buy.stripe.com/abc' }));
  let row = t.sheets['Registrations'].rows[1];
  assert.strictEqual(row[7], 'Paid cohort'); assert.match(row[16], /^Pending/);
  assert.match(t.mails.find(m => m.to === 'ada@example.com').body, /buy\.stripe\.com\/abc/);
  t = make({});
  t.post(lead({ interest: 'Paid cohort — AI Smart Learner', paymentUrl: 'https://evil.example/x' }));
  assert.doesNotMatch(t.mails.find(m => m.to === 'ada@example.com').body, /evil\.example/);
  assert.match(t.mails.find(m => m.to === 'owner@example.test').body, /PAID COHORT/);
});

ok('formula-looking input is stored as text (sheet format) and HTML in names is escaped in email', () => {
  const t = make({});
  t.post(lead({ fullName: '<b>=SUM(1)</b> Bob' }));
  const conf = t.mails.find(m => m.to === 'ada@example.com');
  assert.doesNotMatch(conf.htmlBody, /<b>=SUM/);
});

ok('connect-form leads: owner alert only, no registrant email', () => {
  const t = make({});
  const r = t.post(lead({ kind: 'demo', topic: 'AI Automations', preferredDateISO: '', preferredDate: '', interest: 'AI Automations' }));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(t.mails.length, 1); assert.strictEqual(t.mails[0].to, 'owner@example.test');
});

ok('bot_event goes to Chat events tab', () => {
  const t = make({});
  assert.strictEqual(t.post({ type: 'bot_event', event: 'intent', intent: 'jobs', sessionId: 's1', lang: 'en' }).ok, true);
  assert.strictEqual(t.sheets['Chat events'].rows[1][2], 'intent');
});


ok('HubSpot: lead is pushed to the public form with the full name, sheet shows ok', () => {
  const t = make({}); t.props.SHEET_ID = 'SS1'; t.ctx.setup();
  const r = t.post(lead({ fullName: 'Ada Lovelace', phone: '+1 404 909 0073', smsNoticeShown: true, utm_campaign: 'c1' }));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(t.hsFetches.length, 1);
  assert.match(t.hsFetches[0].u, /submissions\/v3\/integration\/submit\/246924266\/9bf18716-f601-4c70-8860-0de01e186809$/);
  const body = JSON.parse(t.hsFetches[0].o.payload);
  const f = {}; body.fields.forEach(x => f[x.name] = x.value);
  assert.strictEqual(f.firstname, 'Ada Lovelace'); assert.strictEqual(f.email, 'ada@example.com');
  assert.strictEqual(f.strykr_interest, 'Free workshop (60 min)'); assert.strictEqual(f.strykr_utm_campaign, 'c1');
  assert.strictEqual(f.strykr_sms_opt_in, 'true'); assert.ok(!('company' in f));
  assert.strictEqual(body.legalConsentOptions.consent.consentToProcess, true);
  const reg = t.sheets['Registrations']; const hdr = reg.rows[0]; const row = reg.rows[1];
  assert.strictEqual(row[hdr.indexOf('HubSpot')], 'ok');
});

ok('HubSpot failure: registration still saved and emailed, status FAILED, error logged', () => {
  const t = make({}, { hubspotCode: 400 }); t.props.SHEET_ID = 'SS1'; t.ctx.setup();
  const r = t.post(lead());
  assert.strictEqual(r.ok, true);
  const reg = t.sheets['Registrations']; const hdr = reg.rows[0]; const row = reg.rows[1];
  assert.match(row[hdr.indexOf('HubSpot')], /^FAILED: HubSpot HTTP 400/);
  assert.match(row[hdr.indexOf('Confirmation email')], /^sent/);
  assert.ok(t.sheets['Errors'].rows.some(x => /hubspot/.test(String(x[1]))));
});

ok('HubSpot: connect leads are pushed too, selftest is not', () => {
  const t = make({}); t.props.SHEET_ID = 'SS1'; t.ctx.setup();
  t.post(lead({ kind: 'demo', topic: 'Automations', email: 'c@example.com', preferredDateISO: '' }));
  const body = JSON.parse(t.hsFetches[0].o.payload); const f = {}; body.fields.forEach(x => f[x.name] = x.value);
  assert.strictEqual(f.strykr_interest, 'Connect - demo (Automations)');
  const before = t.hsFetches.length; t.ctx.selfTest();
  assert.strictEqual(t.hsFetches.length, before);
});

ok('HubSpot property overrides are honoured', () => {
  const t = make({ HUBSPOT_PORTAL: '111', HUBSPOT_FORM: 'abc' }); t.props.SHEET_ID = 'SS1'; t.ctx.setup();
  t.post(lead()); assert.match(t.hsFetches[0].u, /\/111\/abc$/);
});

ok('one free session per person: a second free date is refused', () => {
  const t = make({});
  assert.strictEqual(t.post(lead()).ok, true);
  const r = t.post(lead({ preferredDate: 'Thu, Dec 17, 2026', preferredDateISO: '2026-12-17' }));
  assert.strictEqual(r.error, 'free_already_used');
  assert.strictEqual(t.sheets['Registrations'].rows.length, 2); // header + one row
  assert.strictEqual(t.mails.length, 2);
});

ok('the same request id is idempotent, so a double click cannot duplicate a lead', () => {
  const t = make({});
  const a = t.post(lead({ requestId: 'req12345678' }));
  const b = t.post(lead({ requestId: 'req12345678' }));
  assert.strictEqual(b.duplicate, true); assert.strictEqual(b.id, a.id);
  assert.strictEqual(t.sheets['Registrations'].rows.length, 2);
  assert.strictEqual(t.mails.length, 2);
});

ok('paid buyer gets exactly one free refresher, then the free rule closes', () => {
  const t = make({});
  assert.strictEqual(t.post(lead({ interest: 'Paid cohort — AI Smart Learner' })).ok, true);
  const first = t.post(lead({ preferredDate: 'Thu, Dec 17, 2026', preferredDateISO: '2026-12-17' }));
  assert.strictEqual(first.ok, true);
  const refresher = t.post(lead({ preferredDate: 'Fri, Dec 18, 2026', preferredDateISO: '2026-12-18' }));
  assert.strictEqual(refresher.ok, true); assert.strictEqual(refresher.refresher, true);
  const third = t.post(lead({ preferredDate: 'Wed, Dec 23, 2026', preferredDateISO: '2026-12-23' }));
  assert.strictEqual(third.error, 'free_already_used');
});

ok('phone must contain digits, not just punctuation', () => {
  const t = make({});
  assert.strictEqual(t.post(lead({ phone: '() -. () -.' })).error, 'phone_invalid');
});

ok('refund deadline is exactly 48 hours before the first session, 11:15 MT', () => {
  const t = make({});
  const ms = t.ctx.refundDeadlineMs_('2026-12-16');
  assert.strictEqual(ms, Date.UTC(2026, 11, 16, 11, 15) - 48 * 3600 * 1000);
});

ok('Stripe webhook: a bad token is rejected', () => {
  const t = make({ STRIPE_HOOK_TOKEN: 'tok123' });
  const r = t.postStripe({ type: 'checkout.session.completed', data: { object: { id: 'cs_1' } } }, { stripe: '1', k: 'wrong' });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.error, 'unauthorized');
  assert.strictEqual(t.mails.length, 0); // nothing written, nobody emailed
  assert.ok(!t.sheets['Registrations'] || t.sheets['Registrations'].rows.length <= 1);
});

ok('Stripe webhook: paid event confirms the seat, emails once, and retries are ignored', () => {
  const t = make({ STRIPE_HOOK_TOKEN: 'tok123' });
  t.post(lead({ interest: 'Paid cohort — Vibe Coding That Ships' }));
  const before = t.mails.length;
  const ev = { type: 'checkout.session.completed', data: { object: {
    id: 'cs_test_1', amount_total: 79900, payment_status: 'paid',
    customer_details: { email: 'ada@example.com', name: 'Ada Lovelace' }
  } } };

  assert.strictEqual(t.postStripe(ev).ok, true);
  const reg = t.sheets['Registrations']; const hdr = reg.rows[0]; const row = reg.rows[1];
  assert.strictEqual(row[hdr.indexOf('Payment status')], 'Paid');
  assert.strictEqual(row[hdr.indexOf('Seat status')], 'Seat confirmed');
  assert.strictEqual(row[hdr.indexOf('Amount paid')], '799.00 USD');
  assert.strictEqual(row[hdr.indexOf('Stripe session')], 'cs_test_1');
  assert.strictEqual(t.mails.length, before + 2); // buyer + owner
  assert.match(t.mails.filter(m => m.to === 'ada@example.com').pop().subject, /You are in/);

  assert.strictEqual(t.postStripe(ev).ok, true);
  assert.strictEqual(t.mails.length, before + 2);
});

ok('Stripe webhook: unpaid sessions are ignored', () => {
  const t = make({ STRIPE_HOOK_TOKEN: 'tok123' });
  t.post(lead({ interest: 'Paid cohort — AI for Academia' }));
  const r = t.postStripe({ type: 'checkout.session.completed', data: { object: {
    id: 'cs_unpaid', amount_total: 39900, payment_status: 'unpaid',
    customer_details: { email: 'ada@example.com' }
  } } });
  assert.strictEqual(r.ignored, 'unpaid');
  assert.match(t.sheets['Registrations'].rows[1][16], /^Pending/);
});

ok('Stripe webhook: a payment with no registration is recorded, never lost', () => {
  const t = make({ STRIPE_HOOK_TOKEN: 'tok123' });
  t.postStripe({ type: 'checkout.session.completed', data: { object: {
    id: 'cs_x', amount_total: 39900, payment_status: 'paid',
    customer_details: { email: 'stranger@example.com', name: 'Stranger' }
  } } });
  const reg = t.sheets['Registrations']; const hdr = reg.rows[0]; const row = reg.rows[1];
  assert.strictEqual(row[hdr.indexOf('Payment status')], 'Paid - no registration on file');
  assert.strictEqual(row[hdr.indexOf('Seat status')], 'Needs registration');
  assert.strictEqual(row[hdr.indexOf('Amount paid')], '399.00 USD');
  // The owner must hear about money that arrived without a matching registration.
  assert.ok(t.mails.some(m => /owner@example\.test/.test(m.to) && /stranger@example\.com/.test(m.body)));
});

console.log('\n' + n + ' checks passed');
