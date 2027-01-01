/* offscript website (reskin) — page behaviour. The product screens run from assets/brand/product-screens.js;
   this file is only the page around them: the motion layer, the small-screen menu, the path carried into the
   form, the form. Motion is described in README.md ("Motion") and styled in assets/css/site.css ("MOTION"). */
(function () {
  'use strict';
  var d = document, W = window, CFG = W.OFFSCRIPT_CONFIG || {};
  var $ = function (s, el) { return (el || d).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); };

  /* ---------- motion ----------
     <html class="m"> was set in the head when motion is allowed. Everything here only adds classes and three
     custom properties; the curves and durations are the brand tokens, read from CSS. No scroll listener:
     IntersectionObserver decides what is seen, what is current and what may keep animating. */
  var H = d.documentElement, PS = W.OffscriptScreens;
  var motion = H.classList.contains('m') && 'IntersectionObserver' in W && !!W.requestAnimationFrame;
  if (!motion) H.classList.remove('m');
  W.__osReady = true;
  var token = function (name, fallback) { var v = parseFloat(getComputedStyle(H).getPropertyValue(name)); return isFinite(v) ? v : fallback; };

  /* the bar gains its ground once the page has moved; the section being read is marked in the nav */
  if ('IntersectionObserver' in W) {
    var mark = d.createElement('span');
    mark.setAttribute('aria-hidden', 'true');
    mark.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:8px;pointer-events:none';
    d.body.insertBefore(mark, d.body.firstChild);
    new IntersectionObserver(function (es) { H.classList.toggle('sc', !es[es.length - 1].isIntersecting); }).observe(mark);

    var links = $$('.nv a, .mn a'), here = {};
    var current = function () {
      var id = ''; $$('main > section[id]').forEach(function (s) { if (here[s.id]) id = s.id; });
      links.forEach(function (a) { if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    };
    var spy = new IntersectionObserver(function (es) { es.forEach(function (e) { here[e.target.id] = e.isIntersecting; }); current(); }, { rootMargin: '-40% 0px -60% 0px' });
    $$('main > section[id]').forEach(function (s) { spy.observe(s); });
  }

  /* the kit scrolls to the products itself and asks first; the page does it, so /?motion=reduce is honoured */
  d.addEventListener('ps:go', function (e) {
    var t = e.detail && e.detail.target; if (!t || !t.scrollIntoView) return;
    e.preventDefault(); t.scrollIntoView({ behavior: motion ? 'smooth' : 'auto', block: 'start' });
  });

  if (motion) (function () {
    /* the same list as in site.css, plus the blocks that only draw a rule (.pl-g, .wy li) */
    var RV = '[data-rv], .pl-g, .pl-g > li, .pl-w, .ag-w, .wy li, .pv .o-c, .pv .o-p, .pv .es, .pv .e-pw, .pv .e-c';
    var GROUP = '[data-rvg], .o-g, .e-g';            /* blocks that enter together: one trigger, consecutive steps */
    var MAX_STEPS = 6;
    var targets = [], byTarget = [];
    $$(RV).forEach(function (el) {
      var t = el.closest(GROUP) || el, i = targets.indexOf(t);
      if (i < 0) { i = targets.length; targets.push(t); byTarget.push([]); }
      byTarget[i].push(el);
    });
    var done = targets.map(function () { return false; });
    var ascend = token('--dur-ascend', 1400);

    /* a figure counts up once, as its block enters, and ends on exactly the text it started with */
    var count = function (node, from, to, fmt, delay) {
      var final = node.nodeValue, t0 = 0;
      var step = function (t) {
        if (!t0) t0 = t;
        var p = Math.min(1, Math.max(0, (t - t0 - delay) / ascend));
        if (p >= 1) { node.nodeValue = final; return; }
        node.nodeValue = fmt(from + (to - from) * (1 - Math.pow(1 - p, 4)));
        W.requestAnimationFrame(step);
      };
      W.requestAnimationFrame(step);
    };
    var figures = function (el, delay) {
      if (el.hasAttribute('data-count') && el.firstChild && el.firstChild.nodeType === 3) {          /* "$200B" */
        var m = /^(\D*)(\d+)(\D*)$/.exec(el.firstChild.nodeValue);
        if (m) count(el.firstChild, 0, +m[2], function (v) { return m[1] + Math.round(v) + m[3]; }, delay);
      }
    };

    var show = function (i, step, now) {
      if (done[i]) return step;
      done[i] = true; io.unobserve(targets[i]);
      byTarget[i].forEach(function (el) {
        var k = Math.min(step++, MAX_STEPS);
        el.style.setProperty('--rv-i', k);
        if (now) el.classList.add('rv-now');
        el.classList.add('rv-in');
        if (!now) figures(el, k * token('--stagger-block', 80));
        /* the kit's own entrance (chart, ticks, wallet block) starts with the screen it belongs to */
        var root = PS && PS.seen && el.matches('.o-c, .e-c, .ag-w') ? el.closest('[data-ps]') : null;
        if (root) PS.seen(root);
      });
      return step;
    };
    var io = new IntersectionObserver(function (es) {
      var hit = [];
      es.forEach(function (e) {
        var i = targets.indexOf(e.target);
        if (i >= 0 && (e.isIntersecting || e.boundingClientRect.bottom < 0)) hit.push(i);
      });
      if (!hit.length) return;
      hit.sort(function (a, b) { return a - b; });
      /* nothing above what is being read stays unrevealed: a jump to an anchor, a reload half-way down */
      for (var j = 0; j < hit[hit.length - 1]; j++) if (!done[j] && hit.indexOf(j) < 0 && targets[j].getBoundingClientRect().bottom < 0) show(j, 0, false);
      var step = 0; hit.forEach(function (i) { step = show(i, step, false); });
    }, { rootMargin: '0px 0px -10% 0px' });
    targets.forEach(function (t) { io.observe(t); });
    /* the end of the page: whatever sits inside the last tenth of the window can never cross the line above */
    var foot = $('.ft');
    if (foot) new IntersectionObserver(function (es, o) {
      if (!es[es.length - 1].isIntersecting) return;
      o.disconnect(); var step = 0;
      targets.forEach(function (t, i) { if (!done[i] && t.getBoundingClientRect().height) step = show(i, step, false); });
    }).observe(foot);
    /* focus never lands on a block that is still waiting */
    d.addEventListener('focusin', function (e) {
      var el = e.target && e.target.closest ? e.target.closest(RV) : null;
      while (el) { var t = el.closest(GROUP) || el, i = targets.indexOf(t); if (i >= 0) show(i, 0, true); el = el.parentElement ? el.parentElement.closest(RV) : null; }
    });

    /* the hero's screens: the kit's entrance starts when the stage is seen; the glow drifts only while on screen */
    var stage = $('.hr-f'), hero = $('#hero');
    var amb = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        e.target.classList.toggle('amb', e.isIntersecting);
        if (e.isIntersecting && e.target === stage && PS && PS.seen) PS.seen(hero);
      });
    });
    $$('.hr-f, .ct').forEach(function (el) { amb.observe(el); });

    /* agent tabs: each case arrives again (see .sb in site.css) */
    var lastCase = 0;
    d.addEventListener('ps:change', function (e) {
      var st = e.detail && e.detail.kind === 'agents' ? e.detail.state : null;
      if (!st || st.a === lastCase) return;
      lastCase = st.a; $$('[data-ps="agents"]').forEach(function (r) { r.classList.toggle('sb'); });
    });

    /* the hero's window and phone lean a few pixels against the pointer. fine pointers only, and only while moving */
    var win = stage && $('.hr-w', stage), phone = stage && $('.hr-p', stage);
    if (hero && win && phone && W.matchMedia && W.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var lerp = token('--fx-pointer-lerp', 0.06), tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      var lean = function () {
        cx += (tx - cx) * lerp; cy += (ty - cy) * lerp;
        win.style.translate = (cx * -6).toFixed(2) + 'px ' + (cy * -4).toFixed(2) + 'px';
        phone.style.translate = (cx * -14).toFixed(2) + 'px ' + (cy * -9).toFixed(2) + 'px';
        raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? W.requestAnimationFrame(lean) : 0;
      };
      var aim = function (x, y) { tx = x; ty = y; if (!raf) raf = W.requestAnimationFrame(lean); };
      hero.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') aim(e.clientX / W.innerWidth * 2 - 1, e.clientY / W.innerHeight * 2 - 1); }, { passive: true });
      hero.addEventListener('pointerleave', function () { aim(0, 0); }, { passive: true });
    }
  })();

  /* ---------- menu (below 768) ---------- */
  var hd = $('#hd'), mb = $('.mb');
  if (hd && mb) {
    var setMenu = function (on) { hd.classList.toggle('mo', on); mb.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    mb.addEventListener('click', function () { setMenu(!hd.classList.contains('mo')); });
    $$('.mn a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && hd.classList.contains('mo')) { setMenu(false); mb.focus(); } });
    d.addEventListener('ps:go', function () { setMenu(false); });
  }

  /* ---------- the chosen product path is carried into the form, until the visitor chooses there ---------- */
  var intentRadios = $$('input[name="intent"]'), intentTouched = false;
  intentRadios.forEach(function (r) { r.addEventListener('change', function () { intentTouched = true; }); });
  d.addEventListener('ps:change', function (e) {
    if (e.detail && e.detail.kind === 'paths' && intentRadios.length === 2 && !intentTouched) intentRadios[e.detail.state.path ? 1 : 0].checked = true;
  });

  /* ---------- contact form ---------- */
  var form = $('#contact-form');
  if (!form) return;
  var email = $('#f-email'), note = $('#form-note'), submit = $('button[type="submit"]', form), label = $('span', submit);
  var labelIdle = label.textContent, tried = false, busy = false;
  var ADDR = CFG.contactEmail || 'hello@offscript.com';
  var FREE = /@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|mac|aol|proton|protonmail|pm|gmx|mail|yandex|zoho|qq|163)\.[a-z.]{2,}$/i;
  var validate = function (v) {
    v = v.trim();
    if (!v) return 'This one isn\u2019t optional.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'That isn\u2019t a complete address. It should look like name@company.com.';
    if (CFG.requireWorkEmail !== false && FREE.test(v)) return 'A work email. The one your auditors know.';
    return '';
  };
  var say = function (kind, html) { note.className = 'ct-n' + (kind ? ' is-' + kind : ''); note.innerHTML = html; };
  var check = function () {
    var msg = validate(email.value);
    if (msg) { email.setAttribute('aria-invalid', 'true'); say('err', msg); }
    else { email.removeAttribute('aria-invalid'); if (note.classList.contains('is-err')) say('', ''); }
    return !msg;
  };
  var mailLink = '<a href="mailto:' + ADDR + '">' + ADDR + '</a>';
  var setBusy = function (on) { busy = on; if (on) submit.setAttribute('aria-busy', 'true'); else submit.removeAttribute('aria-busy'); label.textContent = on ? 'Ascending.' : labelIdle; };
  email.addEventListener('blur', function () { if (tried) check(); });
  email.addEventListener('input', function () { if (tried || email.hasAttribute('aria-invalid')) check(); });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return; tried = true;
    if (!check()) { email.focus(); return; }
    var intent = (intentRadios.filter(function (r) { return r.checked; })[0] || {}).value || '';
    var data = { intent: intent, email: email.value.trim(), page: W.location.href, sentAt: new Date().toISOString() };
    var trap = form.elements.website;
    var done = function () {
      setBusy(false); form.reset(); tried = false; intentTouched = false;
      if (W.OffscriptScreens && intentRadios.length === 2) intentRadios[W.OffscriptScreens.state.path ? 1 : 0].checked = true;
      say('ok', 'Received. If you\u2019re ready, you\u2019ll hear from us.'); try { note.focus({ preventScroll: true }); } catch (er) { note.focus(); }
    };
    if (trap && trap.value) return done();                      /* a bot filled the hidden field: accept, send nothing */
    var endpoint = (CFG.formEndpoint || '').trim();
    if (!endpoint) {                                             /* no backend configured: hand over to the visitor's email app */
      var href = 'mailto:' + ADDR + '?subject=' + encodeURIComponent('Talk to us') + '&body=' + encodeURIComponent('I want to: ' + data.intent + '\nWork email: ' + data.email + '\n');
      say('', 'Opening your email app with this message. If nothing opens, write to ' + mailLink + '.');
      W.location.href = href; return;
    }
    setBusy(true); say('', '');
    var ctrl = W.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, CFG.formTimeoutMs || 12000);
    fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); done(); })
      .catch(function () { setBusy(false); say('err', 'Not sent. Nothing was lost. Try again, or write to ' + mailLink + '.'); })
      .then(function () { clearTimeout(timer); });
  });
})();
