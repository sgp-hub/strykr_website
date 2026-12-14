/**
 * Strykr AI — campaign leads endpoint (Google Apps Script web app).
 *
 * What it does, per registration:
 *   1. Validates the payload and ignores exact duplicates.
 *   2. Saves a row to the campaign Google Sheet (so nothing is lost).
 *   3. Emails the registrant a confirmation FROM the display name "Strykr AI"
 *      (cheat sheet link, Zoom link, add-to-calendar link).
 *   4. Emails the owner ("someone registered").
 *   5. Optionally texts the owner and the registrant through Twilio.
 *   6. Returns a real JSON answer: {ok:true,...} or {ok:false,error:"..."}.
 *      The website only shows "You are registered" when it gets ok:true.
 *
 * Each notification is independent: if one fails, the row is still saved and
 * the failure is written to the row's status columns and the "Errors" tab.
 *
 * Configuration lives in Script Properties (Project Settings > Script
 * properties). Nothing secret is stored in this file. See SETUP.md.
 */

var VERSION = '2026-12-13a-paid-cohorts';

var CFG = {
  SPREADSHEET_NAME: 'Strykr AI - AI Prompt Engineering Campaign - Registrations',
  TAB_REG: 'Registrations',
  TAB_EVENTS: 'Chat events',
  TAB_ERRORS: 'Errors',
  TZ: 'America/Denver',
  SENDER_NAME: 'Strykr AI',
  SITE: 'https://www.strykrai.com',
  CHEAT_SHEET_URL: 'https://www.strykrai.com/free-intro/assets/prompt-cheat-sheet.pdf',
  SESSION_START: '111500', // 11:15 AM MT
  SESSION_END: '123000',   // 12:30 PM MT (75-minute block)
  MAX_EVENT_ROWS: 20000,
  // Public HubSpot form (same IDs the website already contains). Override with the
  // HUBSPOT_PORTAL / HUBSPOT_FORM script properties if the form ever changes.
  HUBSPOT_PORTAL: '246924266',
  HUBSPOT_FORM: '9bf18716-f601-4c70-8860-0de01e186809',
  // No refunds inside this many hours of the cohort's first session.
  REFUND_HOURS: 48,
  // Re-clicking submit inside this window is treated as the same registration.
  IDEMPOTENT_MINUTES: 10
};

var FREE_INTEREST = 'Free workshop (60 min)';

/**
 * Paid cohorts. `price` is in cents (Stripe amount_total); `link` is the live
 * Stripe Payment Link. Keep this table and CFG.paymentLinks in index.html in sync.
 * Refund deadline = first session start (the free workshop the cohort opens with)
 * minus CFG.REFUND_HOURS.
 */
var COHORTS = {
  'Paid cohort — AI Smart Learner':                { label: 'AI Smart Learner',                price: 29900, link: 'https://buy.stripe.com/fZudR2eXAb3E56UgzfaEE01' },
  'Paid cohort — The AI-Ready Teacher':            { label: 'The AI-Ready Teacher',            price: 39900, link: 'https://buy.stripe.com/28E3co5n06No42QfvbaEE00' },
  'Paid cohort — AI for Academia':                 { label: 'AI for Academia',                 price: 39900, link: 'https://buy.stripe.com/28E6oA3eSc7I6aYaaRaEE03' },
  'Paid cohort — Build Your First Business Agent': { label: 'Build Your First Business Agent', price: 119900, link: 'https://buy.stripe.com/3cI6oAdTw7Rs0QEer7aEE02' },
  'Paid cohort — Vibe Coding That Ships':          { label: 'Vibe Coding That Ships',          price: 79900, link: 'https://buy.stripe.com/14A14g3eS1t47f25UBaEE04' }
};

function cohort_(interest) {
  return COHORTS[String(interest || '')] || null;
}

var REG_HEADERS = [
  'Submitted (MT)', 'Registration ID', 'Full name', 'Email', 'Phone', 'Role',
  'Session interest', 'Type', 'Preferred date', 'Source', 'UTM source',
  'UTM medium', 'UTM campaign', 'Channel', 'Phone given (SMS notice shown)',
  'Marketing email opt-in', 'Payment status', 'Confirmation email',
  'Owner email', 'Owner SMS', 'Registrant SMS', 'Visitor time zone',
  'Page URL', 'Company', 'Topic', 'Message', 'Notes', 'HubSpot',
  // Appended (never insert above: existing rows would shift).
  'Request ID', 'Seat status', 'Paid at', 'Amount paid', 'Stripe session',
  'Refund deadline', 'Refresher'
];

var COL = {};
REG_HEADERS.forEach(function (h, i) { COL[h] = i + 1; });

/* ----------------------------- web entry points ----------------------------- */

function doGet() {
  return json_({ ok: true, service: 'strykr-leads', version: VERSION, ts: new Date().toISOString() });
}

function doPost(e) {
  // Stripe posts here too, on the same deployment: /exec?stripe=1&k=<token>.
  // Apps Script web apps cannot read request headers, so the shared token in the
  // URL (plus an optional Stripe API re-check) is the authenticity check.
  if (e && e.parameter && String(e.parameter.stripe) === '1') return stripeHook_(e);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }
  try {
    var raw = (e && e.postData && e.postData.contents) || '';
    var p;
    try { p = JSON.parse(raw); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
    return json_(handle_(p));
  } catch (err) {
    logError_('doPost', err);
    return json_({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

/* --------------------------------- handlers --------------------------------- */

function handle_(p) {
  if (!p || typeof p !== 'object') return { ok: false, error: 'bad_payload' };

  if (p.type === 'bot_event') {
    appendEvent_(p);
    return { ok: true };
  }
  if (p.type === 'paid_status') return paidStatus_(p);
  if (p.type !== 'lead') return { ok: false, error: 'unknown_type' };

  var d = clean_(p);
  var problem = validate_(d);
  if (problem) return { ok: false, error: problem };

  var sh = sheet_(CFG.TAB_REG);

  // Idempotency: the same request id always returns the same answer, so a double
  // click or a retried timeout never creates a second row or a second email.
  if (d.requestId) {
    var same = findByRequestId_(sh, d.requestId);
    if (same) return okRow_(same, d, true);
  }

  var history = rowsForEmail_(sh, d.email);
  var freeCount = history.filter(function (r) { return !r.paid; }).length;
  var paidCount = history.filter(function (r) { return r.paid; }).length;

  // Same email + same interest: a fast repeat is the same registration, anything
  // later is a real duplicate and must be shown as an error, not a success.
  var dup = history.filter(function (r) {
    return r.interest === d.interest && r.date === (d.dateISO || d.dateLabel);
  }).pop();
  if (dup) {
    if (minutesSince_(dup.when) <= CFG.IDEMPOTENT_MINUTES) return okRow_(dup, d, true);
    return { ok: false, error: 'already_registered', id: dup.id, interest: d.interest };
  }

  // One free session per person. A paid buyer earns exactly one free refresher.
  if (!d.paid) {
    if (freeCount >= 2 || (freeCount >= 1 && paidCount === 0)) {
      return {
        ok: false,
        error: 'free_already_used',
        firstFreeDate: (history.filter(function (r) { return !r.paid; })[0] || {}).date || '',
        paidCohort: paidCount > 0,
        message: freeCount >= 2
          ? 'You have already used your free session and your one refresher.'
          : 'Each person gets one free session.'
      };
    }
  }

  var id = 'R' + Utilities.formatDate(new Date(), CFG.TZ, 'yyMMdd') + '-' +
           Utilities.getUuid().slice(0, 6).toUpperCase();
  var isRefresher = !d.paid && freeCount >= 1 && paidCount >= 1;
  var row = buildRow_(d, id, isRefresher);
  sh.appendRow(row);
  var rowNo = sh.getLastRow();

  var status = notify_(d, id);
  sh.getRange(rowNo, COL['Confirmation email']).setValue(status.registrantEmail);
  sh.getRange(rowNo, COL['Owner email']).setValue(status.ownerEmail);
  sh.getRange(rowNo, COL['Owner SMS']).setValue(status.ownerSms);
  sh.getRange(rowNo, COL['Registrant SMS']).setValue(status.registrantSms);
  sh.getRange(rowNo, COL['HubSpot']).setValue(status.hubspot);

  // zoomUrl lets the success screen build a calendar link with the Zoom link as its Location.
  return {
    ok: true, id: id, duplicate: false, refresher: isRefresher,
    emailStatus: status.registrantEmail,
    paid: d.paid,
    price: d.paid ? cohort_(d.interest).price : 0,
    paymentUrl: d.paid ? (cohort_(d.interest) || {}).link || '' : '',
    refundDeadline: d.paid ? refundDeadlineLabel_(d.dateISO) : '',
    zoomUrl: d.kind || d.paid ? '' : prop_('ZOOM_URL')
  };
}

function okRow_(r, d, idempotent) {
  return {
    ok: true, duplicate: true, idempotent: !!idempotent, id: r.id,
    emailStatus: 'already sent',
    paid: r.paid,
    price: r.paid && cohort_(r.interest) ? cohort_(r.interest).price : 0,
    paymentUrl: r.paid && cohort_(r.interest) ? cohort_(r.interest).link : '',
    refundDeadline: r.paid ? refundDeadlineLabel_(r.date) : '',
    zoomUrl: r.paid ? '' : prop_('ZOOM_URL')
  };
}

/** Lets the success screen confirm a payment that landed a few seconds ago. */
function paidStatus_(p) {
  var email = String(p.email || '').trim().toLowerCase();
  var id = String(p.id || '').trim();
  if (!email && !id) return { ok: false, error: 'email_required' };
  var rows = rowsForEmail_(sheet_(CFG.TAB_REG), email);
  var row = rows.filter(function (r) { return !id || r.id === id; }).pop();
  if (!row) return { ok: false, error: 'not_found' };
  var paid = /^paid/i.test(row.payment);
  return {
    ok: true,
    id: row.id,
    paymentStatus: row.payment,
    paid: paid,
    refundDeadline: row.refundDeadline,
    seat: row.seat
  };
}


function clean_(p) {
  function s(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 200); }
  var full = s(p.fullName || p.firstName, 120);
  if (!full && p.kind === 'subscribe') full = 'Subscriber'; // the Connect subscribe form has an optional name
  var parts = full.split(/\s+/);
  var interest = s(p.interest, 120);
  var iso = s(p.preferredDateISO, 10);
  return {
    fullName: full,
    firstName: parts[0] || '',
    email: s(p.email, 160).toLowerCase(),
    phone: s(p.phone, 30),
    role: s(p.role, 80),
    interest: interest,
    paid: /^Paid cohort/i.test(interest),
    dateISO: /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : '',
    dateLabel: s(p.preferredDate, 60),
    src: s(p.src, 60),
    utmSource: s(p.utm_source, 120),
    utmMedium: s(p.utm_medium, 120),
    utmCampaign: s(p.utm_campaign, 120),
    channel: s(p.channel || (p.kind ? 'connect' : 'web'), 30),
    kind: s(p.kind, 30),
    marketingOptIn: p.marketingOptIn === true,
    smsNoticeShown: p.smsNoticeShown === true,
    tz: s(p.tz, 60),
    pageUrl: s(p.pageUrl, 300),
    company: s(p.company, 160),
    topic: s(p.topic, 160),
    message: s(p.message, 1000),
    paymentUrl: /^https:\/\/buy\.stripe\.com\//.test(String(p.paymentUrl || '')) ? String(p.paymentUrl).slice(0, 300) : '',
    requestId: /^[A-Za-z0-9_-]{8,64}$/.test(String(p.requestId || '')) ? String(p.requestId) : ''
  };
}

function validate_(d) {
  if (!d.fullName || d.fullName.length < 2) return 'name_required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return 'email_invalid';
  if (d.phone && !validPhone_(d.phone)) return 'phone_invalid';
  if (!d.kind && d.interest !== FREE_INTEREST && !cohort_(d.interest)) return 'interest_invalid';
  if (d.dateISO) {
    var today = Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd');
    if (d.dateISO < today) return 'date_in_past';
    var dow = new Date(d.dateISO + 'T12:00:00Z').getUTCDay();
    if ([3, 4, 5].indexOf(dow) === -1) return 'date_not_a_session_day';
  }
  return '';
}

/** A phone number must contain at least 7 digits; punctuation alone is not a number. */
function validPhone_(v) {
  var s = String(v || '').trim();
  if (!/^[+()\d\s.\-]{7,30}$/.test(s)) return false;
  return (s.replace(/\D/g, '').length >= 7);
}

function findDuplicate_(sh, d) {
  var rows = rowsForEmail_(sh, d.email);
  var hit = rows.filter(function (r) { return r.interest === d.interest; })[0];
  return hit ? hit.id : '';
}

/** One sheet row -> the shape the rest of the script uses. Single source of truth. */
function regFromRow_(r, rowNumber) {
  var interest = String(r[COL['Session interest'] - 1]);
  return {
    row: rowNumber,
    id: String(r[COL['Registration ID'] - 1]),
    name: String(r[COL['Full name'] - 1]),
    email: String(r[COL['Email'] - 1]).trim().toLowerCase(),
    interest: interest,
    paid: /^Paid cohort/i.test(interest),
    type: String(r[COL['Type'] - 1]),
    when: String(r[COL['Submitted (MT)'] - 1]),
    date: String(r[COL['Preferred date'] - 1]),
    payment: String(r[COL['Payment status'] - 1]),
    seat: String(r[COL['Seat status'] - 1]),
    refundDeadline: String(r[COL['Refund deadline'] - 1]),
    stripeSession: String(r[COL['Stripe session'] - 1]),
    amount: r[COL['Amount paid'] - 1],
    requestId: String(r[COL['Request ID'] - 1])
  };
}

function allRows_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var vals = sh.getRange(2, 1, last - 1, REG_HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < vals.length; i++) {
    if (!String(vals[i][COL['Email'] - 1]).trim()) continue; // blank/trailing row
    out.push(regFromRow_(vals[i], i + 2));
  }
  return out;
}

function rowsForEmail_(sh, email) {
  var want = String(email || '').trim().toLowerCase();
  if (!want) return [];
  return allRows_(sh).filter(function (r) { return r.email === want; });
}

function findByRequestId_(sh, requestId) {
  if (!requestId) return null;
  var hits = allRows_(sh).filter(function (r) { return r.requestId === requestId; });
  return hits.length ? hits[hits.length - 1] : null;
}

/** Minutes since a 'yyyy-MM-dd HH:mm:ss' stamp written by this script (MT). */
function minutesSince_(stamp) {
  try {
    var parts = String(stamp).split(' ');
    var ymd = parts[0].split('-'), hms = parts[1].split(':');
    var ms = zonedToUtc_(+ymd[0], +ymd[1], +ymd[2], +hms[0], +hms[1], CFG.TZ);
    return (Date.now() - ms) / 60000;
  } catch (e) { return 1e9; }
}

function buildRow_(d, id, isRefresher) {
  var r = new Array(REG_HEADERS.length).fill('');
  function put(h, v) { r[COL[h] - 1] = v; }
  put('Submitted (MT)', Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm:ss'));
  put('Registration ID', id);
  put('Full name', d.fullName);
  put('Email', d.email);
  put('Phone', d.phone);
  put('Role', d.role);
  put('Session interest', d.interest);
  put('Type', d.kind ? 'Connect: ' + d.kind : (d.paid ? 'Paid cohort' : (isRefresher ? 'Free refresher' : 'Free workshop')));
  put('Preferred date', d.dateISO || d.dateLabel);
  put('Source', d.src);
  put('UTM source', d.utmSource);
  put('UTM medium', d.utmMedium);
  put('UTM campaign', d.utmCampaign);
  put('Channel', d.channel);
  put('Phone given (SMS notice shown)', d.phone ? (d.smsNoticeShown ? 'yes' : 'no') : '');
  put('Marketing email opt-in', d.marketingOptIn ? 'yes' : 'no');
  put('Payment status', d.paid ? 'Pending - awaiting Stripe' : 'n/a (free)');
  put('Confirmation email', 'pending');
  put('Owner email', 'pending');
  put('Owner SMS', 'pending');
  put('Registrant SMS', 'pending');
  put('HubSpot', 'pending');
  put('Visitor time zone', d.tz);
  put('Page URL', d.pageUrl);
  put('Company', d.company);
  put('Topic', d.topic);
  put('Message', d.message);
  put('Request ID', d.requestId);
  put('Seat status', d.paid ? 'Reserved - unpaid' : 'Confirmed');
  put('Refund deadline', d.paid ? refundDeadlineLabel_(d.dateISO) : '');
  put('Refresher', isRefresher ? 'used' : '');
  return r;
}


/* ------------------------------- notifications ------------------------------- */

function props_() { return PropertiesService.getScriptProperties(); }
function prop_(k) { return props_().getProperty(k) || ''; }

function notify_(d, id) {
  var out = { registrantEmail: '', ownerEmail: '', ownerSms: '', registrantSms: '', hubspot: '' };
  var isConnect = !!d.kind;

  // HubSpot contact (workshop, cohort and Connect leads). Never blocks the registration.
  if (d.src === 'selftest') {
    out.hubspot = 'skipped (selftest)';
  } else {
    try {
      out.hubspot = pushHubspot_(d);
    } catch (err) {
      out.hubspot = 'FAILED: ' + String(err.message || err).slice(0, 120);
      logError_('hubspot ' + id, err);
    }
  }

  // Registrant confirmation (workshop + cohort leads; Connect "demo"/"subscribe" get an owner alert only).
  if (isConnect) {
    out.registrantEmail = 'not sent (connect form)';
  } else {
    try {
      sendConfirmation_(d, id);
      out.registrantEmail = 'sent ' + Utilities.formatDate(new Date(), CFG.TZ, 'MM-dd HH:mm');
    } catch (err) {
      out.registrantEmail = 'FAILED: ' + String(err.message || err).slice(0, 120);
      logError_('confirmation email ' + id, err);
    }
  }

  // Owner email
  try {
    sendOwnerEmail_(d, id, out.registrantEmail);
    out.ownerEmail = 'sent';
  } catch (err) {
    out.ownerEmail = 'FAILED: ' + String(err.message || err).slice(0, 120);
    logError_('owner email ' + id, err);
  }

  // Owner SMS (Twilio)
  if (!twilioReady_() || !prop_('OWNER_PHONE')) {
    out.ownerSms = 'skipped (Twilio/OWNER_PHONE not configured)';
  } else {
    try {
      sendSms_(prop_('OWNER_PHONE'),
        'New Strykr registration: ' + d.fullName + ' (' + d.email + ') - ' +
        (d.kind ? d.kind : d.interest) + (d.dateISO ? ' - ' + d.dateISO : '') + '. ID ' + id);
      out.ownerSms = 'sent';
    } catch (err) {
      out.ownerSms = 'FAILED: ' + String(err.message || err).slice(0, 120);
      logError_('owner sms ' + id, err);
    }
  }

  // Registrant SMS: only if they gave a number, saw the SMS notice, and Twilio is configured.
  if (!d.phone) {
    out.registrantSms = 'n/a (no phone)';
  } else if (isConnect) {
    out.registrantSms = 'n/a (connect form)';
  } else if (!d.smsNoticeShown) {
    out.registrantSms = 'skipped (no SMS notice shown)';
  } else if (!twilioReady_()) {
    out.registrantSms = 'skipped (Twilio not configured)';
  } else {
    try {
      var when = d.dateISO ? ' for ' + d.dateISO + ' at 11:15 AM MT' : '';
      sendSms_(normalizePhone_(d.phone),
        'Strykr AI: you are registered' + when + '. Zoom link and cheat sheet are in your email. Reply STOP to opt out.');
      out.registrantSms = 'sent';
    } catch (err) {
      out.registrantSms = 'FAILED: ' + String(err.message || err).slice(0, 120);
      logError_('registrant sms ' + id, err);
    }
  }
  return out;
}

/* --------------------------------- HubSpot --------------------------------- */

/**
 * Submits the lead to the existing HubSpot form (public Forms API, no token needed).
 * Field names match public/free-intro/hubspot.js, which the old flow used. The form
 * has a single first-name field, so the full name goes there.
 */
function pushHubspot_(d) {
  var portal = prop_('HUBSPOT_PORTAL') || CFG.HUBSPOT_PORTAL;
  var form = prop_('HUBSPOT_FORM') || CFG.HUBSPOT_FORM;
  if (!portal || !form) return 'skipped (not configured)';
  var interest = d.kind ? 'Connect - ' + d.kind + (d.topic ? ' (' + d.topic + ')' : '') : d.interest;
  var fields = [
    ['firstname', d.fullName], ['email', d.email], ['phone', d.phone],
    ['strykr_role', d.role], ['strykr_interest', interest],
    ['strykr_preferred_date', d.dateISO || d.dateLabel], ['strykr_src', d.src],
    ['strykr_utm_source', d.utmSource], ['strykr_utm_medium', d.utmMedium],
    ['strykr_utm_campaign', d.utmCampaign], ['strykr_channel', d.channel || 'web'],
    ['strykr_sms_opt_in', d.smsNoticeShown ? 'true' : 'false']
  ].filter(function (f) { return f[1] !== '' && f[1] != null; })
   .map(function (f) { return { name: f[0], value: String(f[1]) }; });
  var res = UrlFetchApp.fetch('https://api.hsforms.com/submissions/v3/integration/submit/' +
      encodeURIComponent(portal) + '/' + encodeURIComponent(form), {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify({
      submittedAt: Date.now(),
      fields: fields,
      context: { pageUri: d.pageUrl || CFG.SITE, pageName: 'AI Prompt Engineering Campaign' },
      legalConsentOptions: { consent: { consentToProcess: true, text: 'I agree to allow STRYKR AI to store and process my personal data.' } }
    })
  });
  var code = res.getResponseCode();
  if (code < 200 || code >= 300) throw new Error('HubSpot HTTP ' + code + ': ' + String(res.getContentText()).slice(0, 160));
  return 'ok';
}

function ownerEmail_() {
  return prop_('OWNER_EMAIL') || Session.getEffectiveUser().getEmail();
}

function sendOwnerEmail_(d, id, regStatus) {
  var lines = [
    'Someone just registered.',
    '',
    'Name: ' + d.fullName,
    'Email: ' + d.email,
    'Phone: ' + (d.phone || '(none)'),
    'Role: ' + d.role,
    'Interest: ' + (d.kind ? 'Connect - ' + d.kind + ' (' + d.topic + ')' : d.interest),
    'Preferred date: ' + (d.dateISO || d.dateLabel || '(none)'),
    'Source: ' + d.src + (d.utmCampaign ? ' / ' + d.utmCampaign : ''),
    'Registration ID: ' + id,
    'Confirmation email to registrant: ' + (regStatus || 'n/a')
  ];
  if (d.message) lines.push('Message: ' + d.message);
  if (d.paid) {
    var c = cohort_(d.interest);
    lines.push('', 'PAID COHORT - payment is pending.',
      'Cohort: ' + (c ? c.label : d.interest),
      'Price: ' + (c ? '$' + (c.price / 100).toFixed(2) : 'unknown'),
      'Checkout: ' + ((c && c.link) || d.paymentUrl || 'none configured'),
      'Refund deadline: ' + (refundDeadlineLabel_(d.dateISO) || 'n/a'),
      'Seat unlocks automatically when Stripe confirms the payment.');
  }
  if (!d.kind && !prop_('ZOOM_URL')) lines.push('', 'WARNING: ZOOM_URL is not set, so the confirmation email told them the Zoom link will follow.');
  var sheetUrl = prop_('SHEET_ID') ? 'https://docs.google.com/spreadsheets/d/' + prop_('SHEET_ID') + '/edit' : '';
  if (sheetUrl) lines.push('', 'Sheet: ' + sheetUrl);
  MailApp.sendEmail({
    to: ownerEmail_(),
    subject: 'New registration: ' + d.fullName + ' - ' + (d.kind ? d.kind : d.interest),
    body: lines.join('\n'),
    name: CFG.SENDER_NAME + ' registrations'
  });
}

function sendConfirmation_(d, id) {
  var zoom = prop_('ZOOM_URL');
  var replyTo = prop_('REPLY_TO') || ownerEmail_();
  var pretty = d.dateISO ? prettyDate_(d.dateISO) : '';
  var payLink = d.paymentUrl || (cohort_(d.interest) ? cohort_(d.interest).link : '');
  var deadline = refundDeadlineLabel_(d.dateISO);
  var subject = d.paid
    ? 'Your spot is saved: ' + d.interest.replace(/^Paid cohort\s*[—-]\s*/i, '')
    : (pretty ? 'You are registered: free AI workshop, ' + pretty : 'You are registered: free AI Prompt Engineering workshop');

  var whenLine = pretty
    ? pretty + ', 11:15 AM - 12:30 PM Mountain Time'
    : 'Any Wednesday, Thursday or Friday, 11:15 AM - 12:30 PM Mountain Time (no sessions on public holidays)';
  var zoomLine = zoom
    ? 'Zoom link: ' + zoom
    : 'Your Zoom link will be emailed to you before the session.';
  var calUrl = d.dateISO ? calendarUrl_(d.dateISO, zoom) : '';

  var text = [
    'Hi ' + d.firstName + ',',
    '',
    d.paid
      ? 'Thanks for choosing ' + d.interest.replace(/^Paid cohort\s*[—-]\s*/i, '') + '. We saved your spot.' +
        (payLink ? ' Complete your payment here: ' + payLink : ' We will email you a secure payment link shortly.')
      : 'You are registered for the free AI Prompt Engineering workshop.',
    '',
    'When: ' + whenLine,
    zoomLine,
    calUrl ? 'Add to calendar: ' + calUrl : '',
    '',
    'Your free prompt cheat sheet: ' + CFG.CHEAT_SHEET_URL,
    '',
    'If you cannot attend live, reply to this email and we will send the recording.',
    d.paid ? 'Every cohort starts with this same free workshop.' : '',
    d.paid && deadline ? 'Refundable until ' + deadline + ' (48 hours before your first session).' : '',
    '',
    'Questions? Just reply to this email.',
    '',
    CFG.SENDER_NAME,
    'Lehi, Utah',
    '',
    'You received this because you registered at ' + CFG.SITE + '/free-intro. This is a one-time confirmation, not a newsletter.'
  ].filter(function (x) { return x !== ''; }).join('\n');

  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#212121;max-width:560px;margin:0 auto;line-height:1.55">' +
    '<div style="background:#050B18;padding:18px 24px;border-radius:12px 12px 0 0;color:#fff;font-weight:900;letter-spacing:.04em">STRYKR AI</div>' +
    '<div style="border:1px solid #E3E7EB;border-top:0;border-radius:0 0 12px 12px;padding:24px">' +
    '<p style="margin:0 0 14px">Hi ' + esc_(d.firstName) + ',</p>' +
    '<p style="margin:0 0 14px">' + (d.paid
      ? 'Thanks for choosing <b>' + esc_(d.interest.replace(/^Paid cohort\s*[—-]\s*/i, '')) + '</b>. We saved your spot.' +
        (payLink
          ? ' <a href="' + esc_(payLink) + '" style="color:#047857;font-weight:700">Complete your payment</a>.'
          : ' We will email you a secure payment link shortly.')
      : 'You are registered for the <b>free AI Prompt Engineering workshop</b>.') + '</p>' +
    '<table style="border:1px solid #E3E7EB;border-radius:10px;padding:12px 16px;width:100%;background:#F7F9FB"><tr><td style="font-size:14px">' +
    '<b>When:</b> ' + esc_(whenLine) + '<br>' +
    (zoom ? '<b>Zoom:</b> <a href="' + esc_(zoom) + '" style="color:#1E6C93">' + esc_(zoom) + '</a>'
          : '<b>Zoom:</b> your link will be emailed before the session.') +
    '</td></tr></table>' +
    '<p style="margin:18px 0 8px"><a href="' + CFG.CHEAT_SHEET_URL + '" style="background:#1E6C93;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:9px;display:inline-block">Download your free prompt cheat sheet</a></p>' +
    (calUrl ? '<p style="margin:0 0 14px;font-size:14px"><a href="' + esc_(calUrl) + '" style="color:#1E6C93">Add the session to your Google Calendar</a></p>' : '') +
    '<p style="font-size:14px;color:#3C4653">Cannot attend live? Reply to this email and we will send the recording.' +
    (d.paid ? ' Every cohort starts with this same free workshop.' : '') + '</p>' +
    (d.paid && deadline ? '<p style="font-size:14px;color:#047857"><b>Refundable until ' + esc_(deadline) + '</b> — 48 hours before your first session.</p>' : '') +
    '<p style="font-size:14px;color:#3C4653">Questions? Just reply to this email.</p>' +
    '<p style="margin:18px 0 0;font-size:14px">' + esc_(CFG.SENDER_NAME) + '<br>Lehi, Utah</p>' +
    '<p style="margin:18px 0 0;font-size:11.5px;color:#5B6673">You received this because you registered at ' + CFG.SITE + '/free-intro. This is a one-time confirmation, not a newsletter.</p>' +
    '</div></div>';

  MailApp.sendEmail({
    to: d.email,
    subject: subject,
    body: text,
    htmlBody: html,
    name: CFG.SENDER_NAME,
    replyTo: replyTo
  });
}

function calendarUrl_(iso, zoom) {
  var day = iso.replace(/-/g, '');
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    '&text=' + encodeURIComponent('Strykr AI - Free AI Prompt Engineering workshop') +
    '&dates=' + day + 'T' + CFG.SESSION_START + '/' + day + 'T' + CFG.SESSION_END +
    '&ctz=' + encodeURIComponent(CFG.TZ) +
    '&details=' + encodeURIComponent(zoom ? 'Zoom: ' + zoom : 'Zoom link will be emailed by Strykr AI.') +
    '&location=' + encodeURIComponent(zoom || 'Zoom');
}

function prettyDate_(iso) {
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var dt = new Date(iso + 'T12:00:00Z');
  return DOW[dt.getUTCDay()] + ', ' + MON[dt.getUTCMonth()] + ' ' + dt.getUTCDate() + ', ' + dt.getUTCFullYear();
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ---------------------------------- Stripe ---------------------------------- */

/**
 * Stripe webhook. Deploy URL: <web app>/exec?stripe=1&k=<STRIPE_HOOK_TOKEN>.
 * Subscribe to: checkout.session.completed, checkout.session.async_payment_succeeded,
 * charge.refunded. Set STRIPE_HOOK_TOKEN (any long random string) in Script
 * Properties and paste the same value into the webhook URL.
 *
 * Optional hardening: set STRIPE_SECRET_KEY and every event is re-read from the
 * Stripe API before a seat is confirmed, so a spoofed POST cannot mark anyone paid.
 */
function stripeHook_(e) {
  var token = prop_('STRIPE_HOOK_TOKEN');
  var given = String((e.parameter && e.parameter.k) || '');
  if (!token || given !== token) {
    logError_('stripe webhook', 'rejected: bad or missing token');
    return json_({ ok: false, error: 'unauthorized' });
  }
  var raw = (e && e.postData && e.postData.contents) || '';
  var event;
  try { event = JSON.parse(raw); } catch (err) {
    logError_('stripe webhook', 'unreadable body');
    return json_({ ok: false, error: 'bad_json' });
  }
  var type = String(event.type || '');
  var obj = (event.data && event.data.object) || {};
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (err) { return json_({ ok: false, error: 'busy' }); }
  try {
    if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
      if (String(obj.payment_status || '') !== 'paid') return json_({ ok: true, ignored: 'unpaid' });
      applyPaid_(verifySession_(obj));
    } else if (type === 'charge.refunded') {
      applyRefund_(obj);
    } else {
      return json_({ ok: true, ignored: type });
    }
  } catch (err) {
    logError_('stripe ' + type, err);
    return json_({ ok: false, error: 'handler' });
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

function verifySession_(obj) {
  var key = prop_('STRIPE_SECRET_KEY');
  if (!key || !obj.id) return obj;
  var res = UrlFetchApp.fetch('https://api.stripe.com/v1/checkout/sessions/' + encodeURIComponent(obj.id), {
    method: 'get', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + key }
  });
  if (res.getResponseCode() !== 200) throw new Error('Stripe session lookup HTTP ' + res.getResponseCode());
  return JSON.parse(res.getContentText());
}

function applyPaid_(s) {
  var email = String((s.customer_details && s.customer_details.email) || s.customer_email || '').trim().toLowerCase();
  var name = String((s.customer_details && s.customer_details.name) || '').trim();
  var amount = Number(s.amount_total || 0);
  var sessionId = String(s.id || '');
  var sh = sheet_(CFG.TAB_REG);
  var rows = email ? rowsForEmail_(sh, email) : [];

  if (rows.some(function (r) { return r.stripeSession === sessionId; })) {
    return; // Stripe retried the same event: nothing to do.
  }

  var target = rows.filter(function (r) { return r.paid && !/^paid/i.test(r.payment); }).pop();
  var now = Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm:ss');

  if (!target) {
    // Paid but no matching registration: record it so the money is never lost.
    var guessed = cohortByAmount_(amount);
    var id = 'P' + Utilities.formatDate(new Date(), CFG.TZ, 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 6).toUpperCase();
    var row = new Array(REG_HEADERS.length).fill('');
    var put = function (h, v) { row[COL[h] - 1] = v; };
    put('Submitted (MT)', now);
    put('Registration ID', id);
    put('Full name', name || '(paid, no name)');
    put('Email', email);
    put('Session interest', guessed || 'Paid cohort — unmatched');
    put('Type', 'Paid cohort');
    put('Channel', 'stripe');
    put('Payment status', 'Paid - no registration on file');
    put('Seat status', 'Needs registration');
    put('Paid at', now);
    put('Amount paid', (amount / 100).toFixed(2) + ' USD');
    put('Stripe session', sessionId);
    put('HubSpot', 'skipped (payment only)');
    sh.appendRow(row);
    sendOwnerEmail_({
      fullName: name || '(paid, no name)', email: email, phone: '', role: '',
      interest: guessed || 'Paid cohort — unmatched', paid: true, kind: '', topic: '',
      dateISO: '', dateLabel: '', src: 'stripe', utmCampaign: '', message: '',
      paymentUrl: ''
    }, id, 'n/a (payment only)');
    logError_('stripe paid without registration', email + ' / ' + sessionId);
    return;
  }

  var cohort = cohort_(target.interest);
  var note = cohort && amount && amount !== cohort.price
    ? 'Paid - AMOUNT MISMATCH (' + (amount / 100).toFixed(2) + ' vs ' + (cohort.price / 100).toFixed(2) + ')'
    : 'Paid';

  sh.getRange(target.row, COL['Payment status']).setValue(note);
  sh.getRange(target.row, COL['Seat status']).setValue('Seat confirmed');
  sh.getRange(target.row, COL['Paid at']).setValue(now);
  sh.getRange(target.row, COL['Amount paid']).setValue((amount / 100).toFixed(2) + ' USD');
  sh.getRange(target.row, COL['Stripe session']).setValue(sessionId);

  sendPaidEmail_(target, cohort, amount, s);
}

function applyRefund_(charge) {
  var email = String((charge.billing_details && charge.billing_details.email) || '').trim().toLowerCase();
  if (!email) return;
  var sh = sheet_(CFG.TAB_REG);
  var target = rowsForEmail_(sh, email).filter(function (r) { return /^paid/i.test(r.payment); }).pop();
  if (!target) { logError_('stripe refund', 'no paid row for ' + email); return; }
  sh.getRange(target.row, COL['Payment status']).setValue('Refunded');
  sh.getRange(target.row, COL['Seat status']).setValue('Released (refunded)');
  try {
    MailApp.sendEmail({
      to: ownerEmail_(),
      subject: 'Refunded: ' + email,
      body: 'Stripe reports a refund for ' + email + ' (' + target.interest + ', registration ' + target.id + ').\n' +
            'The seat is released in the Sheet and the refund deadline was ' + (target.refundDeadline || 'not set') + '.',
      name: CFG.SENDER_NAME + ' payments'
    });
  } catch (err) { logError_('refund owner email', err); }
}

function cohortByAmount_(amount) {
  var keys = Object.keys(COHORTS);
  for (var i = 0; i < keys.length; i++) if (COHORTS[keys[i]].price === amount) return keys[i];
  return '';
}

function tzOffsetMin_(ms, tz) {
  var p = Utilities.formatDate(new Date(ms), tz, 'yyyy-MM-dd HH:mm:ss').split(/[- :]/);
  return (Date.UTC(+p[0], +p[1] - 1, +p[2], +p[3], +p[4], +p[5]) - ms) / 60000;
}

function zonedToUtc_(y, mo, d, h, mi, tz) {
  var guess = Date.UTC(y, mo - 1, d, h, mi);
  var off = tzOffsetMin_(guess, tz), t = guess - off * 60000;
  var off2 = tzOffsetMin_(t, tz);
  if (off2 !== off) t = guess - off2 * 60000;
  return t;
}

function refundDeadlineMs_(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return 0;
  var p = iso.split('-');
  return zonedToUtc_(+p[0], +p[1], +p[2], 11, 15, CFG.TZ) - CFG.REFUND_HOURS * 3600000;
}

function refundDeadlineLabel_(iso) {
  var ms = refundDeadlineMs_(iso);
  if (!ms) return '';
  return Utilities.formatDate(new Date(ms), CFG.TZ, 'EEE, MMM d, yyyy h:mm a') + ' MT';
}

function sendPaidEmail_(reg, cohort, amount, session) {
  var label = cohort ? cohort.label : reg.interest;
  var zoom = prop_('ZOOM_URL');
  var money = (amount / 100).toFixed(2);
  var when = reg.date ? prettyDate_(reg.date) + ', 11:15 AM - 12:30 PM Mountain Time' : 'your cohort kickoff (we will confirm the date by email)';
  var deadline = reg.refundDeadline || refundDeadlineLabel_(reg.date);

  var text = [
    'Hi ' + (reg.name || '').split(' ')[0] + ',',
    '',
    'Payment received: $' + money + ' for ' + label + '. Your seat is confirmed.',
    '',
    'What you get:',
    '- 4 live weekly sessions with the instructor',
    '- Your prompts, agents and workflows reviewed in the room',
    '- The full prompt library and session recordings',
    '- One free refresher seat in any cohort within 12 months',
    '',
    'Your cohort opens with the free workshop: ' + when + '.',
    zoom ? 'Zoom link: ' + zoom : 'We will email your Zoom link before the first session.',
    '',
    'Refunds: full refund until ' + deadline + ' (48 hours before your first session). After that the seat is committed.',
    'To request a refund, reply to this email.',
    '',
    'Questions? Just reply.',
    '',
    CFG.SENDER_NAME,
    '(A Strykr AI program operated by Summit Wealth Builders LLC)'
  ].join('\n');

  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#212121;max-width:560px;margin:0 auto;line-height:1.55">' +
    '<div style="background:#050B18;padding:18px 24px;border-radius:12px 12px 0 0;color:#fff;font-weight:900;letter-spacing:.04em">STRYKR AI</div>' +
    '<div style="border:1px solid #E3E7EB;border-top:0;border-radius:0 0 12px 12px;padding:24px">' +
    '<p style="margin:0 0 6px;color:#047857;font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:12px">Payment received</p>' +
    '<h2 style="margin:0 0 12px;font-size:24px;color:#050B18">You are in: ' + esc_(label) + '</h2>' +
    '<p style="margin:0 0 14px">$' + esc_(money) + ' paid. Your seat is confirmed and your name is on the roster.</p>' +
    '<table style="border:1px solid #E3E7EB;border-radius:10px;padding:12px 16px;width:100%;background:#F7F9FB"><tr><td style="font-size:14px">' +
    '<b>First session:</b> ' + esc_(when) + '<br>' +
    (zoom ? '<b>Zoom:</b> <a href="' + esc_(zoom) + '" style="color:#047857">' + esc_(zoom) + '</a>' : '<b>Zoom:</b> emailed before the first session') +
    '</td></tr></table>' +
    '<p style="margin:16px 0 8px;font-weight:700">What you get</p>' +
    '<ul style="margin:0 0 16px;padding-left:20px;font-size:14px">' +
    '<li>4 live weekly sessions with the instructor</li>' +
    '<li>Your prompts, agents and workflows reviewed in the room</li>' +
    '<li>The full prompt library and every session recording</li>' +
    '<li>One free refresher seat in any cohort within 12 months</li>' +
    '</ul>' +
    '<p style="margin:0 0 8px;font-size:14px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:12px">' +
    '<b>Refunds:</b> full refund until <b>' + esc_(deadline) + '</b> (48 hours before your cohort’s first session). ' +
    'After that the seat is committed. Reply to this email to request one.</p>' +
    '<p style="font-size:14px;color:#3C4653">Questions? Just reply to this email.</p>' +
    '<p style="margin:18px 0 0;font-size:14px">' + esc_(CFG.SENDER_NAME) + '</p>' +
    '<p style="margin:6px 0 0;font-size:11.5px;color:#5B6673">A Strykr AI program operated by Summit Wealth Builders LLC. ' +
    'Stripe session ' + esc_(String(session && session.id || '')) + '.</p>' +
    '</div></div>';

  MailApp.sendEmail({
    to: String((session.customer_details && session.customer_details.email) || '').toLowerCase(),
    subject: 'You are in: ' + label + ' (payment received)',
    body: text, htmlBody: html,
    name: CFG.SENDER_NAME,
    replyTo: prop_('REPLY_TO') || ownerEmail_()
  });

  try {
    MailApp.sendEmail({
      to: ownerEmail_(),
      subject: 'PAID: ' + label + ' — $' + money,
      body: 'Stripe confirmed a payment.\n\nName: ' + String((session.customer_details && session.customer_details.name) || '') +
        '\nEmail: ' + String((session.customer_details && session.customer_details.email) || '') +
        '\nCohort: ' + label + '\nAmount: $' + money +
        '\nRegistration: ' + reg.id + '\nRefund deadline: ' + deadline +
        '\nStripe session: ' + String(session.id || ''),
      name: CFG.SENDER_NAME + ' payments'
    });
  } catch (err) { logError_('paid owner email', err); }
}



function twilioReady_() {
  return !!(prop_('TWILIO_SID') && prop_('TWILIO_TOKEN') && prop_('TWILIO_FROM'));
}

function normalizePhone_(raw) {
  var digits = String(raw).replace(/[^\d+]/g, '');
  if (digits.charAt(0) === '+') return digits;
  if (digits.length === 10) return '+1' + digits;
  if (digits.length === 11 && digits.charAt(0) === '1') return '+' + digits;
  return '+' + digits;
}

function sendSms_(to, body) {
  var sid = prop_('TWILIO_SID');
  var res = UrlFetchApp.fetch('https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(sid) + '/Messages.json', {
    method: 'post',
    muteHttpExceptions: true,
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(sid + ':' + prop_('TWILIO_TOKEN')) },
    payload: { To: normalizePhone_(to), From: prop_('TWILIO_FROM'), Body: body }
  });
  var code = res.getResponseCode();
  if (code < 200 || code >= 300) throw new Error('Twilio HTTP ' + code + ': ' + res.getContentText().slice(0, 160));
}

/* ----------------------------------- sheet ----------------------------------- */

function spreadsheet_() {
  var id = prop_('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var ss = setup();
  return ss;
}

function sheet_(name) {
  var ss = spreadsheet_();
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  return sh;
}

/**
 * Run once from the Apps Script editor (Run > setup) to create the campaign
 * Sheet and its tabs. Safe to re-run: it reuses the Sheet saved in SHEET_ID.
 */
function setup() {
  var id = prop_('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create(CFG.SPREADSHEET_NAME);
  if (!id) props_().setProperty('SHEET_ID', ss.getId());

  var reg = ss.getSheetByName(CFG.TAB_REG) || ss.getSheets()[0];
  if (reg.getName() !== CFG.TAB_REG) reg.setName(CFG.TAB_REG);
  ensureHeaders_(reg, REG_HEADERS);
  // Plain-text columns: stops Sheets from treating "=..." or "+1..." entries as formulas/numbers.
  reg.getRange(2, 1, Math.max(reg.getMaxRows() - 1, 1), REG_HEADERS.length).setNumberFormat('@');
  reg.setFrozenRows(1);

  var ev = ss.getSheetByName(CFG.TAB_EVENTS) || ss.insertSheet(CFG.TAB_EVENTS);
  ensureHeaders_(ev, ['Time (MT)', 'Session', 'Event', 'Intent', 'Language', 'Page URL']);
  ev.setFrozenRows(1);

  var er = ss.getSheetByName(CFG.TAB_ERRORS) || ss.insertSheet(CFG.TAB_ERRORS);
  ensureHeaders_(er, ['Time (MT)', 'Where', 'Error']);
  er.setFrozenRows(1);

  Logger.log('Sheet ready: ' + ss.getUrl());
  return ss;
}

function ensureHeaders_(sh, headers) {
  var cur = sh.getRange(1, 1, 1, headers.length).getValues()[0];
  var same = headers.every(function (h, i) { return cur[i] === h; });
  if (same) return;
  // Never destroy data: if row 1 already holds a registration, push it down first.
  var hasData = cur.some(function (v) { return String(v === null || v === undefined ? '' : v).trim() !== ''; });
  if (hasData) sh.insertRowBefore(1);
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#E8F2F7');
}

function appendEvent_(p) {
  var sh = sheet_(CFG.TAB_EVENTS);
  if (sh.getLastRow() > CFG.MAX_EVENT_ROWS) return;
  sh.appendRow([
    Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm:ss'),
    String(p.sessionId || '').slice(0, 40),
    String(p.event || '').slice(0, 60),
    String(p.intent || '').slice(0, 60),
    String(p.lang || '').slice(0, 5),
    String(p.pageUrl || '').slice(0, 300)
  ]);
}

function logError_(where, err) {
  try {
    sheet_(CFG.TAB_ERRORS).appendRow([
      Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm:ss'),
      String(where).slice(0, 80),
      String(err && err.message || err).slice(0, 300)
    ]);
  } catch (ignore) { /* never throw from the error logger */ }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------ manual helpers (run from editor) ------------------------ */

/** Sends one test registration through the full pipeline to YOUR email only. */
function selfTest() {
  var me = ownerEmail_();
  var res = handle_({
    type: 'lead', fullName: 'Strykr SelfTest', email: me, phone: '',
    role: 'Other', interest: 'Free workshop (60 min)',
    preferredDate: 'Any date', src: 'selftest', channel: 'selftest',
    pageUrl: 'apps-script-editor'
  });
  Logger.log(JSON.stringify(res));
}

/** Run once: prints the exact Stripe webhook URL and stores STRIPE_HOOK_TOKEN. */
function showWebhookUrl() {
  var token = prop_('STRIPE_HOOK_TOKEN');
  if (!token) {
    token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props_().setProperty('STRIPE_HOOK_TOKEN', token);
  }
  var url = ScriptApp.getService().getUrl();
  Logger.log('Paste this into Stripe > Developers > Webhooks (add endpoint):\n' +
    url + '?stripe=1&k=' + token);
  Logger.log('Events: checkout.session.completed, checkout.session.async_payment_succeeded, charge.refunded');
}

/** Dry run of the paid path: registers a cohort seat for YOUR email, then marks it paid. */
function selfTestPaid() {
  var me = ownerEmail_();
  var interest = 'Paid cohort — Vibe Coding That Ships';
  var res = handle_({
    type: 'lead', fullName: 'Paid SelfTest', email: me, interest: interest,
    preferredDate: 'Any date', src: 'selftest', channel: 'selftest',
    pageUrl: 'apps-script-editor'
  });
  Logger.log(JSON.stringify(res));
  applyPaid_({
    id: 'cs_test_' + Date.now(), amount_total: 79900,
    customer_details: { email: me, name: 'Paid SelfTest' }
  });
  Logger.log('Paid path exercised for ' + me);
}

/**
 * Run once to clear test junk from the Registrations tab.
 * Deletes: @example.com addresses, names starting with TEST / ZZTEST / SelfTest,
 * and completely blank rows. Never touches a real registration.
 * Logs every row it removes.
 */
function cleanTestRows() {
  var sh = sheet_(CFG.TAB_REG);
  var row = sh.getLastRow();
  if (row < 2) { Logger.log('Sheet is empty. Nothing to clean.'); return; }
  var values = sh.getRange(2, 1, row - 1, COL['Email']).getValues();
  var nameCol = COL['Full name'] - 1;
  var emailCol = COL['Email'] - 1;
  var removed = [];
  for (var i = values.length - 1; i >= 0; i--) {
    var cells = values[i];
    var name = String(cells[nameCol] || '').trim();
    var email = String(cells[emailCol] || '').trim().toLowerCase();
    var blank = cells.every(function (c) { return String(c || '').trim() === ''; });
    var junk = /@example\.com$/.test(email) || /^(TEST|ZZTEST|SelfTest|Strykr SelfTest|Paid SelfTest)/i.test(name);
    if (blank || junk) {
      removed.push((name || '(blank)') + ' / ' + (email || '(no email)'));
      sh.deleteRow(i + 2);
    }
  }
  Logger.log(removed.length
    ? 'Removed ' + removed.length + ' test row(s):\n' + removed.join('\n')
    : 'No test rows found. Nothing removed.');
}
