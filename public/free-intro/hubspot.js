(function () {
  "use strict";

  function field(name, value) {
    return { name: name, value: value == null ? "" : String(value) };
  }

  window.STRYKR_HUBSPOT = function (payload, cfg) {
    cfg = cfg || {};
    var portal = String(cfg.portalId || "");
    var form = String(cfg.formGuid || "");
    if (!portal || !form) {
      return Promise.reject(new Error("HubSpot form is not configured."));
    }

    var fields = [
      field("firstname", payload.firstName),
      field("email", payload.email),
      field("phone", payload.phone),
      field("strykr_role", payload.role),
      field("strykr_interest", payload.interest),
      field("strykr_preferred_date", payload.preferredDate),
      field("strykr_src", payload.src),
      field("strykr_utm_source", payload.utm_source),
      field("strykr_utm_medium", payload.utm_medium),
      field("strykr_utm_campaign", payload.utm_campaign),
      field("strykr_channel", payload.channel || "web"),
      field("strykr_sms_opt_in", payload.smsOptIn ? "true" : "false"),
      field("strykr_adult_confirmed", payload.adultConfirmed ? "true" : "false")
    ].filter(function (f) { return f.value !== ""; });

    var body = {
      submittedAt: Date.now(),
      fields: fields,
      context: {
        pageUri: payload.pageUrl || location.href,
        pageName: "AI Prompt Engineering Campaign"
      },
      legalConsentOptions: {
        consent: {
          consentToProcess: true,
          text: "I agree to allow STRYKR AI to store and process my personal data."
        }
      }
    };

    return fetch(
      "https://api.hsforms.com/submissions/v3/integration/submit/" +
        encodeURIComponent(portal) + "/" + encodeURIComponent(form),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      }
    ).then(function (res) {
      return res.text().then(function (text) {
        if (!res.ok) {
          throw new Error("HubSpot " + res.status + (text ? ": " + text.slice(0, 200) : ""));
        }
        return text ? JSON.parse(text) : {};
      });
    });
  };
})();
