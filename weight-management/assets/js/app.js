/* QUA Nutrition – Weight Management landing page */
(function () {
  'use strict';

  /* ================== CONFIGURATION ================== */
  var CONFIG = {
    // Your webhook URL (Zapier, Make, Pabbly, n8n, CRM...). Its origin must also be allowed in the
    // Content-Security-Policy connect-src in index.html.
    WEBHOOK_URL: 'https://automation.quanutrition.com/webhook/cf5900d0-ed9e-4c71-adcc-5515f8069b53',
    // The Web App URL from deploying google-apps-script/Code.gs (ends in /exec).
    SHEETS_URL: 'https://script.google.com/macros/s/AKfycbxdy6Fzfi61YY5Vd6fQ7HDdvmjzuw1GRKUn2ZHg2WD_m2uJZxoKtiRQEItAUT3ROGoz0Q/exec',
    // Must match FORM_TOKEN in Code.gs. Blocks casual spam; it is not a secret.
    FORM_TOKEN: 'qua-wm-2026',
    // Page shown after a successful submission (relative to this page).
    THANK_YOU_URL: 'paid-thank-you/',
    TIMEOUT_MS: 15000,      // per request
    MIN_FILL_MS: 2500,      // submissions faster than this after page load are treated as bots
    COOLDOWN_MS: 60000,     // block repeat submissions from the same browser for 1 minute
    SOURCE: 'Weight Management Landing Page'
  };
  /* =================================================== */

  var LOADED_AT = Date.now();
  var form = document.getElementById('lead');
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Header shadow when scrolled (no scroll listener) ---------- */
  var header = document.getElementById('siteHeader');
  var sentinel = document.getElementById('headerSentinel');
  var hasIO = 'IntersectionObserver' in window;
  if (hasIO && header && sentinel) {
    new IntersectionObserver(function (e) {
      header.classList.toggle('scrolled', !e[0].isIntersecting);
    }).observe(sentinel);
  }

  /* ---------- Scroll-reveal animations ---------- */
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (hasIO && !reduceMotion) {
    var targets = document.querySelectorAll(
      'main section h2, main section .split > *, .grid > *, .tf-grid > *, .scroll, ol.steps li, .tags-center li, details, .cta, .trust .wrap > *'
    );
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        io.unobserve(el);
        el.classList.add('in');
        // Clean up afterwards so hover transitions on cards are not delayed.
        var cleaned = false;
        var done = function (ev) {
          if (cleaned || (ev && (ev.target !== el || ev.propertyName !== 'opacity'))) return;
          cleaned = true;
          el.removeEventListener('transitionend', done);
          el.classList.remove('reveal', 'in');
          el.style.removeProperty('--d');
        };
        el.addEventListener('transitionend', done);
        setTimeout(done, 1500); // fallback if transitionend never fires
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    var vh = window.innerHeight;
    // Read all positions first, then write, to avoid layout thrashing.
    var below = [];
    for (var i = 0; i < targets.length; i++) {
      if (targets[i].closest('.hero')) continue;
      if (targets[i].getBoundingClientRect().top > vh) below.push(targets[i]);
    }
    below.forEach(function (el) {
      var p = el.parentElement, idx = Array.prototype.indexOf.call(p.children, el);
      if (/grid|steps|tags|wrap/.test(p.className) || p.tagName === 'OL') el.style.setProperty('--d', Math.min(idx, 6) * 0.07 + 's');
      el.classList.add('reveal');
      io.observe(el);
    });
    // Safety net: content must never stay hidden (print, full-page capture, observer quirks).
    var revealAll = function () {
      io.disconnect();
      document.querySelectorAll('.reveal').forEach(function (el) { el.classList.remove('reveal', 'in'); });
    };
    window.addEventListener('beforeprint', revealAll);
    var lastCheck = 0;
    window.addEventListener('scroll', function () {
      var now = Date.now();
      if (now - lastCheck < 250) return;
      lastCheck = now;
      // Anything already scrolled past but still hidden gets shown immediately.
      requestAnimationFrame(function () {
        document.querySelectorAll('.reveal:not(.in)').forEach(function (el) {
          if (el.getBoundingClientRect().bottom < 0) { io.unobserve(el); el.classList.remove('reveal'); }
        });
      });
    }, { passive: true });
  }

  /* ---------- Number count-up in the trust bar ---------- */
  // The HTML already holds the final number, so without JS (or with reduced motion) it simply shows.
  var counters = document.querySelectorAll('.count[data-to]');
  if (counters.length && hasIO && !reduceMotion && window.requestAnimationFrame) {
    var fmt = function (n) { return Math.round(n).toLocaleString('en-IN'); };
    var runCount = function (el) {
      var to = Number(el.getAttribute('data-to')) || 0, dur = 2000, start = null;
      var step = function (ts) {
        if (start === null) start = ts;
        var p = Math.min((ts - start) / dur, 1);
        el.textContent = fmt(to * (1 - Math.pow(1 - p, 4))); // ease-out
        if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(to);
      };
      requestAnimationFrame(step);
    };
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        cio.unobserve(en.target);
        runCount(en.target);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) {
      el.style.minWidth = el.offsetWidth + 'px'; // keep the layout steady while digits change
      el.style.display = 'inline-block';
      el.textContent = '0';
      cio.observe(el);
    });
  }

  /* ---------- Transformations: show 3 on phones, "See more" reveals the rest ---------- */
  // Without JS every card simply shows; CSS only hides cards while the grid has the "collapsed" class.
  var tfGrid = document.getElementById('tfGrid');
  var tfMore = document.getElementById('tfMore');
  if (tfGrid && tfMore && tfGrid.children.length > 3) {
    tfGrid.classList.add('collapsed');
    tfMore.hidden = false;
    tfMore.setAttribute('aria-expanded', 'false');
    tfMore.addEventListener('click', function () {
      tfGrid.classList.remove('collapsed');
      tfMore.setAttribute('aria-expanded', 'true');
      tfMore.hidden = true;
      // Move focus to the first newly shown card for keyboard and screen-reader users.
      var next = tfGrid.children[3];
      if (next) { next.setAttribute('tabindex', '-1'); next.focus({ preventScroll: true }); next.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
    });
  }

  /* ---------- Video testimonials: arrow carousel + click-to-play Vimeo embeds ---------- */
  var vtTrack = document.getElementById('vtTrack');
  if (vtTrack) {
    var vtPrev = document.querySelector('.vt-prev');
    var vtNext = document.querySelector('.vt-next');
    var VIMEO_ID = /^[0-9]{6,12}$/;
    var vtCount = document.getElementById('vtCount');
    var vtCards = vtTrack.querySelectorAll('.vt-card');
    // Scroll position that lines card i up exactly where the CSS snaps it (centre on phones, left edge on wider screens).
    var vtPos = function (i) {
      var card = vtCards[i];
      var tr = vtTrack.getBoundingClientRect();
      var r = card.getBoundingClientRect();
      var cs = getComputedStyle(vtTrack);
      var left = r.left - tr.left + vtTrack.scrollLeft;
      var pos = /center/.test(getComputedStyle(card).scrollSnapAlign)
        ? left + r.width / 2 - vtTrack.clientWidth / 2
        : left - (parseFloat(cs.scrollPaddingLeft) || parseFloat(cs.paddingLeft) || 0);
      var max = vtTrack.scrollWidth - vtTrack.clientWidth;
      return Math.max(0, Math.min(max, Math.round(pos)));
    };
    // Index of the card currently lined up (closest snap position to the current scroll).
    var vtIndex = function () {
      var best = 0, bestD = Infinity;
      for (var i = 0; i < vtCards.length; i++) {
        var d = Math.abs(vtPos(i) - vtTrack.scrollLeft);
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    };
    // How many whole cards fit in view (1 on phones, 4 on desktop).
    var vtPerView = function () {
      if (!vtCards.length) return 1;
      var cs = getComputedStyle(vtTrack);
      var gap = parseFloat(cs.columnGap) || 0;
      var inner = vtTrack.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      var cw = vtCards[0].getBoundingClientRect().width;
      return Math.max(1, Math.floor((inner + gap + 1) / (cw + gap)));
    };
    var vtUpdate = function () {
      var max = vtTrack.scrollWidth - vtTrack.clientWidth - 2;
      if (vtPrev) vtPrev.disabled = vtTrack.scrollLeft <= 2;
      if (vtNext) vtNext.disabled = vtTrack.scrollLeft >= max;
      if (vtCount && vtCards.length) vtCount.textContent = (vtIndex() + 1) + ' / ' + vtCards.length;
    };
    var vtTarget = null;
    var vtStep = function (dir) {
      // Step from the card we are heading to (if a scroll is still animating), never by a guessed distance.
      var from = vtTarget !== null ? vtTarget : vtIndex();
      var to = Math.max(0, Math.min(vtCards.length - 1, from + dir * vtPerView()));
      vtTarget = to;
      vtTrack.scrollTo({ left: vtPos(to), behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    var vtIdle;
    vtTrack.addEventListener('scroll', function () {
      clearTimeout(vtIdle);
      vtIdle = setTimeout(function () { vtTarget = null; vtUpdate(); }, 150);
    }, { passive: true });
    if (vtPrev) vtPrev.addEventListener('click', function () { vtStep(-1); });
    if (vtNext) vtNext.addEventListener('click', function () { vtStep(1); });
    var vtTick = false;
    vtTrack.addEventListener('scroll', function () {
      if (vtTick) return; vtTick = true;
      requestAnimationFrame(function () { vtTick = false; vtUpdate(); });
    }, { passive: true });
    window.addEventListener('resize', vtUpdate);
    vtTrack.addEventListener('keydown', function (e) {
      if (e.target !== vtTrack) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); vtStep(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); vtStep(-1); }
    });

    // Poster + duration from Vimeo oEmbed (one request per unique video, only when the section nears the screen).
    var vtMeta = {};
    var vtFmt = function (sec) { sec = Math.round(sec) || 0; return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); };
    var vtLoadMeta = function () {
      vtTrack.querySelectorAll('.vt-card').forEach(function (card) {
        var id = card.getAttribute('data-vimeo-id') || '';
        if (!VIMEO_ID.test(id)) return;
        if (!vtMeta[id]) {
          vtMeta[id] = fetch('https://vimeo.com/api/oembed.json?width=480&url=' + encodeURIComponent('https://vimeo.com/' + id))
            .then(function (r) { if (!r.ok) throw new Error('oembed ' + r.status); return r.json(); });
        }
        vtMeta[id].then(function (m) {
          var img = card.querySelector('.vt-poster');
          var t = card.querySelector('.vt-time');
          if (img && m && typeof m.thumbnail_url === 'string' && /^https:\/\/i\.vimeocdn\.com\//.test(m.thumbnail_url)) {
            img.addEventListener('load', function () { img.hidden = false; }, { once: true });
            // oEmbed returns a landscape crop (e.g. d_295x166); ask for a portrait 9:16 frame instead.
            img.src = m.thumbnail_url.replace(/-d_\d+(x\d+)?/, '-d_480x852');
          }
          if (t && m && m.duration) t.textContent = vtFmt(m.duration);
        }).catch(function () { /* keep neutral placeholder */ });
      });
    };
    if ('IntersectionObserver' in window) {
      var vtMo = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { vtMo.disconnect(); vtLoadMeta(); }
      }, { rootMargin: '600px 0px' });
      vtMo.observe(vtTrack);
    } else { vtLoadMeta(); }

    // Close any playing video and restore its poster button.
    var vtStop = function () {
      vtTrack.querySelectorAll('.vt-card.playing').forEach(function (c) {
        var f = c.querySelector('.vt-frame'); if (f) f.remove();
        var b = c.querySelector('.vt-play'); if (b) b.hidden = false;
        c.classList.remove('playing');
      });
    };
    vtTrack.querySelectorAll('.vt-card').forEach(function (card, i) {
      var id = card.getAttribute('data-vimeo-id') || '';
      var btn = card.querySelector('.vt-play');
      if (!btn || !VIMEO_ID.test(id)) return;
      btn.addEventListener('click', function () {
        vtStop();
        var f = document.createElement('iframe');
        f.className = 'vt-frame';
        f.src = 'https://player.vimeo.com/video/' + id + '?autoplay=1&color=f47b20&title=0&byline=0&portrait=0&badge=0&dnt=1';
        f.title = 'Client video testimonial ' + (i + 1);
        f.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; encrypted-media');
        f.setAttribute('allowfullscreen', '');
        f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        card.classList.add('playing');
        btn.hidden = true;
        card.appendChild(f);
        f.focus();
      });
    });
    // Stop playback when the carousel scrolls out of view.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) vtStop(); }); }, { threshold: 0 }).observe(vtTrack);
    }
    vtUpdate();
  }

  /* ---------- Reviews: collapse long text with "Read more" ---------- */
  document.querySelectorAll('.review').forEach(function (card, i) {
    var body = card.querySelector('blockquote');
    if (!body) return;
    body.classList.add('rv-body');
    body.id = body.id || 'rv-body-' + i;
    // Short reviews that fit within the collapsed height need no button.
    if (body.scrollHeight <= body.clientHeight + 4) { card.classList.add('fits'); return; }
    var name = (card.querySelector('cite') || {}).textContent || 'this client';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'rv-more';
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-controls', body.id);
    b.setAttribute('aria-label', 'Read the full review from ' + name);
    b.textContent = 'Read more';
    body.insertAdjacentElement('afterend', b);
    b.addEventListener('click', function () {
      var open = !card.classList.contains('open');
      card.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? 'Read less' : 'Read more';
      b.setAttribute('aria-label', (open ? 'Collapse the review from ' : 'Read the full review from ') + name);
      body.style.maxHeight = open ? body.scrollHeight + 'px' : '';
    });
  });
  // Keep an open review's height correct if the screen is resized or rotated.
  window.addEventListener('resize', function () {
    document.querySelectorAll('.review.open .rv-body').forEach(function (el) {
      el.style.maxHeight = 'none';
      el.style.maxHeight = el.scrollHeight + 'px';
    });
  }, { passive: true });

  if (!form) return;

  /* ---------- Validation ---------- */
  var F = form.elements;
  var val = function (k) { return String(F[k].value || '').trim(); };
  var rules = {
    name: function (x) { return /^[\p{L}][\p{L} .'-]{1,59}$/u.test(x) || 'Enter your name (letters only)'; },
    phone: function (x) { return /^[6-9]\d{9}$/.test(x) || 'Enter a valid 10-digit mobile number'; },
    email: function (x) { return (x.length <= 100 && /^[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}$/i.test(x)) || 'Enter a valid email address'; },
    age: function (x) { var n = Number(x); return (/^\d{1,2}$/.test(x) && n >= 14 && n <= 90) || 'Enter an age between 14 and 90'; },
    goal: function (x) {
      var allowed = Array.prototype.map.call(F.goal.options, function (o) { return o.value; }).filter(Boolean);
      return allowed.indexOf(x) > -1 || 'Select your primary goal';
    }
  };
  function check(k) {
    var r = rules[k](val(k));
    F[k].setAttribute('aria-invalid', String(r !== true));
    form.querySelector('[data-for="' + k + '"]').textContent = r === true ? '' : r;
    return r === true;
  }
  Object.keys(rules).forEach(function (k) {
    F[k].addEventListener('blur', function () { if (val(k) || F[k].getAttribute('aria-invalid')) check(k); });
    F[k].addEventListener('input', function () { if (F[k].getAttribute('aria-invalid') === 'true') check(k); });
  });
  F.goal.addEventListener('change', function () { check('goal'); });
  F.phone.addEventListener('input', function () {
    var d = this.value.replace(/\D/g, '');
    if (d.length > 10 && /^(91|0)/.test(d)) d = d.replace(/^(91|0)/, '');
    this.value = d.slice(0, 10);
  });
  F.age.addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 2); });

  /* ---------- Tracking params (UTM / click IDs) ---------- */
  function trackingData() {
    var out = {}, q = new URLSearchParams(location.search);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'].forEach(function (k) {
      out[k] = (q.get(k) || '').slice(0, 200);
    });
    return out;
  }

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  /* ---------- Network ---------- */
  function withTimeout(promiseFn) {
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, CONFIG.TIMEOUT_MS);
    return promiseFn(ctrl && ctrl.signal).then(
      function (r) { clearTimeout(t); return r; },
      function (e) { clearTimeout(t); throw e; }
    );
  }
  function retryOnce(fn) {
    return fn().catch(function () { return new Promise(function (r) { setTimeout(r, 800); }).then(fn); });
  }

  // Google Sheets via Apps Script. text/plain keeps it a "simple" CORS request (no preflight).
  function sendToSheets(payload) {
    if (!CONFIG.SHEETS_URL) return Promise.reject(new Error('SHEETS_URL not set'));
    return retryOnce(function () {
      return withTimeout(function (signal) {
        return fetch(CONFIG.SHEETS_URL, {
          method: 'POST', redirect: 'follow', signal: signal, credentials: 'omit',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        }).then(function (res) {
          if (!res.ok) throw new Error('Sheets HTTP ' + res.status);
          return res.json();
        }).then(function (json) {
          if (!json || json.ok !== true) throw new Error('Sheets rejected: ' + (json && json.error));
          return json;
        });
      });
    });
  }

  // Webhook. URL-encoded body + no-cors works with every webhook provider without CORS setup.
  // The response is opaque, so a resolved promise means the request was delivered.
  function sendToWebhook(payload) {
    if (!CONFIG.WEBHOOK_URL) return Promise.reject(new Error('WEBHOOK_URL not set'));
    var body = new URLSearchParams();
    Object.keys(payload).forEach(function (k) { if (k !== 'token') body.append(k, payload[k]); });
    return retryOnce(function () {
      return withTimeout(function (signal) {
        return fetch(CONFIG.WEBHOOK_URL, {
          method: 'POST', mode: 'no-cors', keepalive: true, signal: signal, credentials: 'omit',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: body
        });
      });
    });
  }

  /* ---------- UI helpers ---------- */
  var btn = document.getElementById('submitBtn');
  var msg = document.getElementById('formMsg');
  function setLoading(on) {
    btn.disabled = on;
    btn.classList.toggle('loading', on);
    btn.setAttribute('aria-busy', String(on));
    btn.querySelector('.btn-label').textContent = on ? 'Submitting…' : 'Build your personalised plan';
  }
  function showError(text, withContact) {
    msg.textContent = text;
    if (withContact) {
      var wa = document.querySelector('.sticky .wa');
      if (wa) {
        msg.appendChild(document.createTextNode(' '));
        var a = document.createElement('a');
        a.href = wa.href; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.textContent = 'Message us on WhatsApp';
        msg.appendChild(a);
      }
    }
    msg.hidden = false;
  }
  function showSuccess(firstName) {
    document.getElementById('okName').textContent = firstName;
    document.getElementById('formBody').hidden = true;
    var ok = document.getElementById('ok');
    ok.hidden = false;
    ok.focus({ preventScroll: true });
    form.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  }
  function fireConversion(payload) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', { goal: payload.goal });
      if (typeof window.fbq === 'function') window.fbq('track', 'Lead');
      (window.dataLayer = window.dataLayer || []).push({ event: 'generate_lead', lead_goal: payload.goal });
    } catch (e) { /* tracking must never break the form */ }
  }

  /* ---------- Submit ---------- */
  var submitting = false;
  // Coming back from the thank-you page with the Back button: show a fresh, usable form.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted || !submitting) return;
    submitting = false;
    setLoading(false);
    form.reset();
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitting) return;
    msg.hidden = true;

    var bad = Object.keys(rules).filter(function (k) { return !check(k); });
    if (bad.length) { F[bad[0]].focus(); return; }

    var firstName = val('name').split(/\s+/)[0];

    // Bots: honeypot filled or form filled impossibly fast. Pretend success inline, send nothing.
    // They never reach the thank-you page, so its visits can be counted as real leads.
    if (F.company.value || Date.now() - LOADED_AT < CONFIG.MIN_FILL_MS) { showSuccess(firstName); return; }

    var last = 0;
    try { last = Number(localStorage.getItem('qua_wm_last') || 0); } catch (err) { /* storage blocked */ }
    if (Date.now() - last < CONFIG.COOLDOWN_MS) {
      showError('We already have your request. Our nutritionist will call you shortly.', false);
      return;
    }

    if (!CONFIG.SHEETS_URL && !CONFIG.WEBHOOK_URL) {
      console.error('[QUA form] Set WEBHOOK_URL and SHEETS_URL in assets/js/app.js');
      showError('Booking is temporarily unavailable. Please call or WhatsApp us.', true);
      return;
    }

    var tr = trackingData();
    var payload = {
      submission_id: uid(),
      submitted_at: new Date().toISOString(),
      name: val('name'),
      phone: '+91' + val('phone'),
      email: val('email').toLowerCase(),
      age: val('age'),
      goal: val('goal'),
      source: CONFIG.SOURCE,
      page_url: (location.origin + location.pathname).slice(0, 300),
      referrer: (document.referrer || '').slice(0, 300),
      utm_source: tr.utm_source, utm_medium: tr.utm_medium, utm_campaign: tr.utm_campaign,
      utm_term: tr.utm_term, utm_content: tr.utm_content, gclid: tr.gclid, fbclid: tr.fbclid,
      user_agent: navigator.userAgent.slice(0, 300),
      token: CONFIG.FORM_TOKEN
    };

    submitting = true;
    setLoading(true);

    // Both integrations run in parallel; one failing does not block the other.
    var jobs = [];
    if (CONFIG.WEBHOOK_URL) jobs.push(sendToWebhook(payload));
    else console.warn('[QUA form] WEBHOOK_URL not set');
    if (CONFIG.SHEETS_URL) jobs.push(sendToSheets(payload));
    else console.warn('[QUA form] SHEETS_URL not set');

    Promise.all(jobs.map(function (p) {
      return p.then(function () { return true; }, function (err) { console.error('[QUA form]', err); return false; });
    })).then(function (results) {
      if (results.indexOf(true) > -1) {
        try { localStorage.setItem('qua_wm_last', String(Date.now())); } catch (err) { /* ignore */ }
        fireConversion(payload);
        // Button stays in its loading state until the new page opens, so it cannot be pressed twice.
        window.location.assign(CONFIG.THANK_YOU_URL);
      } else {
        submitting = false;
        setLoading(false);
        showError('Sorry, we could not submit your request. Please check your connection and try again, or', true);
      }
    });
  });
})();
