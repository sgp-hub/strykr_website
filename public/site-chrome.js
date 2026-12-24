(function () {
  var PAGE = window.SC_PAGE || document.body.getAttribute('data-sc-page') || '';

  // Remove any legacy page-specific chrome before injecting the shared one.
  document.querySelectorAll('[data-sc-old]').forEach(function (el) {
    if (el.parentNode) el.parentNode.removeChild(el);
  });

  function segments() {
    return (
      '<span class="sc-seg">Have an expensive workflow, revenue gap, or workforce constraint? ' +
        '<a href="/#contact">Start with a 30-minute Operational Constraint Review &rarr;</a></span>' +
      '<span class="sc-dot">&bull;</span>' +
      '<span class="sc-seg"><a href="/free-intro/">AI Prompt Engineering &mdash; free live workshop session, every Wed&ndash;Fri. Reserve your spot &rarr;</a></span>' +
      '<span class="sc-dot">&bull;</span>'
    );
  }

  var navItems =
    '<a class="sc-link" data-id="home" href="/">Home</a>' +
    '<a class="sc-link" data-id="education" href="/#education">AI in Education</a>' +
    '<a class="sc-link" data-id="automations" href="/#automations">AI Automations</a>' +
    '<a class="sc-link" data-id="campaign" href="/free-intro/">AI Prompt Engineering</a>' +
    '<a class="sc-link" data-id="prompt" href="/prompt">Prompt Generator</a>' +
    '<a class="sc-link" data-id="connect" href="/connect">Strykr Connect</a>' +
    '<a class="sc-link" data-id="contact" href="/#contact">Contact</a>';

  var cta = '<a class="sc-cta" href="/#contact">Discuss a Business Constraint</a>';

  var header = document.createElement('header');
  header.className = 'sc-header';
  header.innerHTML =
    '<div class="sc-banner"><div class="sc-banner-track">' +
      '<span class="sc-set">' + segments() + '</span>' +
      '<span class="sc-set sc-dup" aria-hidden="true">' + segments() + '</span>' +
    '</div></div>' +
    '<div class="sc-inner">' +
      '<a class="sc-brand" href="/" aria-label="StRyKr Ai home">' +
        '<img src="/logo-mark-white.png" alt="StRyKr Ai logo">' +
        '<span class="sc-word"><span><span class="peach">S</span><span class="ser">t</span><span class="peach">R</span><span class="ser">y</span><span class="peach">K</span><span class="ser">r</span></span> <span class="ser peach">Ai</span></span>' +
      '</a>' +
      '<nav class="sc-nav" aria-label="Primary">' + navItems + '</nav>' +
      '<div class="sc-cta-wrap">' + cta + '</div>' +
      '<button class="sc-burger" type="button" aria-label="Toggle menu" aria-expanded="false">' +
        '<svg class="sc-m" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>' +
        '<svg class="sc-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>' +
      '</button>' +
    '</div>' +
    '<div class="sc-mobile">' + navItems + cta + '</div>';

  var main = document.querySelector('main');
  if (main && main.parentNode) main.parentNode.insertBefore(header, main);
  else document.body.insertBefore(header, document.body.firstChild);

  var footer = document.createElement('footer');
  footer.className = 'sc-footer';
  footer.innerHTML =
    '<div class="sc-footer-in">' +
      '<div class="sc-footer-brand"><img src="/logo-mark-white.png" alt="StRyKr Ai"><span>StRyKr <span class="peach">Ai</span></span><span class="copy">&bull;</span><span class="copy">Put AI to work for you.</span></div>' +
      '<nav class="sc-footer-links" aria-label="Footer">' +
        '<a href="/">Home</a>' +
        '<a href="/#education">AI in Education</a>' +
        '<a href="/#automations">AI Automations</a>' +
        '<a href="/free-intro/">AI Prompt Engineering</a>' +
        '<a href="/prompt">Prompt Generator</a>' +
        '<a href="/connect">Strykr Connect</a>' +
        '<a href="/#contact">Contact</a>' +
        '<a href="/privacy.html">Privacy</a>' +
        '<span class="copy">&copy; 2026 Strykr AI</span>' +
      '</nav>' +
    '</div>';
  if (main && main.parentNode) main.parentNode.insertBefore(footer, main.nextSibling);
  else document.body.appendChild(footer);

  if (PAGE) {
    header.querySelectorAll('[data-id="' + PAGE + '"]').forEach(function (el) {
      el.classList.add('active');
    });
  }

  var burger = header.querySelector('.sc-burger');
  if (burger) {
    burger.addEventListener('click', function () {
      var open = header.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
})();
