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
        return { ok: false, reason: "server", error: String(data.error || "rejected") };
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
      return "This is taking longer than expected, so we could not confirm your registration. It may have gone through: check your email in a few minutes. If nothing arrives, press the button again (duplicates are ignored) or email " + mail + ".";
    }
    if (result && result.reason === "server") {
      var map = {
        email_invalid: "That email address does not look right. Please check it and try again.",
        name_required: "Please enter your full name.",
        phone_invalid: "That phone number does not look right. Fix it or leave it blank.",
        date_in_past: "That date has already passed. Please choose an upcoming date.",
        date_not_a_session_day: "Sessions run Wednesday to Friday. Please choose one of those dates.",
        busy: "We are handling a lot of requests. Please try again in a moment."
      };
      if (map[result.error]) return map[result.error];
    }
    return "We could not save your registration just now, so you are not registered yet. Please try again, or email " + mail + ".";
  }

  window.StrykrLead = { send: send, message: message };
})();
