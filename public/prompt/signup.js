/*
 * Free workshop sign-up on the prompt page.
 * Uses the same registration service as /free-intro/. Prompt answers are never included.
 */
const ENDPOINT = 'https://script.google.com/macros/s/AKfycbyfuJqU94DR3URNpaSOFcHygBu4-iGjdhMGfv6KtrzRWHsis3PEnWXG1DRrJpP2Lamd/exec';
const MAIL = 'sgp@summitwealth.vip';
const $ = (id) => document.getElementById(id);
const dialog = $('signup'), form = $('signupForm'), date = $('su-date'), submit = $('su-submit'), error = $('su-error');
let busy = false, requestId = '';

/** Open sessions only, soonest first. The server checks the date again on submit. */
async function loadSessions() {
  try {
    const res = await fetch(`${ENDPOINT}?sessions=1`, { cache: 'no-store' });
    const data = await res.json();
    const open = (data.sessions || []).filter((s) => s.status === 'open').slice(0, 9);
    if (!open.length) throw new Error('none open');
    date.replaceChildren(...open.map((s) => new Option(s.label, s.date)));
    $('nextSession').textContent = `Next open session: ${open[0].label}, 11:15 AM Mountain Time.`;
    submit.disabled = false;
  } catch {
    date.replaceChildren(new Option('Dates could not load', ''));
    submit.disabled = true;
    showError('We could not load the dates. ', true);
  }
}

function showError(text, link) {
  error.replaceChildren(text);
  if (link) {
    const a = document.createElement('a');
    a.href = '/free-intro/?src=prompt-generator#register';
    a.textContent = 'Sign up on the workshop page instead.';
    error.append(a);
  }
}

const sessions = loadSessions();

document.querySelectorAll('[data-signup]').forEach((a) => a.addEventListener('click', (e) => {
  if (typeof dialog.showModal !== 'function' || e.ctrlKey || e.metaKey || e.shiftKey) return; // the link still works
  e.preventDefault();
  dialog.showModal();
}));
$('su-close').addEventListener('click', () => dialog.close());
$('su-done').addEventListener('click', () => dialog.close());

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  await sessions;
  const f = new FormData(form), get = (k) => String(f.get(k) || '').trim();
  if (get('company')) return showError('We could not check this form. Reload the page and try again.'); // hidden trap field for bots
  const q = new URLSearchParams(location.search), utm = (k) => (q.get(k) || '').slice(0, 120);
  busy = true; submit.disabled = true; submit.textContent = 'Saving your seat…'; error.textContent = '';
  requestId = requestId || `pg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const name = get('fullName').replace(/\s+/g, ' '), email = get('email').toLowerCase();
  const result = await window.StrykrLead.send(ENDPOINT, {
    type: 'lead', requestId, fullName: name, email, phone: '', role: get('role'),
    interest: 'Free workshop (60 min)', preferredDateISO: date.value, preferredDate: date.selectedOptions[0].text,
    src: 'prompt-generator', utm_source: utm('utm_source'), utm_medium: utm('utm_medium'), utm_campaign: utm('utm_campaign'),
    marketingOptIn: f.get('tips') === 'on', smsNoticeShown: false, channel: 'web',
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '', pageUrl: location.origin + location.pathname,
    submittedAt: new Date().toISOString(),
  }, { timeoutMs: 25000 });
  busy = false; submit.disabled = false; submit.textContent = 'Save my free seat';

  if (result.ok) {
    const failed = /^FAILED/.test(result.emailStatus || '');
    $('su-doneText').textContent = failed
      ? `Your seat for ${date.selectedOptions[0].text} is saved, but the confirmation email did not send. Email ${MAIL} for the Zoom link.`
      : `Your seat for ${date.selectedOptions[0].text}, 11:15 AM Mountain Time is saved. The Zoom link is on its way to ${email}. Check spam if you don't see it.`;
    form.hidden = true; $('su-success').hidden = false; $('su-doneTitle').focus();
    return;
  }
  // Keep the same id after a timeout, so trying again cannot create a second registration.
  if (result.reason !== 'timeout') requestId = '';
  if (result.error === 'registration_closed' || result.error === 'zoom_unavailable') {
    date.selectedOptions[0].remove();
    return showError('That date is no longer open. Please pick another one.');
  }
  showError(window.StrykrLead.message(result, MAIL));
});
