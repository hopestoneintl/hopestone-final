(function () {
  'use strict';

  // Your deployed Apps Script web app URL (used by both forms)
  var SHEET_URL = 'https://script.google.com/macros/s/AKfycbw138Uj8efTetIVwCbfJjHlCALQd789CLRS_iM1T7vknjuJNvwwdms36nVOltxChNdp/exec';

  // 1. Sticky Header
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // 2. Mobile Navigation
  var burger = document.getElementById('hamburger');
  var nav = document.getElementById('primary-nav');

  function closeNav() {
    if (!nav || !burger) return;
    nav.classList.remove('is-open');
    burger.classList.remove('is-active');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Open menu');
    document.body.classList.remove('nav-open');
  }

  if (burger && nav) {
    burger.addEventListener('click', function () {
      var isOpen = nav.classList.toggle('is-open');
      burger.classList.toggle('is-active', isOpen);
      burger.setAttribute('aria-expanded', String(isOpen));
      burger.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
      document.body.classList.toggle('nav-open', isOpen);
    });

    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        if (nav.classList.contains('is-open')) closeNav();
      });
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1180) closeNav();
    });
  }

  // 3. Dropdown Menu
  var dropdownWrap = document.querySelector('.has-dropdown');
  var dropdownBtn = document.querySelector('.dropdown-toggle');

  function closeDropdown() {
    if (!dropdownWrap || !dropdownBtn) return;
    dropdownWrap.classList.remove('open');
    dropdownBtn.setAttribute('aria-expanded', 'false');
  }

  if (dropdownWrap && dropdownBtn) {
    dropdownBtn.addEventListener('click', function (e) {
      e.preventDefault();
      var open = dropdownWrap.classList.toggle('open');
      dropdownBtn.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('click', function (e) {
      if (!dropdownWrap.contains(e.target)) closeDropdown();
    });
  }

  // Escape closes dropdown and mobile nav (works even if there is no dropdown)
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeDropdown();
      closeNav();
    }
  });

  // 4. Scroll Reveal Animations
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  // 5. Reviews Slider
  var track = document.getElementById('reviews-track');
  if (track) {
    document.querySelectorAll('[data-slide]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = track.querySelector('.review-card');
        if (!card) return;

        var styles = window.getComputedStyle(track);
        var gap = parseFloat(styles.columnGap || styles.gap || 0) || 0;
        var step = card.getBoundingClientRect().width + gap;
        var dir = btn.dataset.slide === 'next' ? 1 : -1;

        track.scrollBy({ left: step * dir, behavior: 'smooth' });
      });
    });
  }

  // 6. Shared helper: validate a form and send it to Google Sheets
  //    formType must match the keys in the Apps Script ("registration" / "contact").
  function setupSheetForm(formEl, statusEl, formType, messages) {
    if (!formEl || !statusEl) return;

    // Make sure the hidden formType + honeypot fields exist
    function ensureField(name, value, isHoneypot) {
      var input = formEl.querySelector('[name="' + name + '"]');
      if (!input) {
        input = document.createElement('input');
        input.name = name;
        if (isHoneypot) {
          input.type = 'text';
          input.tabIndex = -1;
          input.autocomplete = 'off';
          input.setAttribute('aria-hidden', 'true');
          input.style.cssText = 'position:absolute;left:-9999px;opacity:0;height:0;width:0;';
        } else {
          input.type = 'hidden';
        }
        formEl.appendChild(input);
      }
      if (value !== undefined) input.value = value;
    }
    ensureField('formType', formType, false);
    ensureField('hpCheck', undefined, true);

    var submitBtn = formEl.querySelector('button[type="submit"]');
    var sending = false;

    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;

      if (!formEl.checkValidity()) {
        statusEl.style.color = '#d9534f';
        statusEl.textContent = messages.invalid;
        formEl.reportValidity();
        return;
      }

      sending = true;
      if (submitBtn) submitBtn.disabled = true;
      statusEl.style.color = 'var(--blue)';
      statusEl.textContent = messages.sending;

      // Urlencoded body = "simple" request, so the reply can be read.
      fetch(SHEET_URL, {
        method: 'POST',
        body: new URLSearchParams(new FormData(formEl))
      }).then(function (res) {
        return res.json();
      }).then(function (data) {
        if (data && data.result === 'success') {
          statusEl.style.color = '#1a7f4b';
          statusEl.textContent = messages.success;
          if (messages.onSuccess) messages.onSuccess(formEl);
        formEl.reset();
        } else {
          console.error('Sheet script error:', data);
          statusEl.style.color = '#d9534f';
          statusEl.textContent = (data && data.message ? data.message + '. ' : '') + messages.error;
        }
      }).catch(function (err) {
        // Reply unreadable (browser blocked it). The data was usually still sent.
        console.warn('Could not read reply from script:', err);
        statusEl.style.color = '#1a7f4b';
        statusEl.textContent = messages.success;
        if (messages.onSuccess) messages.onSuccess(formEl);
        formEl.reset();
      }).then(function () {
        sending = false;
        if (submitBtn) submitBtn.disabled = false;
      });
    });
  }


  // Popup message (injects its own styles, so no CSS edits are needed)
  function showPopup(title, text) {
    if (!document.getElementById('hs-popup-css')) {
      var st = document.createElement('style');
      st.id = 'hs-popup-css';
      st.textContent =
        '.hs-pop{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:20px;background:rgba(10,19,34,.65);backdrop-filter:blur(4px);opacity:0;transition:opacity .3s}' +
        '.hs-pop.is-in{opacity:1}' +
        '.hs-box{position:relative;width:100%;max-width:460px;padding:40px 32px 32px;background:#fff;border-radius:24px;border-top:4px solid #C9A24B;text-align:center;box-shadow:0 40px 90px -30px rgba(0,0,0,.6);transform:translateY(16px) scale(.97);transition:transform .35s cubic-bezier(.22,.68,.16,1)}' +
        '.hs-pop.is-in .hs-box{transform:none}' +
        '.hs-tick{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 18px;border-radius:50%;background:#D5F2DD;color:#1a7f4b}' +
        '.hs-box h3{margin:0 0 10px;font:500 1.55rem/1.2 Fraunces,Georgia,serif;color:#101D36}' +
        '.hs-box p{margin:0 0 24px;font:400 .98rem/1.6 Inter,system-ui,sans-serif;color:#5A6478}' +
        '.hs-box button.hs-ok{padding:13px 34px;border-radius:99px;background:#174CCB;color:#fff;font:600 .9rem Inter,system-ui,sans-serif;border:0;cursor:pointer}' +
        '.hs-box button.hs-ok:hover{background:#12399B}' +
        '.hs-x{position:absolute;top:12px;right:14px;width:36px;height:36px;border:0;border-radius:50%;background:transparent;font-size:1.6rem;line-height:1;color:#5A6478;cursor:pointer}' +
        '.hs-x:hover{background:#F0F2F6}';
      document.head.appendChild(st);
    }
    var last = document.activeElement;
    var wrap = document.createElement('div');
    wrap.className = 'hs-pop';
    wrap.innerHTML =
      '<div class="hs-box" role="dialog" aria-modal="true" aria-labelledby="hs-pop-title">' +
      '<button class="hs-x" type="button" aria-label="Close">&times;</button>' +
      '<div class="hs-tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
      '<h3 id="hs-pop-title"></h3><p></p>' +
      '<button class="hs-ok" type="button">Close</button></div>';
    wrap.querySelector('h3').textContent = title;
    wrap.querySelector('p').textContent = text;
    document.body.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('is-in'); });

    function close() {
      document.removeEventListener('keydown', onKey);
      wrap.classList.remove('is-in');
      setTimeout(function () { wrap.remove(); if (last && last.focus) last.focus(); }, 300);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    wrap.querySelector('.hs-x').addEventListener('click', close);
    var ok = wrap.querySelector('.hs-ok');
    ok.addEventListener('click', close);
    ok.focus();
  }

  // 6a. Contact form
  setupSheetForm(
    document.getElementById('contact-form'),
    document.getElementById('form-status'),
    'contact',
    {
      invalid: 'Please fill out all required fields correctly.',
      sending: 'Sending your enquiry...',
      success: 'Thank you — your enquiry has been received. We will be in touch soon.',
      error: 'Something went wrong. Please try again or email us directly.',
      onSuccess: function (f) {
        var n = (f.elements['name'] ? f.elements['name'].value : '').trim().split(' ')[0];
        showPopup('Thank you for contacting Hopestone!',
          (n ? 'Hi ' + n + ', we' : 'We') + ' have received your message. A confirmation is on its way to your email, and one of our counsellors will reply within 24 hours.');
      }
    }
  );

  // 6b. Registration form
  setupSheetForm(
    document.getElementById('registration-form'),
    document.getElementById('reg-status'),
    'registration',
    {
      invalid: 'Please fill out all required fields (marked with *).',
      sending: 'Submitting your registration...',
      success: 'Registration successful! Our counsellors will contact you shortly.',
      error: 'Something went wrong. Please try again.',
      onSuccess: function (f) {
        var first = (f.elements['firstName'] ? f.elements['firstName'].value : '').trim();
        var method = f.elements['contactMethod'] ? f.elements['contactMethod'].value : '';
        var nameEl = document.getElementById('reg-success-name');
        var methodEl = document.getElementById('reg-success-method');
        var panel = document.getElementById('reg-success');
        var head = document.querySelector('.reg-head');
        if (nameEl) nameEl.textContent = first ? ', ' + first : '';
        if (methodEl && method) methodEl.textContent = method === 'WhatsApp' ? 'WhatsApp' : method.toLowerCase();
        if (!panel) return;                       // old page layout: keep the status message
        f.hidden = true;
        if (head) head.hidden = true;
        panel.hidden = false;
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  );

  // 6c. Registration: multi-step form
  (function () {
    var f = document.getElementById('registration-form');
    if (!f) return;
    var steps = Array.prototype.slice.call(f.querySelectorAll('.form-step'));
    if (!steps.length) return;

    var dots = f.querySelectorAll('.reg-progress li');
    var back = document.getElementById('reg-back');
    var next = document.getElementById('reg-next');
    var submit = document.getElementById('reg-submit');
    var status = document.getElementById('reg-status');
    var cur = 0;

    function show(n, scroll) {
      cur = n;
      steps.forEach(function (s, i) { s.classList.toggle('is-active', i === n); });
      dots.forEach(function (d, i) {
        d.classList.toggle('is-active', i === n);
        d.classList.toggle('is-done', i < n);
        if (i === n) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
      });
      back.hidden = n === 0;
      next.hidden = n === steps.length - 1;
      submit.hidden = n !== steps.length - 1;
      status.textContent = '';
      if (scroll) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function fieldsIn(step) {
      return Array.prototype.filter.call(step.querySelectorAll('input, select, textarea'), function (el) {
        return el.type !== 'hidden' && el.name !== 'hpCheck' && !el.closest('[hidden]');
      });
    }

    function holder(el) { return el.closest('.field') || el.closest('.consent') || el; }

    function validate(n) {
      var firstBad = null;
      fieldsIn(steps[n]).forEach(function (el) {
        var ok = el.checkValidity();
        holder(el).classList.toggle('has-error', !ok);
        if (!ok && !firstBad) firstBad = el;
      });
      if (firstBad) {
        status.style.color = '#d9534f';
        status.textContent = 'Please complete the highlighted fields.';
        firstBad.focus();
        if (firstBad.reportValidity) firstBad.reportValidity();
        return false;
      }
      return true;
    }

    next.addEventListener('click', function () { if (validate(cur)) show(cur + 1, true); });
    back.addEventListener('click', function () { show(cur - 1, true); });

    // Enter moves to the next step instead of submitting early
    f.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var t = e.target;
      if (t.tagName === 'TEXTAREA' || t.type === 'submit' || t.type === 'button') return;
      if (cur < steps.length - 1) { e.preventDefault(); next.click(); }
    });

    // clear a field's error as soon as it becomes valid
    function clearIfValid(e) {
      var el = e.target;
      if (el.checkValidity && el.checkValidity()) holder(el).classList.remove('has-error');
    }
    f.addEventListener('input', clearIfValid);
    f.addEventListener('change', clearIfValid);

    // show the score box only when the English test is "Taken"
    var ielts = f.elements['ieltsStatus'];
    var scoreWrap = document.getElementById('ielts-score-wrap');
    var score = f.elements['ieltsScore'];
    function toggleScore() {
      if (!ielts || !scoreWrap) return;
      var on = ielts.value === 'Taken';
      scoreWrap.hidden = !on;
      if (!on && score) score.value = '';
    }
    if (ielts) ielts.addEventListener('change', toggleScore);

    f.addEventListener('reset', function () {
      setTimeout(function () {
        toggleScore();
        f.querySelectorAll('.has-error').forEach(function (x) { x.classList.remove('has-error'); });
        show(0, false);
      }, 0);
    });

    var again = document.getElementById('reg-again');
    if (again) again.addEventListener('click', function () {
      var panel = document.getElementById('reg-success');
      var head = document.querySelector('.reg-head');
      if (panel) panel.hidden = true;
      if (head) head.hidden = false;
      f.hidden = false;
      show(0, true);
    });

    show(0, false);
  })();

  // 7. Study Areas Hover Preview
  var preview = document.getElementById('area-preview');
  var areaRows = document.querySelectorAll('.area-row');

  if (preview && areaRows.length) {
    areaRows.forEach(function (row) {
      row.addEventListener('mouseenter', function (e) {
        var img = row.getAttribute('data-img');
        if (img) preview.style.backgroundImage = "url('" + img + "')";
        preview.classList.add('is-visible');

        var x = Math.min(e.clientX + 30, window.innerWidth - 300);
        var y = Math.max(16, Math.min(e.clientY - 88, window.innerHeight - 200));
        preview.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      });

      row.addEventListener('mousemove', function (e) {
        var x = Math.min(e.clientX + 30, window.innerWidth - 300);
        var y = Math.max(16, Math.min(e.clientY - 88, window.innerHeight - 200));
        preview.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      });

      row.addEventListener('mouseleave', function () {
        preview.classList.remove('is-visible');
      });
    });
  }

  // 8. Footer Year
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

    // 7b. Reviews: "Read more / Read less"
  function setupReviewToggles() {
    var quotes = document.querySelectorAll('.review-quote');
    if (!quotes.length) return;

    quotes.forEach(function (q) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'review-more';
      btn.textContent = 'Read more';
      btn.hidden = true;
      btn.setAttribute('aria-expanded', 'false');

      q.classList.add('is-clamped');
      q.insertAdjacentElement('afterend', btn);
      q._moreBtn = btn;

      btn.addEventListener('click', function () {
        var expanded = q.classList.toggle('is-clamped') === false;
        btn.textContent = expanded ? 'Read less' : 'Read more';
        btn.setAttribute('aria-expanded', String(expanded));
      });
    });

    function refresh() {
      quotes.forEach(function (q) {
        if (q.classList.contains('is-clamped')) {
          q._moreBtn.hidden = !(q.scrollHeight > q.clientHeight + 1);
        }
      });
    }
    refresh();
    window.addEventListener('resize', refresh);
  }

  if (document.readyState === 'complete') setupReviewToggles();
  else window.addEventListener('load', setupReviewToggles);

})();
