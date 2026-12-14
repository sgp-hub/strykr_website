/* STRYKR AI — self-hosted assistant.
   Retrieval-based NLU (keyword/phrase scoring) + session memory, EN/ES,
   lead capture, analytics, booking, and accessible chat UI.
   No third-party runtime; no secrets in the browser. */
(function () {
  "use strict";

  var CFG = window.STRYKR_CONFIG || {};
  var KB = window.STRYKR_KB;
  if (!KB) return;

  var endpoint = (CFG.bot && CFG.bot.endpoint) || CFG.leadEndpoint || "";
  var hubspot = CFG.hubspot || null;
  // Read lazily: the page script that sets STRYKR_DEMO runs AFTER this file loads.
  function isDemo() { return window.STRYKR_DEMO === true; }
  var storageKey = "strykr.chat.v1";
  var langKey = "strykr.lang";
  var sessionId = "s_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

  var el = {
    launch: document.getElementById("chat-launch"),
    panel: document.getElementById("chat-panel"),
    close: document.getElementById("chat-close"),
    lang: document.getElementById("chat-lang"),
    log: document.getElementById("chat-log"),
    quick: document.getElementById("chat-quick"),
    form: document.getElementById("chat-form"),
    input: document.getElementById("chat-input"),
    send: document.getElementById("chat-send"),
    status: document.getElementById("chat-status"),
    inputLabel: document.getElementById("chat-input-label"),
    privacy: document.getElementById("chat-privacy")
  };
  if (!el.launch || !el.panel) return;

  var lang = (localStorage.getItem(langKey) === "es") ? "es" : "en";
  var langLocked = false;
  var isOpen = false;
  var greeted = false;
  var fallbackCount = 0;
  var lastIntent = "none";
  var mode = "chat"; // chat | lead
  var leadStep = "name";
  var lead = {};
  var handoff = false;
  var rate = [];
  var history = [];

  var UI = {
    en: {
      placeholder: "Ask about dates, pricing, or registration",
      langBtn: "ES",
      langAria: "Switch language to Spanish",
      rc: "Reply YES to agree to the Privacy Notice.",
      rcNo: "Please reply YES to continue, or type CANCEL to stop.",
      cancel: "Cancelled. You can register on the page anytime.",
      slow: "One moment — you are sending messages quickly. Please wait a few seconds.",
      demo: "Demo mode: no endpoint is connected, so this lead was not sent. The live form will email the cheat sheet and Zoom link.",
      sendFail: "I could not save that just now, so you are not registered yet. Please try again, or email sgp@summitwealth.vip.",
      send: "Send", sendAria: "Send message", closeBtn: "Close", closeAria: "Close chat",
      status: "Online 24/7 · English / Español", inputLabel: "Your message",
      launch: "Chat with us", launchClose: "Close chat",
      privacyHtml: 'By chatting you agree to the <a href="privacy.html" target="_blank" rel="noopener">Privacy Notice</a>. Do not share passwords or payment details.',
      midFlow: "You are in the middle of registering. Answer the question above, or type CANCEL to stop.",
      namePlaceholder: "Your full name",
      leadPrompt: "You can also use the form on this page:",
      humanPrompt: "Email sgp@summitwealth.vip or call/text +1 (404) 909-0073.",
      consent: "By continuing you agree to our Privacy Notice (the link is at the bottom of the chat). We do not sell your data.",
      langSet: "Language: English.",
      form: "Use the form on the page",
      human: "Contact a human",
      yes: ["yes", "y", "si", "sí", "yeah", "yep", "ok", "okay", "claro", "dale"],
      no: ["no", "nope", "cancel", "cancelar", "stop", "never"],
      skip: ["skip", "omitir", "saltar", "none", "no phone"]
    },
    es: {
      placeholder: "Pregunta por fechas, precios o inscripción",
      langBtn: "EN",
      langAria: "Cambiar idioma a inglés",
      rc: "Responde SÍ para aceptar el Aviso de Privacidad.",
      rcNo: "Responde SÍ para continuar, o escribe CANCELAR para detenerte.",
      cancel: "Cancelado. Puedes registrarte en la página cuando quieras.",
      slow: "Un momento — estás enviando mensajes muy rápido. Espera unos segundos.",
      demo: "Modo demostración: no hay un endpoint conectado, así que este lead no se envió. El formulario en vivo enviará la hoja de referencia y el enlace de Zoom.",
      sendFail: "No pude guardar eso en este momento, así que todavía no estás registrado. Inténtalo de nuevo o escribe a sgp@summitwealth.vip.",
      send: "Enviar", sendAria: "Enviar mensaje", closeBtn: "Cerrar", closeAria: "Cerrar chat",
      status: "En línea 24/7 · English / Español", inputLabel: "Tu mensaje",
      launch: "Chatea con nosotros", launchClose: "Cerrar chat",
      privacyHtml: 'Al chatear aceptas el <a href="privacy.html" target="_blank" rel="noopener">Aviso de Privacidad</a>. No compartas contraseñas ni datos de pago.',
      midFlow: "Estás a mitad de tu registro. Responde la pregunta de arriba, o escribe CANCELAR para detenerte.",
      namePlaceholder: "Tu nombre completo",
      leadPrompt: "También puedes usar el formulario de esta página:",
      humanPrompt: "Escribe a sgp@summitwealth.vip o llama/envía un mensaje al +1 (404) 909-0073.",
      consent: "Al continuar aceptas el Aviso de Privacidad en /privacy.html. No vendemos tus datos.",
      langSet: "Idioma: Español.",
      form: "Usar el formulario de la página",
      human: "Hablar con una persona",
      yes: ["si", "sí", "yes", "y", "claro", "dale", "ok", "okay"],
      no: ["no", "cancelar", "cancel", "stop", "detener"],
      skip: ["omitir", "skip", "saltar", "ninguno", "sin telefono", "sin teléfono"]
    }
  };
  var t = function () { return UI[lang]; };

  function normalize(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s@.\-+]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function isYes(s) { var n = normalize(s); return t().yes.indexOf(n) !== -1; }
  function isNo(s) { var n = normalize(s); return t().no.indexOf(n) !== -1; }
  function isSkip(s) { var n = normalize(s); return t().skip.indexOf(n) !== -1; }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim()); }
  function validPhone(v) {
    var s = String(v || "").trim();
    return /^[+()\d\s.\-]{7,30}$/.test(s) && s.replace(/\D/g, "").length >= 7;
  }

  /* Whole-word matching only: "hi" must never match inside "which", and "hola"
     must never match inside "scholarship". */
  function hasTerm(n, term) {
    if (!term) return false;
    var i = n.indexOf(term);
    while (i !== -1) {
      var before = i === 0 ? " " : n.charAt(i - 1);
      var after = i + term.length >= n.length ? " " : n.charAt(i + term.length);
      if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return true;
      i = n.indexOf(term, i + 1);
    }
    return false;
  }

  var ES_MARKERS = ["hola", "buenas", "cuando", "cuándo", "precio", "cuesta", "gratis", "sesion", "sesión", "necesito", "puedo", "donde", "dónde", "gracias", "correo", "telefono", "teléfono", "reservar", "inscribir", "hablar", "persona", "nino", "niño", "hijo", "hija", "reembolso", "grabacion", "grabación", "espanol", "español", "cuanto", "cuánto", "idioma", "clase", "curso"];
  var EN_MARKERS = ["hello", "when", "price", "cost", "free", "need", "register", "refund", "recording", "privacy", "contact", "human", "spanish", "session", "date", "time", "class", "course", "book", "link"];
  function detectLang(text) {
    var n = normalize(text), es = 0, en = 0, i;
    for (i = 0; i < ES_MARKERS.length; i++) if (hasTerm(n, normalize(ES_MARKERS[i]))) es++;
    for (i = 0; i < EN_MARKERS.length; i++) if (hasTerm(n, normalize(EN_MARKERS[i]))) en++;
    if (es === 0 && en === 0) return null;
    if (es > en) return "es";
    if (en > es) return "en";
    return null;
  }

  function scoreIntent(text, intent) {
    var n = normalize(text);
    var score = 0;
    ["en", "es"].forEach(function (L) {
      var keys = (intent.keys && intent.keys[L]) || [];
      var weight = (L === lang) ? 1 : 0.55;
      keys.forEach(function (k) {
        var nk = normalize(k);
        if (nk && hasTerm(n, nk)) {
          score += weight * (nk.indexOf(" ") !== -1 ? 2.2 : 1);
        }
      });
    });
    return score;
  }
  function bestIntent(text) {
    var best = null, bestScore = 0;
    KB.intents.forEach(function (intent) {
      var s = scoreIntent(text, intent);
      if (s > bestScore) { bestScore = s; best = intent; }
    });
    return bestScore >= 1 ? best : null;
  }

  function addMsg(text, who, extra) {
    var div = document.createElement("div");
    div.className = "msg " + who;
    div.textContent = text;
    if (extra && extra.source) {
      var src = document.createElement("span");
      src.className = "src";
      src.textContent = extra.source;
      div.appendChild(src);
    }
    el.log.appendChild(div);
    el.log.scrollTop = el.log.scrollHeight;
    if (who !== "sys") history.push({ who: who, text: text, at: Date.now() });
    save();
    return div;
  }
  function addLinkMsg(text, label, href) {
    var div = document.createElement("div");
    div.className = "msg bot";
    div.appendChild(document.createTextNode(text + " "));
    var a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = label;
    a.style.fontWeight = "700";
    div.appendChild(a);
    el.log.appendChild(div);
    el.log.scrollTop = el.log.scrollHeight;
    history.push({ who: "bot", text: text + " " + label, at: Date.now() });
    save();
  }
  function addSys(text) { addMsg(text, "sys"); }

  function showQuick(list) {
    el.quick.innerHTML = "";
    (list || []).forEach(function (label) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", function () { onQuick(label); });
      el.quick.appendChild(b);
    });
  }

  function onQuick(label) {
    if (mode === "lead") { addSys(t().midFlow); return; }
    var n = normalize(label);
    if (n.indexOf("take my details") !== -1 || n.indexOf("tomar mis datos") !== -1) {
      addMsg(label, "user"); startLead(false); return;
    }
    if (n.indexOf("use the form") !== -1 || n.indexOf("usar el formulario") !== -1) {
      addMsg(label, "user"); addSys(t().leadPrompt); scrollToForm(); return;
    }
    if (n.indexOf("leave my email") !== -1 || n.indexOf("dejar mi correo") !== -1) {
      addMsg(label, "user"); startLead(true); return;
    }
    if (n.indexOf("switch to spanish") !== -1 || n.indexOf("cambiar a espanol") !== -1) {
      addMsg(label, "user"); setLang("es", true); return;
    }
    if (n.indexOf("cambiar a ingles") !== -1 || n.indexOf("switch to english") !== -1) {
      addMsg(label, "user"); setLang("en", true); return;
    }
    if (n.indexOf("contact a human") !== -1 || n.indexOf("hablar con una persona") !== -1) {
      addMsg(label, "user"); showHuman(); return;
    }
    if (n.indexOf("reserve my spot") !== -1 || n.indexOf("reservar mi lugar") !== -1) {
      addMsg(label, "user"); startLead(false); return;
    }
    handleUser(label);
  }

  function applyChrome() {
    el.lang.textContent = t().langBtn;
    el.lang.setAttribute("aria-label", t().langAria);
    el.send.textContent = t().send;
    el.send.setAttribute("aria-label", t().sendAria);
    el.close.textContent = t().closeBtn;
    el.close.setAttribute("aria-label", t().closeAria);
    if (el.status) el.status.textContent = t().status;
    if (el.inputLabel) el.inputLabel.textContent = t().inputLabel;
    if (el.privacy) el.privacy.innerHTML = t().privacyHtml;
    if (isOpen) el.launch.textContent = t().launchClose;
    else el.launch.innerHTML = '<span class="dot" aria-hidden="true"></span> ' + t().launch;
    el.input.placeholder = leadPlaceholder();
  }

  function leadPlaceholder() {
    if (mode !== "lead") return t().placeholder;
    if (leadStep === "name") return t().namePlaceholder;
    if (leadStep === "email") return "you@example.com";
    if (leadStep === "phone") return lang === "es" ? "Número o OMITIR" : "Number or SKIP";
    return t().placeholder;
  }

  function setLang(next, manual) {
    if (next !== "en" && next !== "es") return;
    lang = next;
    if (manual) {
      langLocked = true;
      // Only a deliberate choice is remembered; a guess must never stick.
      localStorage.setItem(langKey, lang);
    }
    applyChrome();
    if (manual) addSys(t().langSet);
    if (mode !== "lead") showQuick(KB.quickStart[lang]);
    el.input.focus();
  }

  function analytics(event, data) {
    var payload = {
      type: "bot_event",
      event: event,
      sessionId: sessionId,
      lang: lang,
      pageUrl: location.href,
      ts: new Date().toISOString()
    };
    if (data) for (var k in data) if (Object.prototype.hasOwnProperty.call(data, k)) payload[k] = data[k];
    if (endpoint && !isDemo()) {
      fetch(endpoint, {
        method: "POST", mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      }).catch(function () {});
    } else {
      try {
        var log = JSON.parse(localStorage.getItem("strykr.bot.events") || "[]");
        log.push(payload);
        localStorage.setItem("strykr.bot.events", JSON.stringify(log.slice(-200)));
      } catch (e) {}
    }
  }

  function scrollToForm() {
    closeChat();
    var form = document.getElementById("register");
    if (form) form.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(function () {
      var first = document.getElementById("fullName");
      if (first) first.focus({ preventScroll: true });
    }, 450);
  }

  function showHuman() {
    lastIntent = "human";
    addMsg(KB.intents.filter(function (i) { return i.id === "human"; })[0].answer[lang], "bot");
    addMsg(t().humanPrompt, "bot");
    showQuick(lang === "es" ? ["Dejar mi correo", "Usar el formulario de la página"] : ["Leave my email", "Use the form on the page"]);
    analytics("handoff");
  }

  function startLead(isHandoff) {
    mode = "lead";
    handoff = !!isHandoff;
    leadStep = "name";
    lead = { name: "", email: "", phone: "", smsOptIn: false };
    addMsg(KB.lead.prompts.name[lang], "bot");
    el.input.placeholder = t().namePlaceholder;
    showQuick([]); // quick replies must not be tappable mid-registration
    el.input.focus();
    analytics("lead_started", { handoff: handoff });
  }

  function endLead(message) {
    mode = "chat";
    leadStep = "name";
    addMsg(message, "bot");
    addMsg(t().consent, "sys");
    el.input.placeholder = t().placeholder;
    showQuick(lang === "es"
      ? ["Reservar mi lugar", "¿Cuándo es la próxima sesión?", "Hablar con una persona"]
      : ["Reserve my spot", "When is the next session?", "Contact a human"]);
  }

  function finishLead(doneText, meta) {
    addMsg(doneText, "bot");
    analytics("lead_captured", meta || { handoff: handoff, sms: !!lead.smsOptIn });
    mode = "chat";
    el.input.placeholder = t().placeholder;
    showQuick(KB.quickStart[lang]);
    window.dispatchEvent(new CustomEvent("strykr:chat-lead", { detail: { email: lead.email } }));
  }

  function submitLead() {
    var parts = String(lead.name || "").trim().split(/\s+/);
    var payload = {
      type: "lead",
      fullName: lead.name,
      firstName: parts[0] || "",
      lastName: parts.slice(1).join(" "),
      email: lead.email,
      phone: lead.phone || "",
      role: handoff ? "Chat handoff" : "Chat visitor",
      interest: handoff ? "Human follow-up" : "Free workshop (60 min)",
      preferredDate: "Any date",
      preferredDateISO: "",
      src: "chatbot",
      utm_source: "chatbot",
      utm_medium: "chatbot",
      utm_campaign: "ai-prompt-engineering",
      marketingOptIn: false,
      smsNoticeShown: !!lead.smsOptIn,
      tz: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } })(),
      pageUrl: location.href,
      submittedAt: new Date().toISOString(),
      channel: "chatbot"
    };
    var doneText = function () { return (KB.lead.prompts.done[lang] || "").replace("{name}", lead.name).replace("{email}", lead.email); };

    if (isDemo() || (!endpoint && !(hubspot && hubspot.formGuid && window.STRYKR_HUBSPOT))) {
      addMsg(doneText(), "bot");
      addMsg(t().demo, "sys");
      analytics("lead_captured", { demo: true, handoff: handoff });
      mode = "chat";
      leadStep = "name";
      el.input.placeholder = t().placeholder;
      showQuick(KB.quickStart[lang]);
      return;
    }

    el.send.disabled = true;
    var request = endpoint
      ? window.StrykrLead.send(endpoint, payload, { timeoutMs: 25000 })
      : window.STRYKR_HUBSPOT(payload, hubspot).then(function () { return { ok: true, emailStatus: "hubspot" }; })
          .catch(function () { return { ok: false, reason: "network" }; });

    request.then(function (result) {
      if (result.ok) {
        var failedEmail = /^FAILED/.test(result.emailStatus || "");
        finishLead(failedEmail
          ? (KB.lead.prompts.savedNoEmail[lang] || "").replace("{name}", lead.name)
          : doneText(), { handoff: handoff, sms: !!lead.smsOptIn });
      } else {
        // Keep the conversation in the consent step so the visitor can simply say YES again.
        leadStep = "consent";
        addMsg(window.StrykrLead.message(result, "sgp@summitwealth.vip"), "bot");
        analytics("lead_failed", { reason: result.reason });
      }
    }).then(function () {
      el.send.disabled = false;
    });
  }

  function handleLead(text) {
    var v = String(text || "").trim();
    if (leadStep === "name") {
      if (!v) { addMsg(KB.lead.prompts.name[lang], "bot"); return; }
      lead.name = v.slice(0, 80);
      leadStep = "email";
      addMsg((KB.lead.prompts.email[lang] || "").replace("{name}", lead.name), "bot");
      el.input.placeholder = "you@example.com";
      return;
    }
    if (leadStep === "email") {
      if (!validEmail(v)) { addMsg(KB.lead.prompts.badEmail[lang], "bot"); return; }
      lead.email = v.slice(0, 160);
      leadStep = "phone";
      addMsg(KB.lead.prompts.phone[lang], "bot");
      el.input.placeholder = lang === "es" ? "Número o OMITIR" : "Number or SKIP";
      return;
    }
    if (leadStep === "phone") {
      if (isSkip(v) || !v) {
        lead.phone = "";
        leadStep = "consent";
        addMsg(KB.lead.prompts.consent[lang], "bot");
        return;
      }
      if (!validPhone(v)) { addMsg(KB.lead.prompts.badPhone[lang], "bot"); return; }
      lead.phone = v.slice(0, 30);
      leadStep = "sms";
      addMsg(KB.lead.prompts.sms[lang], "bot");
      return;
    }
    if (leadStep === "sms") {
      if (isSkip(v)) { lead.smsOptIn = false; }
      else if (isYes(v)) { lead.smsOptIn = true; }
      else { addMsg(KB.lead.prompts.yesNo[lang], "bot"); return; }
      leadStep = "consent";
      addMsg(KB.lead.prompts.consent[lang], "bot");
      return;
    }
    if (leadStep === "consent") {
      if (isNo(v)) { endLead(t().cancel); return; }
      if (!isYes(v)) { addMsg(t().rcNo, "bot"); return; }
      leadStep = "submit";
      submitLead();
      return;
    }
  }

  function handleUser(raw) {
    var text = String(raw || "").trim().slice(0, 500);
    if (!text) return;
    var now = Date.now();
    rate = rate.filter(function (x) { return now - x < 60000; });
    if (rate.length >= 15) { addSys(t().slow); return; }
    rate.push(now);

    if (!langLocked) {
      var detected = detectLang(text);
      if (detected && detected !== lang) setLang(detected, false);
    }
    addMsg(text, "user");
    analytics("message_sent", { textLen: text.length });

    if (mode === "lead") { handleLead(text); return; }

    var n = normalize(text);
    if (n === "english" || n === "ingles" || n === "inglés") { setLang("en", true); return; }
    if (n === "spanish" || n === "espanol" || n === "español") { setLang("es", true); return; }

    var intent = bestIntent(text);
    if (!intent) {
      fallbackCount++;
      lastIntent = "fallback";
      addMsg(KB.fallback.answer[lang], "bot");
      if (fallbackCount >= 2) {
        addMsg(t().humanPrompt, "bot");
        showQuick(lang === "es" ? ["Dejar mi correo", "Usar el formulario de la página"] : ["Leave my email", "Use the form on the page"]);
      } else {
        showQuick(KB.fallback.quick[lang]);
      }
      analytics("fallback", { count: fallbackCount });
      return;
    }

    fallbackCount = 0;
    lastIntent = intent.id;
    analytics("intent", { intent: intent.id });

    if (intent.action === "lead") {
      addMsg(intent.answer[lang], "bot");
      showQuick(intent.quick[lang]);
      return;
    }
    if (intent.action === "handoff") {
      showHuman();
      return;
    }

    addMsg(intent.answer[lang], "bot");
    showQuick(intent.quick[lang]);
  }

  function save() {
    try { sessionStorage.setItem(storageKey, JSON.stringify({ lang: lang, history: history.slice(-40) })); } catch (e) {}
  }
  function restore() {
    try {
      var raw = sessionStorage.getItem(storageKey);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.history)) return false;
      history = data.history;
      history.forEach(function (m) {
        if (m.who === "user" || m.who === "bot" || m.who === "sys") addMsg(m.text, m.who);
      });
      return history.length > 0;
    } catch (e) { return false; }
  }

  function openChat() {
    isOpen = true;
    el.panel.hidden = false;
    el.launch.setAttribute("aria-expanded", "true");
    el.launch.textContent = t().launchClose;
    if (!greeted) {
      greeted = true;
      if (!restore()) {
        addMsg(KB.intents[0].answer[lang], "bot");
      }
      showQuick(KB.quickStart[lang]);
      analytics("bot_opened");
    }
    el.input.focus();
  }
  function closeChat() {
    isOpen = false;
    el.panel.hidden = true;
    el.launch.setAttribute("aria-expanded", "false");
    el.launch.innerHTML = '<span class="dot" aria-hidden="true"></span> ' + t().launch;
    el.launch.focus();
  }

  el.launch.addEventListener("click", function () { if (isOpen) closeChat(); else openChat(); });
  el.close.addEventListener("click", closeChat);
  el.lang.addEventListener("click", function () { setLang(lang === "en" ? "es" : "en", true); });
  el.form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var v = el.input.value;
    el.input.value = "";
    handleUser(v);
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && isOpen) closeChat();
  });

  applyChrome();
  showQuick(KB.quickStart[lang]);
})();

