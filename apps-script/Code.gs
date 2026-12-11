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

var VERSION = '2026-12-11c-hubspot';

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
  HUBSPOT_FORM: '9bf18716-f601-4c70-8860-0de01e186809'
};

var REG_HEADERS = [
  'Submitted (MT)', 'Registration ID', 'Full name', 'Email', 'Phone', 'Role',
  'Session interest', 'Type', 'Preferred date', 'Source', 'UTM source',
  'UTM medium', 'UTM campaign', 'Channel', 'Phone given (SMS notice shown)',
  'Marketing email opt-in', 'Payment status', 'Confirmation email',
  'Owner email', 'Owner SMS', 'Registrant SMS', 'Visitor time zone',
  'Page URL', 'Company', 'Topic', 'Message', 'Notes', 'HubSpot'
];
var COL = {};
REG_HEADERS.forEach(function (h, i) { COL[h] = i + 1; });

/* ----------------------------- web entry points ----------------------------- */

function doGet() {
  return json_({ ok: true, service: 'strykr-leads', version: VERSION, ts: new Date().toISOString() });
}

function doPost(e) {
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
  if (p.type !== 'lead') return { ok: false, error: 'unknown_type' };

  var d = clean_(p);
  var problem = validate_(d);
  if (problem) return { ok: false, error: problem };

  var sh = sheet_(CFG.TAB_REG);

  var dup = findDuplicate_(sh, d);
  if (dup) return { ok: true, duplicate: true, id: dup, zoomUrl: d.kind ? '' : prop_('ZOOM_URL') };

  var id = 'R' + Utilities.formatDate(new Date(), CFG.TZ, 'yyMMdd') + '-' +
           Utilities.getUuid().slice(0, 6).toUpperCase();
  var row = buildRow_(d, id);
  sh.appendRow(row);
  var rowNo = sh.getLastRow();

  var status = notify_(d, id);
  sh.getRange(rowNo, COL['Confirmation email']).setValue(status.registrantEmail);
  sh.getRange(rowNo, COL['Owner email']).setValue(status.ownerEmail);
  sh.getRange(rowNo, COL['Owner SMS']).setValue(status.ownerSms);
  sh.getRange(rowNo, COL['Registrant SMS']).setValue(status.registrantSms);
  sh.getRange(rowNo, COL['HubSpot']).setValue(status.hubspot);

  // zoomUrl lets the success screen build a calendar link with the Zoom link as its Location.
  return { ok: true, id: id, duplicate: false, emailStatus: status.registrantEmail, zoomUrl: d.kind ? '' : prop_('ZOOM_URL') };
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
    paymentUrl: /^https:\/\/buy\.stripe\.com\//.test(String(p.paymentUrl || '')) ? String(p.paymentUrl).slice(0, 300) : ''
  };
}

function validate_(d) {
  if (!d.fullName || d.fullName.length < 2) return 'name_required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return 'email_invalid';
  if (d.phone && !/^[+()\d\s.\-]{7,30}$/.test(d.phone)) return 'phone_invalid';
  if (d.dateISO) {
    var today = Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd');
    if (d.dateISO < today) return 'date_in_past';
    var dow = new Date(d.dateISO + 'T12:00:00Z').getUTCDay();
    if ([3, 4, 5].indexOf(dow) === -1) return 'date_not_a_session_day';
  }
  return '';
}

function findDuplicate_(sh, d) {
  var last = sh.getLastRow();
  if (last < 2) return '';
  var vals = sh.getRange(2, 1, last - 1, REG_HEADERS.length).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    var r = vals[i];
    if (String(r[COL['Email'] - 1]).toLowerCase() === d.email &&
        String(r[COL['Session interest'] - 1]) === d.interest &&
        String(r[COL['Preferred date'] - 1]) === (d.dateISO || d.dateLabel)) {
      return String(r[COL['Registration ID'] - 1]);
    }
  }
  return '';
}

function buildRow_(d, id) {
  var r = new Array(REG_HEADERS.length).fill('');
  function put(h, v) { r[COL[h] - 1] = v; }
  put('Submitted (MT)', Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm:ss'));
  put('Registration ID', id);
  put('Full name', d.fullName);
  put('Email', d.email);
  put('Phone', d.phone);
  put('Role', d.role);
  put('Session interest', d.interest);
  put('Type', d.kind ? 'Connect: ' + d.kind : (d.paid ? 'Paid cohort' : 'Free workshop'));
  put('Preferred date', d.dateISO || d.dateLabel);
  put('Source', d.src);
  put('UTM source', d.utmSource);
  put('UTM medium', d.utmMedium);
  put('UTM campaign', d.utmCampaign);
  put('Channel', d.channel);
  put('Phone given (SMS notice shown)', d.phone ? (d.smsNoticeShown ? 'yes' : 'no') : '');
  put('Marketing email opt-in', d.marketingOptIn ? 'yes' : 'no');
  put('Payment status', d.paid ? 'Pending - send/confirm payment' : 'n/a (free)');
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
  if (d.paid) lines.push('', 'PAID COHORT - payment is pending. ' +
    (d.paymentUrl ? 'Checkout link was shown to them.' : 'No checkout link is configured yet: send them a payment link.'));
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
        (d.paymentUrl ? ' Complete your payment here: ' + d.paymentUrl : ' We will email you a secure payment link shortly.')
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
        (d.paymentUrl
          ? ' <a href="' + esc_(d.paymentUrl) + '" style="color:#1E6C93;font-weight:700">Complete your payment</a>.'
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

/* ---------------------------------- Twilio ---------------------------------- */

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
  if (!same) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#E8F2F7');
  }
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
