/* Motion gate + failsafe. Runs before first paint.
   .js  scripts are on            .m  full motion is allowed (not reduced motion)
   If site.js has not booted after 3 s (blocked, failed, very slow), motion classes are dropped so
   nothing stays hidden or pinned and the page reads as a plain static document. */
(function (d, w) {
  var h = d.documentElement, r = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var q = '', force = '';
  try { q = w.location.search || ''; } catch (e) { q = ''; }
  /* test switches (also listed in README): ?motion=reduce  ?webgl=off */
  if (/[?&]motion=reduce\b/.test(q)) r = true;
  if (/[?&]webgl=off\b/.test(q)) force = 'off';
  w.__osForce = { reduced: r, webgl: force };
  h.classList.add('js');
  if (r) h.classList.add('rm'); else h.classList.add('m');
  w.setTimeout(function () { if (!w.__osReady) { h.classList.remove('m'); h.classList.add('fb'); } }, 3000);
})(document, window);
