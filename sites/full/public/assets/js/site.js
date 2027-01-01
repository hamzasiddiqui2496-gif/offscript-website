/* offscript website — choreography.
   One rAF scroll model over CSS sticky pins. The real-time world is window.UberEngine (assets/engine/ub-engine.js),
   loaded after first paint. Lenis (assets/vendor) is an optional enhancement. Everything degrades to the static page:
   no WebGL2 / engine error  -> designed CSS scene + chapter stills     reduced motion -> one calm engine still per chapter
   script never boots        -> boot.js drops motion after 3 s          touch          -> low tier, no ring / magnets / parallax */
(function () {
  'use strict';
  var d = document, h = d.documentElement, W = window;
  var CFG = W.OFFSCRIPT_CONFIG || {};
  var FORCE = W.__osForce || {};
  var reduced = !!FORCE.reduced || !!(W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var motion = h.classList.contains('m') && !reduced;
  var fine = !!(W.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  var BASE = (d.body && d.body.getAttribute('data-base')) || '';
  var SCENE = (d.body && d.body.getAttribute('data-scene')) || 'journey';
  var CH = ['Start', 'Products', 'Platform', 'Agents', 'Why Offscript', 'Talk to us'];
  var NAV_FOR_CH = [null, 'products', 'platform', 'agents', 'why', null];
  var STILLS = ['ub-01.jpg', 'ub-08.jpg', 'ub-06.jpg', 'ub-02.jpg', 'ub-04.jpg', 'ub-10.jpg'];   /* one per chapter */
  var IMPACT_P = 0.78;                                                                            /* engine overload */

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sstep(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function expoOut(t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); }
  function pad(n, l) { n = String(n); while (n.length < l) n = '0' + n; return n; }
  function token(name, fallback) { var v = parseFloat(getComputedStyle(h).getPropertyValue(name)); return isFinite(v) ? v : fallback; }

  function boot() {
    /* ---------- progressive enhancement: collapse what tabs will reveal ---------- */
    $$('[data-js-hide]').forEach(function (el) { el.hidden = true; });

    /* ---------- text splitting (motion only; the plain text stays for assistive tech) ---------- */
    function splitWords(el, chars) {
      var txt = el.textContent.replace(/\s+/g, ' ').trim(), words = txt.split(' ');
      var sr = d.createElement('span'); sr.className = 'sr-only'; sr.textContent = txt;
      var vis = d.createElement('span'); vis.setAttribute('aria-hidden', 'true');
      var gi = 0, step = token('--stagger-char', 18) / 1000;
      words.forEach(function (w, i) {
        var ws = d.createElement('span'); ws.className = 'w';
        if (chars) {
          for (var c = 0; c < w.length; c++) {
            var s = d.createElement('span'); s.className = 'ch'; s.textContent = w[c];
            s.style.setProperty('--d', (0.08 + gi * step * 2).toFixed(3) + 's'); gi++; ws.appendChild(s);
          }
        } else ws.textContent = w;
        vis.appendChild(ws);
        if (i < words.length - 1) vis.appendChild(d.createTextNode(' '));
      });
      el.textContent = ''; el.appendChild(sr); el.appendChild(vis); el.classList.add('is-split');
    }
    if (motion) {
      $$('[data-split]').forEach(function (el) { splitWords(el, true); });
      $$('[data-words]').forEach(function (el) { splitWords(el, false); });
    }

    /* ---------- engine: real-time world, loaded after first paint ---------- */
    var canvas = $('#ub-canvas'), eng = null, engState = 'idle';
    var fpsEl = $('#hud-fps'), stillsEl = $('#stills'), stillImgs = {};
    var curCh = 0;
    function hasGL2() { try { var c = d.createElement('canvas'); return !!(W.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) { return false; } }
    function showStill(ch) {
      if (!stillsEl || !h.classList.contains('fb')) return;
      var name = STILLS[ch]; if (!name) return;
      var img = stillImgs[ch];
      if (!img) {
        img = stillImgs[ch] = new Image(); img.alt = ''; img.decoding = 'async';
        img.onload = function () { if (curCh === ch) setOn(); };
        img.src = BASE + 'assets/img/' + name; stillsEl.appendChild(img);
      }
      function setOn() { Object.keys(stillImgs).forEach(function (k) { stillImgs[k].classList.toggle('is-on', +k === ch); }); }
      if (img.complete && img.naturalWidth) setOn();
    }
    function fallback(reason) {
      engState = 'fallback';
      h.classList.add('fb'); h.classList.remove('eng-on'); h.setAttribute('data-engine', 'fallback');
      if (reason) h.setAttribute('data-engine-note', String(reason).slice(0, 200));
      if (eng) { try { eng.dispose(); } catch (e) { /* already gone */ } }
      eng = null; if (fpsEl) fpsEl.textContent = 'static';
      showStill(SCENE === 'journey' ? curCh : 0);
    }
    function createEngine() {
      if (!canvas || !W.UberEngine || typeof W.UberEngine.create !== 'function') return fallback('engine script unavailable');
      try {
        eng = W.UberEngine.create(canvas, { scene: SCENE, quality: 'auto', reducedMotion: reduced, dprCap: token('--fx-dpr-cap', 2), assetBase: BASE + 'assets/img/' });
        engState = 'starting'; h.setAttribute('data-engine', 'starting');
        eng.on('ready', function () { if (!eng) return; engState = 'live'; h.classList.remove('fb'); h.classList.add('eng-on'); h.setAttribute('data-engine', 'live'); if (reduced && fpsEl) fpsEl.textContent = 'still'; dirty = true; pushChapterStill(); });
        eng.on('error', function (e) { fallback((e && e.message) || 'engine error'); });
        eng.on('fps', function (f) { var n = f && typeof f === 'object' ? f.fps : f; if (fpsEl && isFinite(n) && !reduced) fpsEl.textContent = Math.round(n) + ' fps'; });
        if (typeof eng.start === 'function') eng.start();
      } catch (e) { fallback('engine threw'); }
    }
    function loadEngine() {
      if (engState !== 'idle') return;
      if (FORCE.webgl === 'off' || !canvas || !hasGL2()) return fallback('WebGL2 unavailable');   /* nothing downloaded */
      engState = 'loading';
      var s = d.createElement('script'); s.src = BASE + 'assets/engine/ub-engine.js'; s.async = true;
      s.onload = createEngine; s.onerror = function () { fallback('engine script failed to load'); };
      d.head.appendChild(s);
    }
    function E(m, a, b) { if (eng && typeof eng[m] === 'function') { try { eng[m](a, b); } catch (e) { fallback('engine call failed'); } } }
    function pushChapterStill() { if (reduced && SCENE === 'journey') E('setProgress', curCh / 6 + 1 / 12); }
    /* after first paint: the text, navigation and form are usable before a byte of the engine arrives */
    function scheduleEngine() { (W.requestIdleCallback || function (f) { return setTimeout(f, 60); })(loadEngine, { timeout: 800 }); }
    if (d.readyState === 'complete') scheduleEngine(); else W.addEventListener('load', scheduleEngine);

    /* ---------- smooth scroll (optional) ---------- */
    var lenis = null;
    if (motion && W.Lenis) { try { lenis = new W.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 }); h.classList.add('lenis'); } catch (e) { lenis = null; } }
    function scrollToY(y, instant) {
      if (lenis) lenis.scrollTo(y, instant ? { immediate: true } : { duration: 1.8, easing: expoOut });
      else W.scrollTo({ top: y, behavior: (motion && !instant) ? 'smooth' : 'auto' });
    }

    /* ---------- metrics cache ---------- */
    var vh = W.innerHeight, vw = W.innerWidth, docH = 1, chStarts = [], pins = {}, dirty = true;
    function absTop(el) { return el.getBoundingClientRect().top + (W.pageYOffset || h.scrollTop); }
    function isPinned(el) { var st = el && $('.pin__stage', el); return !!(st && getComputedStyle(st).position === 'sticky'); }
    function measure() {
      vh = W.innerHeight; vw = W.innerWidth; docH = Math.max(1, h.scrollHeight - vh);
      chStarts = [];
      $$('[data-chapter]').forEach(function (el) { var c = +el.getAttribute('data-chapter'), t = absTop(el); if (chStarts[c] == null || t < chStarts[c]) chStarts[c] = t; });
      pins = {};
      $$('[data-pin]').forEach(function (el) { pins[el.getAttribute('data-pin')] = { el: el, top: absTop(el), h: el.offsetHeight, on: isPinned(el) }; });
      var c = $('#contact'); if (c) pins.contact = { el: c, top: absTop(c), h: c.offsetHeight };
      var ft = $('.foot'); if (ft) pins.foot = { el: ft, top: absTop(ft), h: ft.offsetHeight };
      /* an unpinned number never waits for an impact */
      if (numOdo && pins.why && !pins.why.on && numOdo.querySelector('.od-strip')) runOdo(numOdo);
      dirty = true;
    }

    /* ---------- HUD / nav refs ---------- */
    var railLis = $$('.hud__rail li'), hudCh = $('#hud-ch'), hudPct = $('#hud-pct'), hudFill = $('.hud__fill');
    var nav = $('#nav'), navLinks = $$('.nav__links a, .menu a, .foot__links a');
    var lastY = -1, lastCh = -1, lastPct = -1, navDir = 0, menuOpen = false;

    /* ---------- platform: pinned index, one layer in focus ---------- */
    var layers = $$('.layer'), plates = $$('.plates i'), activeLayer = -1;
    var holoNo = $('#holo-no'), holoName = $('#holo-name'), holoLine = $('#holo-line'), holoChip = $('#holo-chip');
    function setLayer(a) {
      if (a === activeLayer) return; activeLayer = a;
      layers.forEach(function (l, i) { l.classList.toggle('on', i === a); });
      plates.forEach(function (p, i) { p.classList.toggle('on', i === a); p.classList.toggle('above', i > a); });
      var li = layers[a]; if (!li || !holoName) return;
      holoNo.textContent = pad(a + 1, 2);
      holoName.textContent = $('.layer__name', li).textContent;
      holoLine.textContent = $('.layer__line', li).textContent;
      holoChip.innerHTML = $('.layer__chip', li).innerHTML;
      [holoName, holoLine, holoChip].forEach(function (el) { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); });
    }
    layers.forEach(function (l, i) {
      $('.layer__btn', l).addEventListener('click', function () {
        var p = pins.platform; if (!p || !p.on) return;
        scrollToY(p.top + (i + 0.5) / layers.length * (p.h - vh));
      });
    });
    if (layers.length) setLayer(0);

    /* ---------- why: three pinned beats; the number locks on the overload ---------- */
    var beats = $$('.beat').map(function (b) { return { el: b, words: $$('.beat__line .w', b), st: '' }; });
    var wbar = $('.why__bar'), whyK = -1, whyQ = 0, hitArmed = true, flashEl = null, prevEngP = 0;
    var numBeat = $('.beat--num'), numOdo = numBeat ? $('.odo', numBeat) : null;
    function whyBeats(r, pre) {
      var n = beats.length, s = r * n, k = clamp(Math.floor(s), 0, n - 1), q = clamp(s - k, 0, 1);
      whyK = k; whyQ = q;
      if (wbar) wbar.style.setProperty('--ap', r.toFixed(4));
      beats.forEach(function (b, j) {
        if (j !== k) { if (b.st !== 'off') { b.el.classList.remove('on'); b.st = 'off'; } return; }
        b.st = 'on'; b.el.classList.add('on');
        var a = clamp(q / 0.45 + (j === 0 ? pre : 0), 0, 1), nw = b.words.length;
        b.words.forEach(function (w, i) { w.style.setProperty('--w', clamp((a * (nw + 1.5) - i) / 1.5, 0, 1).toFixed(3)); });
        b.el.style.setProperty('--w0', sstep(0, 0.3, q).toFixed(3));
        b.el.style.setProperty('--bt', (j === 0 ? Math.max(sstep(0.22, 0.5, q), sstep(0.6, 1, pre) * (q < 0.05 ? 1 : 0)) : sstep(0.22, 0.5, q)).toFixed(3));
        var e = (j < n - 1) ? sstep(0.84, 1, q) : 0, inn = sstep(0, 0.12, q);
        b.el.style.setProperty('--bs', (0.96 + 0.04 * inn + e * 0.14).toFixed(4));
        b.el.style.setProperty('--bb', (e * 16).toFixed(2) + 'px');
        b.el.style.setProperty('--bo', (1 - e).toFixed(3));
      });
    }
    function hit() {
      if (!hitArmed) return; hitArmed = false;
      if (numOdo) runOdo(numOdo);
      if (numBeat) { numBeat.classList.remove('is-hit'); void numBeat.offsetWidth; numBeat.classList.add('is-hit'); }
      if (motion) {   /* one flash per pass, with the engine's own */
        if (flashEl) flashEl.remove();
        flashEl = d.createElement('div'); flashEl.className = 'flash'; flashEl.setAttribute('aria-hidden', 'true'); d.body.appendChild(flashEl);
        requestAnimationFrame(function () { if (flashEl) flashEl.classList.add('go'); });
        setTimeout(function () { if (flashEl) { flashEl.remove(); flashEl = null; } }, 1700);
      }
    }
    function rearm() { if (hitArmed) return; hitArmed = true; if (numOdo) resetOdo(numOdo); if (numBeat) numBeat.classList.remove('is-hit'); }
    /* runs every frame: the engine eases toward scroll, so its own progress is the clock for the impact */
    function watchImpact() {
      if (!numBeat || !pins.why || !pins.why.on) return;
      if (eng && engState === 'live' && !reduced && typeof eng.getState === 'function') {
        var p = 0; try { p = eng.getState().progress; } catch (e) { p = 0; }
        if (prevEngP < IMPACT_P && p >= IMPACT_P) hit();
        if (p < IMPACT_P - 0.09) rearm();
        prevEngP = p;
      } else {
        if (whyK === 2 && whyQ > 0.25) hit();
        if (whyK < 2) rearm();
      }
    }

    /* ---------- parts that follow scroll ---------- */
    var tilts = $$('[data-tilt]'), light = $('.contact__light'), footImg = $('.foot__mark img');

    /* ---------- main scroll model ---------- */
    function update() {
      var y = lenis ? lenis.scroll : (W.pageYOffset || h.scrollTop);
      if (!dirty && Math.abs(y - lastY) < 0.1) return;
      dirty = false;
      var dy = y - lastY; lastY = y;
      var p = clamp(y / docH, 0, 1), ref = y + vh * 0.5;

      if (SCENE === 'journey' && chStarts.length) {
        var ch = 0;
        for (var i = 0; i < chStarts.length; i++) if (chStarts[i] != null && ref >= chStarts[i]) ch = i;
        /* the engine splits 0..1 into six equal chapters; remap scroll so section i owns exactly [i/6, (i+1)/6] */
        var start = ch === 0 ? vh * 0.5 : chStarts[ch], end = ch < 5 && chStarts[ch + 1] != null ? chStarts[ch + 1] : docH + vh * 0.5;
        var local = clamp((ref - start) / Math.max(1, end - start), 0, 1);
        if (!reduced) E('setProgress', clamp((ch + local) / 6, 0, 1));
        if (ch !== lastCh) {
          lastCh = ch; curCh = ch;
          h.setAttribute('data-ch', ch);
          railLis.forEach(function (li, j) { li.classList.toggle('on', j === ch); });
          if (hudCh) hudCh.textContent = pad(ch, 2) + ' ' + CH[ch];
          navLinks.forEach(function (a) { if (a.getAttribute('href') === '#' + NAV_FOR_CH[ch]) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
          pushChapterStill();
          showStill(ch);
        }
        h.classList.toggle('at-end', p > 0.965);
        var pct = Math.round(p * 100);
        if (pct !== lastPct) { lastPct = pct; if (hudPct) hudPct.textContent = pad(pct, 3); if (hudFill) hudFill.style.setProperty('--p', p.toFixed(3)); }
      }

      if (nav) {
        nav.classList.toggle('nav--clear', y <= 40 && !menuOpen);
        if (motion && !menuOpen && Math.abs(dy) > 2) {
          var dir = dy > 0 ? 1 : -1;
          if (dir !== navDir) { navDir = dir; nav.classList.toggle('nav--hidden', dir > 0 && y > vh * 0.8 && !nav.contains(d.activeElement)); }
        }
        if (y < vh * 0.8) nav.classList.remove('nav--hidden');
      }

      if (!motion) return;
      var pp = pins.platform;
      if (pp && pp.on) setLayer(clamp(Math.floor(clamp((y - pp.top) / Math.max(1, pp.h - vh), 0, 0.9999) * layers.length), 0, layers.length - 1));
      var pw = pins.why;
      if (pw && pw.on) whyBeats(clamp((y - pw.top) / Math.max(1, pw.h - vh), 0, 1), clamp((y + vh * 0.75 - pw.top) / (vh * 0.75), 0, 1));
      tilts.forEach(function (el) { var r = el.getBoundingClientRect(); el.style.setProperty('--t', sstep(0, 1, (vh - r.top) / (vh * 0.8)).toFixed(4)); });
      var pc = pins.contact; if (pc && light) light.style.setProperty('--o', sstep(0, 1, (y + vh - pc.top) / (pc.h * 0.95)).toFixed(4));
      var pf = pins.foot; if (pf && footImg) footImg.style.setProperty('--fm', (clamp((y + vh - pf.top - pf.h * 0.15) / (pf.h * 0.7), 0, 1) * 110).toFixed(1) + '%');
    }

    /* ---------- ticker ---------- */
    (function raf(t) { if (lenis) lenis.raf(t); update(); watchImpact(); requestAnimationFrame(raf); })(performance.now());

    /* ---------- resize ---------- */
    var rT = 0;
    function onResize() { cancelAnimationFrame(rT); rT = requestAnimationFrame(function () { measure(); E('resize'); }); }
    W.addEventListener('resize', onResize);
    if (W.ResizeObserver) new ResizeObserver(onResize).observe(d.body);
    measure();
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);
    W.addEventListener('load', measure);

    /* ---------- pointer parallax (fine pointers, motion only) ---------- */
    if (motion && fine) W.addEventListener('pointermove', function (e) { E('setPointer', (e.clientX / vw) * 2 - 1, -((e.clientY / vh) * 2 - 1)); }, { passive: true });

    /* ---------- scramble: glyphs resolve left to right, once ---------- */
    function scramble(el, dur) {
      var glyphs = 'OFFSCRIPT01/<>+#*-=', t0 = performance.now(), nodes = [];
      (function walk(n) { Array.prototype.forEach.call(n.childNodes, function (c) { if (c.nodeType === 3 && c.nodeValue.trim()) nodes.push({ n: c, v: c.nodeValue }); else if (c.nodeType === 1) walk(c); }); })(el);
      (function step(now) {
        var k = clamp((now - t0) / dur, 0, 1);
        nodes.forEach(function (o) {
          var out = '', L = o.v.length;
          for (var i = 0; i < L; i++) { var c = o.v[i]; out += (c === ' ' || c === '\u2014' || i / L < k) ? c : glyphs[(Math.random() * glyphs.length) | 0]; }
          o.n.nodeValue = out;
        });
        if (k < 1) requestAnimationFrame(step); else nodes.forEach(function (o) { o.n.nodeValue = o.v; });
      })(t0);
    }

    /* ---------- hero intro: ignition ---------- */
    var hero = $('.hero'), h1 = $('.hero__title');
    function intro() {
      if (!hero) return;
      hero.classList.add('go');
      if (!motion) return;
      $$('[data-scramble]', hero).forEach(function (el) { setTimeout(function () { scramble(el, 900); }, 1050); });
      setTimeout(function () { if (h1) { h1.classList.add('glitch'); setTimeout(function () { h1.classList.remove('glitch'); }, 700); } }, 1500);
    }
    var introDone = false;
    function runIntro() { if (introDone) return; introDone = true; requestAnimationFrame(function () { requestAnimationFrame(intro); }); }
    if (d.fonts && d.fonts.ready) { d.fonts.ready.then(runIntro); setTimeout(runIntro, 600); } else runIntro();
    if (h1 && motion && fine) h1.addEventListener('mouseenter', function () { if (h1.classList.contains('glitch')) return; h1.classList.add('glitch'); setTimeout(function () { h1.classList.remove('glitch'); }, 700); });

    /* ---------- odometers ---------- */
    function buildOdo(el) {
      var v = el.getAttribute('data-odo'); if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', v);
      if (!el.hasAttribute('role')) el.setAttribute('role', 'img');
      el.textContent = ''; var col = 0;
      var inner = d.createElement('span'); inner.setAttribute('aria-hidden', 'true'); inner.style.display = 'inline-flex'; inner.style.alignItems = 'flex-start';
      for (var i = 0; i < v.length; i++) {
        var c = v[i];
        if (/\d/.test(c)) {
          var wrap = d.createElement('span'); wrap.className = 'od-col';
          var strip = d.createElement('span'); strip.className = 'od-strip';
          for (var k = 0; k < 20; k++) { var s = d.createElement('span'); s.textContent = k % 10; strip.appendChild(s); }
          strip.setAttribute('data-n', 10 + (+c)); strip.style.setProperty('--od', (col * 0.06).toFixed(2) + 's'); col++;
          wrap.appendChild(strip); inner.appendChild(wrap);
        } else { var f = d.createElement('span'); f.className = 'od-fix'; f.textContent = c; inner.appendChild(f); }
      }
      el.appendChild(inner);
    }
    function runOdo(el) { $$('.od-strip', el).forEach(function (s) { s.style.transform = 'translateY(' + (-(+s.getAttribute('data-n')) / 20 * 100) + '%)'; }); }
    function resetOdo(el) { $$('.od-strip', el).forEach(function (s) { s.style.transform = ''; }); }
    /* the custody total in the Balances screen rolls in like every other figure; its cents stay as drawn */
    var custody = $('#bo-cu2-total');
    if (motion && custody && custody.firstChild && custody.firstChild.nodeType === 3) {
      var od = d.createElement('span'); od.className = 'odo'; od.setAttribute('data-odo', custody.firstChild.nodeValue.trim());
      od.textContent = custody.firstChild.nodeValue; custody.replaceChild(od, custody.firstChild);
    }
    if (motion) $$('.odo').forEach(function (el) { if (el === numOdo && !(pins.why && pins.why.on)) return; buildOdo(el); });

    /* ---------- reveals ---------- */
    function revealed(el) {
      el.classList.add('in');
      $$('.odo', el).forEach(function (o) { if (o !== numOdo) runOdo(o); });
      if (motion && el.hasAttribute('data-scramble')) scramble(el, 900);
    }
    var rev = $$('[data-reveal]');
    if (motion && 'IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { revealed(e.target); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      rev.forEach(function (el) { io.observe(el); });
      /* pinned headline: beam once when its stage first pins */
      $$('.pin__stage').forEach(function (st) {
        var io2 = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { st.classList.add('is-pinned-in'); io2.disconnect(); } }); }, { threshold: 0.6 });
        io2.observe(st);
      });
    } else rev.forEach(revealed);

    /* ---------- tabs: roving tabindex, arrow keys, Home / End ---------- */
    function initTabs(list, onChange) {
      var tabs = $$('[role="tab"]', list);
      function select(t, focus, silent) {
        tabs.forEach(function (b) {
          var on = b === t, panel = d.getElementById(b.getAttribute('aria-controls'));
          b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle('is-active', on && b.classList.contains('card'));
          if (panel) panel.hidden = !on;
        });
        if (focus) t.focus();
        if (onChange) onChange(t, d.getElementById(t.getAttribute('aria-controls')), !!silent);
        requestAnimationFrame(measure);
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(t); });
        t.addEventListener('keydown', function (e) {
          var k = e.key, n = tabs.length;
          if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowUp' || k === 'Home' || k === 'End') {
            e.preventDefault();
            var fwd = k === 'ArrowRight' || k === 'ArrowDown';
            select(tabs[k === 'Home' ? 0 : k === 'End' ? n - 1 : (i + (fwd ? 1 : n - 1)) % n], true);
          }
        });
      });
      return { select: select, tabs: tabs };
    }

    /* product paths */
    var PS = W.OffscriptScreens || null;
    var intentRadios = $$('input[name="intent"]');
    var pathTabs = null, pathsEl = $('[data-tabs="paths"]');
    if (pathsEl) pathTabs = initTabs(pathsEl, function (t, panel, silent) {
      var embed = t.id === 'tab-embed';
      if (intentRadios.length === 2 && !intentTouched) intentRadios[embed ? 1 : 0].checked = true;   /* carry the choice to the form */
      if (panel && !silent) { panel.classList.add('in'); }
      if (PS) PS.setPath(embed ? 1 : 0);                                                            /* the screens follow the tab */
    });
    var intentTouched = false;
    intentRadios.forEach(function (r) { r.addEventListener('change', function () { intentTouched = true; }); });

    /* ---------- product screens (assets/brand/product-screens.js) ----------
       The kit owns what the screens show (Receive / Trade / Pay, the four agent cases, the decisions). This page
       owns when: each root is data-ps-manual, so its entrance animations start with the page's own reveal,
       only under full motion, and the layout is measured again whenever a screen changes height. */
    d.addEventListener('ps:change', function () { requestAnimationFrame(measure); });
    if (PS && motion && 'IntersectionObserver' in W) {
      [['hero', null, 0.2, 0], ['paths', null, 0.12, 400], ['agents', '.pd', 0.25, 500]].forEach(function (c) {
        var root = $('[data-ps="' + c[0] + '"]'), target = root && c[1] ? $(c[1], root) : root;
        if (!target) return;
        var ioP = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { ioP.disconnect(); setTimeout(function () { PS.seen(root); }, c[3]); } }); }, { threshold: c[2] });
        ioP.observe(target);
      });
    }

    /* ---------- anchors ---------- */
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href').slice(1), t = id ? d.getElementById(id) : null;
        if (!t) return;
        e.preventDefault(); closeMenu();
        var want = a.getAttribute('data-path-link');
        if (want && pathTabs) pathTabs.select(d.getElementById('tab-' + want), false, true);
        measure();
        scrollToY(id === 'top' ? 0 : absTop(t));
        if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
        setTimeout(function () { try { t.focus({ preventScroll: true }); } catch (er) { /* old browsers */ } }, lenis ? 900 : 60);
        if (history.replaceState) history.replaceState(null, '', id === 'top' ? W.location.pathname + W.location.search : '#' + id);
      });
    });

    /* ---------- menu (below 768): full screen, focus kept inside, Escape closes ---------- */
    var burger = $('.nav__burger'), menu = $('#menu'), mainEl = $('#main'), footEl = $('.foot');
    function setMenu(open) {
      if (!burger || !menu || open === menuOpen) return;
      menuOpen = open; menu.hidden = !open; burger.setAttribute('aria-expanded', String(open));
      h.classList.toggle('menu-open', open);
      [mainEl, footEl].forEach(function (el) { if (el) { if (open) el.setAttribute('inert', ''); else el.removeAttribute('inert'); } });
      if (nav) { nav.classList.remove('nav--hidden'); nav.classList.toggle('nav--clear', !open && lastY <= 40); }
      if (lenis) { if (open) lenis.stop(); else lenis.start(); }
      if (open) { var f = $('a', menu); if (f) f.focus(); }
    }
    function closeMenu() { setMenu(false); }
    if (burger && menu) {
      burger.addEventListener('click', function () { setMenu(!menuOpen); });
      d.addEventListener('keydown', function (e) {
        if (!menuOpen) return;
        if (e.key === 'Escape') { closeMenu(); burger.focus(); return; }
        if (e.key === 'Tab') {
          var f = [burger].concat($$('a', menu)), i = f.indexOf(d.activeElement);
          if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
          else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { e.preventDefault(); f[0].focus(); }
        }
      });
      if (W.matchMedia) { var mq = matchMedia('(min-width: 768px)'), onMq = function () { if (mq.matches) closeMenu(); }; if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }
    }

    /* ---------- magnetic actions + cursor ring (fine pointers, motion only) ---------- */
    if (motion && fine) {
      $$('.magnetic').forEach(function (el) {
        el.addEventListener('pointermove', function (e) {
          var r = el.getBoundingClientRect();
          el.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) * 0.28).toFixed(1) + 'px');
          el.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) * 0.4).toFixed(1) + 'px');
        });
        el.addEventListener('pointerleave', function () { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px'); });
      });
      var ring = d.createElement('div'); ring.className = 'cursor'; ring.setAttribute('aria-hidden', 'true'); d.body.appendChild(ring);
      var cx = -100, cy = -100, rx = -100, ry = -100;
      W.addEventListener('pointermove', function (e) { cx = e.clientX; cy = e.clientY; ring.classList.add('on'); }, { passive: true });
      h.addEventListener('pointerleave', function () { ring.classList.remove('on'); });
      d.addEventListener('pointerover', function (e) { ring.classList.toggle('big', !!(e.target.closest && e.target.closest('a, button, input, select, label, [role="tab"], .layer__btn'))); });
      (function loop() { rx += (cx - rx) * 0.2; ry += (cy - ry) * 0.2; ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)'; requestAnimationFrame(loop); })();
    }

    /* ---------- contact form ---------- */
    var form = $('#contact-form');
    if (form) {
      var email = $('#f-email'), hint = $('#f-email-hint'), note = $('#form-note'), submit = $('button[type="submit"]', form), label = $('span', submit);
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
      var check = function () {
        var msg = validate(email.value);
        email.closest('.field').classList.toggle('field--error', !!msg);
        if (msg) email.setAttribute('aria-invalid', 'true'); else email.removeAttribute('aria-invalid');
        hint.textContent = msg; return !msg;
      };
      var say = function (kind, html) { note.className = 'form__note contact__note' + (kind ? ' is-' + kind : ''); note.innerHTML = html; };
      var mailLink = '<a class="link" href="mailto:' + ADDR + '">' + ADDR + '</a>';
      var setBusy = function (on) {
        busy = on; submit.setAttribute('aria-busy', String(on)); if (!on) submit.removeAttribute('aria-busy');
        label.textContent = on ? 'Ascending.' : labelIdle;
      };
      email.addEventListener('blur', function () { if (tried || email.value) check(); });
      email.addEventListener('input', function () { if (tried || email.hasAttribute('aria-invalid')) check(); });
      form.addEventListener('submit', function (e) {
        e.preventDefault(); if (busy) return; tried = true;
        if (!check()) { email.focus(); say('', ''); return; }
        var intent = (intentRadios.filter(function (r) { return r.checked; })[0] || {}).value || '';
        var data = { intent: intent, email: email.value.trim(), page: W.location.href, sentAt: new Date().toISOString() };
        var trap = form.elements.website;
        var done = function () {
          setBusy(false); form.reset(); tried = false; intentTouched = false;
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
    }

    W.__osReady = true;
    W.__os = { engine: function () { return eng; }, engineState: function () { return engState; }, lenis: function () { return lenis; }, measure: measure, motion: motion, reduced: reduced, pins: function () { return pins; } };
  }

  try { boot(); }
  catch (err) {
    h.classList.remove('m'); h.classList.add('fb'); W.__osReady = true; W.__osBootError = String(err && err.stack || err);
    var hero = d.querySelector('.hero'); if (hero) hero.classList.add('go');
    Array.prototype.forEach.call(d.querySelectorAll('[hidden][data-js-hide]'), function (el) { el.hidden = false; });
  }
})();
