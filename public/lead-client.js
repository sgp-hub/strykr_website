/* STRYKR AI — shared lead submitter.
   Sends a registration to the Apps Script endpoint and WAITS for its answer,
   so the UI only says "registered" when the server confirmed it.
   Resolves with {ok:true,...} or {ok:false, reason:"timeout|network|server|invalid", error?:string}. */
(function () {
  "use strict";

  function send(endpoint, payload, opts) {
    opts = opts || {};
    var timeoutMs = opts.timeoutMs || 25000;
    if (!endpoint) return Promise.resolve({ ok: false, reason: "network", error: "no_endpoint" });

    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs) : null;

    return fetch(endpoint, {
      method: "POST",
      // text/plain keeps this a "simple" request (no CORS preflight), which Apps Script requires.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = JSON.parse(text); } catch (e) { /* not JSON */ }
        if (!res.ok) return { ok: false, reason: "server", error: "http_" + res.status };
        if (!data || typeof data !== "object") return { ok: false, reason: "invalid", error: "unreadable_response" };
        if (data.ok === true) return data;
        // Keep every server field (error code, cohort, dates) so the page can explain it.
        var out = { ok: false, reason: "server", error: String(data.error || "rejected") };
        for (var k in data) if (Object.prototype.hasOwnProperty.call(data, k) && !(k in out)) out[k] = data[k];
        return out;
      });
    }).catch(function (err) {
      var aborted = err && (err.name === "AbortError");
      return { ok: false, reason: aborted ? "timeout" : "network", error: String(err && err.message || err) };
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      return r;
    });
  }

  // Human wording for each failure, used by every form on the site.
  function message(result, contactEmail) {
    var mail = contactEmail || "sgp@summitwealth.vip";
    if (result && result.reason === "timeout") {
      return "This is taking longer than expected, so we could not confirm your registration. It may have gone through: check your email in a few minutes. If nothing arrives, press the button again (a repeat inside 10 minutes is treated as the same registration) or email " + mail + ".";
    }
    if (result && result.reason === "invalid") {
      return "We could not read the server's answer, so nothing is confirmed yet. Please try again, or email " + mail + ".";
    }
    if (result && result.reason === "network") {
      return "We could not reach the server, so you are not registered yet. Check your connection and try again, or email " + mail + ".";
    }
    var map = {
      name_required: "Please enter your full name.",
      email_invalid: "That email address does not look right. Please check it and try again.",
      phone_invalid: "That phone number does not look right. Use at least 7 digits, or leave it blank.",
      date_in_past: "That date has already passed. Please choose an upcoming date.",
      date_not_a_session_day: "Sessions run Wednesday to Friday. Please choose one of those dates.",
      interest_invalid: "That session is no longer offered. Refresh the page and pick again.",
      already_registered: "This email is already registered for that session. Nothing new was sent — check your inbox, or email " + mail + " to change the date.",
      free_already_used: "Only 1 session per person. This email already used its free workshop. Email " + mail + " if you think this is wrong.",
      busy: "We are handling a lot of requests right now. Nothing was saved — please try again in a moment.",
      bad_json: "The form sent something the server could not read. Nothing was saved. Refresh the page and try again.",
      bad_payload: "The form sent something the server could not read. Nothing was saved. Refresh the page and try again.",
      unknown_type: "The form is out of date with the server. Refresh the page and try again.",
      server: "Our server had a problem, so nothing was saved. Please try again in a minute, or email " + mail + "."
    };
    if (result && map[result.error]) return map[result.error];
    return "We could not save your registration just now, so you are not registered yet. Please try again, or email " + mail + ".";
  }

  window.StrykrLead = { send: send, message: message };
})();
