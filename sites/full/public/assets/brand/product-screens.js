/* ==========================================================================
   offscript — product screens: behaviour  ·  v1.0
   Drives the product screens and mockups in product-screens.css.
   The logic is a port of the prototype's own state (path, embed step, agent
   case, decision, "seen") and changes nothing about what the screens show.

   Markup contract (all inside an element with class "ps"):
     [data-ps="hero"]    gets .lv when first seen; [data-ps-vol] counts 4.29 -> 4.82
     [data-ps="paths"]   gets .v0|.v1 (One | Embed), .e0|.e1|.e2 (Receive | Trade | Pay), .lv
                         .es button[data-embed]            inside the root
                         [data-path="one|embed"]           anywhere on the page (aria-pressed, .on)
                         [data-go="one|embed"]             anywhere: pick the path, then go to the root
     [data-ps="agents"]  gets .k0-.k3 (case), .w3, .dc .d1|.d2 (decision), .lv
                         [role="tab"][data-tab]            inside the root (arrow keys, Home, End)
                         [data-act="primary|secondary|reset"]
                         [data-ps-t], [data-ps-c], [data-ps-a]   text, class and aria-label slots
   Add data-ps-manual to a root to switch off its own "seen" observer and call
   OffscriptScreens.seen(root) yourself.

   Events (bubble from the root): "ps:change" { kind, state }, "ps:seen",
   and a cancelable "ps:go" before the page is scrolled to the paths root.
   ========================================================================== */
(function (global) {
  'use strict';

  var CASES = [
    { where: 'Transactions', title: 'Assistant · Deposit review', c1: 'Matched bank reference FT26336XK2 to Olivia Bennett.', c2: 'Compared the sender name with her verified identity.', c3: 'Found a difference: the sender is listed as O. Bennett.', sg: "ask for proof of the sender's full name before releasing.", b1: 'Request proof', b2: 'Keep on hold', r1: 'Proof requested · funds on hold', l1: 'Request sent to Olivia. Case stays open.', k1: 'am', r2: 'Kept on hold · no message sent', l2: 'The deposit stays held for review.', k2: 'am' },
    { where: 'KYC/KYB', title: 'Assistant · Application review', c1: 'Read the identity document.', c2: 'Matched name and date of birth to the application.', c3: 'Found an expired proof of address.', sg: 'ask for a current address document.', b1: 'Request document', b2: 'Keep in review', r1: 'Document requested · application on hold', l1: 'Request sent to Priya. Application stays open.', k1: 'am', r2: 'Kept in review · no message sent', l2: 'The application stays in Pending review.', k2: 'am' },
    { where: 'Support', title: 'Assistant · Customer question', c1: "Found Daniel's withdrawal: USDT 1,800.00, processing.", c2: 'Checked the network and expected arrival.', c3: 'Drafted a reply with the transaction reference.', sg: 'send the drafted reply.', b1: 'Send reply', b2: 'Edit first', r1: 'Reply sent · conversation waiting on customer', l1: 'Daniel has the answer and the reference.', k1: 'gr', r2: 'Draft opened for editing · nothing sent', l2: 'The draft stays in the conversation.', k2: 'am' },
    { where: 'Reconciliation', title: 'Assistant · Daily reconciliation', c1: 'Matched 1,283 of 1,284 entries across bank, chain and ledger.', c2: 'Traced the one break to a pending settlement at LP2.', c3: 'Wrote the explanation for the audit trail.', sg: 'sign off today with the note attached.', b1: 'Sign off', b2: 'Review the break', r1: 'Signed off · note attached', l1: 'Today is closed. The break stays in the audit trail.', k1: 'gr', r2: 'Break opened for review', l2: 'Sign-off waits until the break is reviewed.', k2: 'am' }
  ];
  var PATHS = ['one', 'embed'];
  var EMBED = ['receive', 'trade', 'pay'];
  var TABS = ['monitoring', 'onboarding', 'support', 'reconciliation'];

  /* every value the screens read, for one state. pure. */
  function vals(st) {
    var a = st.a || 0, d = st.dec || 0;
    var c = CASES[a] || CASES[0];
    var rs = (d === 2 ? c.r2 : c.r1).split(' · ');
    var on = function (i) { return a === i && d === 1; };
    return {
      ag: {
        bar: 'Back office · ' + c.where, title: c.title, c1: c.c1, c2: c.c2, c3: c.c3, sg: c.sg, b1: c.b1, b2: c.b2,
        short: c.title.replace('Assistant · ', ''), res: rs[0], res2: rs[1] ? ' · ' + rs[1] : '',
        pre: rs[1] ? rs[1].charAt(0).toUpperCase() + rs[1].slice(1) + '. ' : '',
        line: d === 2 ? c.l2 : c.l1, rc: d === 2 ? c.k2 : c.k1
      },
      sx: {
        tx: on(0) ? 'Proof requested' : 'Held for review',
        ky: on(1) ? 'Info requested' : 'Onboarding',
        su: on(2) ? 'Waiting on customer' : 'Open',
        suc: on(2) ? '' : 'am',
        suh: on(2) ? 'Reply · sent by Jordan Blake' : (a === 2 && d === 2 ? 'Draft · open for editing' : 'Draft · written by Assistant'),
        sur: on(2) ? 'Sent 15:06' : 'Not sent yet',
        rb: on(3) ? 'Explained' : 'Break',
        ro: on(3) ? '1 explained' : '1 open',
        rbc: on(3) ? 'gr' : 'am',
        rl: on(3) ? 'Signed off Dec 2, 2026' : 'Last signed off Dec 1, 2026, 18:02',
        rr: on(3) ? 'Signed off' : 'Ready',
        re: on(3) ? '1 of 1' : '0 of 1',
        rrc: on(3) ? 'gr' : 'bl'
      }
    };
  }
  function pick(o, path) { var p = path.split('.'); return o[p[0]] ? o[p[0]][p[1]] : undefined; }

  var api = { CASES: CASES, vals: vals, state: { path: 0, e: 0, a: 0, dec: 0 }, ready: false };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  global.OffscriptScreens = api;

  var doc = global.document;
  var reduce = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var st = api.state;
  var roots = { hero: [], paths: [], agents: [] };
  var counted = false;

  function all(sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); }
  function swap(el, prefix, n, max) { for (var i = 0; i <= max; i++) el.classList.toggle(prefix + i, i === n); }
  function emit(el, name, detail, cancelable) {
    var ev;
    try { ev = new CustomEvent(name, { bubbles: true, cancelable: !!cancelable, detail: detail }); } catch (e) { return true; }
    return el.dispatchEvent(ev);
  }

  function renderPaths() {
    roots.paths.forEach(function (r) { swap(r, 'v', st.path, 1); swap(r, 'e', st.e, 2); });
    all('[data-path]').forEach(function (b) {
      var on = PATHS.indexOf(b.getAttribute('data-path')) === st.path;
      b.classList.toggle('on', on);
      if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (b.getAttribute('role') === 'tab') { b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }
    });
    all('.es button[data-embed]').forEach(function (b) {
      var on = EMBED.indexOf(b.getAttribute('data-embed')) === st.e;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function renderAgents() {
    var v = vals(st);
    roots.agents.forEach(function (r) {
      swap(r, 'k', st.a, 3);
      r.classList.toggle('w3', st.a < 2);
      r.classList.toggle('dc', !!st.dec); r.classList.toggle('d1', st.dec === 1); r.classList.toggle('d2', st.dec === 2);
      all('[role="tab"][data-tab]', r).forEach(function (b) {
        var on = TABS.indexOf(b.getAttribute('data-tab')) === st.a;
        b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
      });
      all('[data-ps-t]', r).forEach(function (el) { var t = pick(v, el.getAttribute('data-ps-t')); if (t !== undefined && el.textContent !== t) el.textContent = t; });
      all('[data-ps-c]', r).forEach(function (el) {
        var now = pick(v, el.getAttribute('data-ps-c')) || '', was = el.getAttribute('data-ps-cv') || '';
        if (was === now) return;
        if (was) el.classList.remove(was);
        if (now) el.classList.add(now);
        el.setAttribute('data-ps-cv', now);
      });
      all('[data-ps-a]', r).forEach(function (el) { el.setAttribute('aria-label', pick(v, el.getAttribute('data-ps-a'))); });
    });
  }
  function changed(kind) {
    var list = kind === 'agents' ? roots.agents : roots.paths;
    list.forEach(function (r) { emit(r, 'ps:change', { kind: kind, state: { path: st.path, e: st.e, a: st.a, dec: st.dec } }); });
  }

  api.setPath = function (n, opts) {
    n = n ? 1 : 0;
    var was = st.path; st.path = n; renderPaths();
    if (was !== n) changed('paths');
    if (opts && opts.go && roots.paths[0]) {
      var target = roots.paths[0].closest('section') || roots.paths[0];
      if (emit(roots.paths[0], 'ps:go', { path: n, target: target }, true) && target.scrollIntoView) target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  };
  api.setEmbed = function (n) { n = Math.max(0, Math.min(2, n | 0)); if (st.e === n) return; st.e = n; renderPaths(); changed('paths'); };
  api.setAgent = function (n) { n = ((n | 0) + 4) % 4; if (st.a === n && !st.dec) return; st.a = n; st.dec = 0; renderAgents(); changed('agents'); };
  api.decide = function (n) { n = n === 2 ? 2 : (n ? 1 : 0); if (st.dec === n) return; st.dec = n; renderAgents(); changed('agents'); };
  api.reset = function () { api.decide(0); };

  function count() {
    if (counted || !global.requestAnimationFrame) return;
    var els = all('[data-ps-vol]'); if (!els.length) return;
    counted = true;
    var from = 4.29, to = 4.82, dur = 1700, wait = 450, t0 = 0;
    var step = function (t) {
      if (!t0) t0 = t;
      var p = Math.min(1, Math.max(0, (t - t0 - wait) / dur));
      var e = 1 - Math.pow(1 - p, 3);
      var s = '$' + (from + (to - from) * e).toFixed(2) + 'M';
      els.forEach(function (el) { el.textContent = s; });
      if (p < 1) global.requestAnimationFrame(step);
    };
    global.requestAnimationFrame(step);
  }
  /* the prototype starts its entrance animations when a section is first seen, and not at all under reduced motion */
  api.seen = function (root) {
    if (reduce || !root || root.classList.contains('lv')) return;
    root.classList.add('lv');
    if (root.getAttribute('data-ps') === 'hero') count();
    emit(root, 'ps:seen', {});
  };

  function onClick(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-go],[data-path],[data-embed],[data-tab],[data-act]') : null;
    if (!t) return;
    if (t.hasAttribute('data-go')) { ev.preventDefault(); api.setPath(PATHS.indexOf(t.getAttribute('data-go')), { go: true }); return; }
    if (t.hasAttribute('data-path')) { api.setPath(PATHS.indexOf(t.getAttribute('data-path'))); return; }
    if (t.hasAttribute('data-embed') && t.closest('.es')) { api.setEmbed(EMBED.indexOf(t.getAttribute('data-embed'))); return; }
    if (t.hasAttribute('data-tab') && t.closest('[data-ps="agents"]')) { api.setAgent(TABS.indexOf(t.getAttribute('data-tab'))); return; }
    if (t.hasAttribute('data-act') && t.closest('[data-ps="agents"]')) {
      var k = t.getAttribute('data-act');
      api.decide(k === 'primary' ? 1 : k === 'secondary' ? 2 : 0);
    }
  }
  function onKey(ev) {
    var tab = ev.target.closest ? ev.target.closest('[role="tab"][data-tab]') : null;
    if (!tab || !tab.closest('[data-ps="agents"]')) return;
    var k = ev.key, d = 0;
    if (k === 'ArrowRight' || k === 'ArrowDown') d = 1; else if (k === 'ArrowLeft' || k === 'ArrowUp') d = -1; else if (k === 'Home') d = -st.a; else if (k === 'End') d = 3 - st.a;
    if (!d) return;
    ev.preventDefault();
    var n = (st.a + d + 4) % 4;
    api.setAgent(n);
    var el = tab.closest('[data-ps="agents"]').querySelector('[role="tab"][data-tab="' + TABS[n] + '"]');
    if (el) el.focus();
  }

  api.init = function () {
    if (api.ready) return api;
    api.ready = true;
    ['hero', 'paths', 'agents'].forEach(function (k) { roots[k] = all('[data-ps="' + k + '"]'); });
    renderPaths(); renderAgents();
    doc.addEventListener('click', onClick);
    doc.addEventListener('keydown', onKey);
    var auto = roots.hero.concat(roots.paths, roots.agents).filter(function (r) { return !r.hasAttribute('data-ps-manual'); });
    if (reduce || !('IntersectionObserver' in global) || !auto.length) return api;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (!en.isIntersecting) return; io.unobserve(en.target); api.seen(en.target); });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    auto.forEach(function (r) { io.observe(r); });
    return api;
  };

  if (doc.currentScript && doc.currentScript.hasAttribute('data-manual')) return;
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', api.init); else api.init();
})(typeof window !== 'undefined' ? window : this);
