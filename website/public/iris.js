/*
 * The camera aperture that opens the site and closes between pages. It is a plain file so it shows
 * from the first moment, before the rest of the site has loaded.
 */
(function () {
  var el = document.getElementById('iris');
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var N = 8, blades = [], k = 0, frame = 0;
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-500 -500 1000 1000');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  for (var i = 0; i < N; i++) {
    var b = document.createElementNS(NS, 'path');
    var s = 17 + ((i * 5) % N) * 1.6;
    b.setAttribute('fill', 'rgb(' + (s - 5) + ',' + (s + 1) + ',' + (s + 5) + ')');
    b.setAttribute('stroke', 'rgba(255,214,160,.16)');
    b.setAttribute('stroke-width', '1.2');
    svg.appendChild(b);
    blades.push(b);
  }
  /* Evening light behind the shutter until the picture is ready. */
  var glow = document.createElement('div');
  glow.style.cssText = 'position:absolute;inset:0;transition:opacity .5s;background:radial-gradient(circle at 50% 50%,#ffd9a6,#f0935a 9vmax,#7a3f3c 24vmax)';
  el.appendChild(glow);
  svg.style.position = 'relative';
  el.appendChild(svg);

  /* v: 0 = shut, 1 = fully open. The blades turn as they open, like in a lens. */
  function set(v) {
    k = v;
    var r = v * 800, turn = 0.5 + v * 1.25, L = 4000, p = [];
    for (var i = 0; i < N; i++) { var a = turn + (i / N) * Math.PI * 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (i = 0; i < N; i++) {
      var a1 = turn + ((i + 0.5) / N) * Math.PI * 2 + Math.PI / 2, a0 = a1 - (Math.PI * 2) / N, q = p[i];
      blades[i].setAttribute('d', 'M' + q[0] + ' ' + q[1] + 'L' + (q[0] + Math.cos(a1) * L) + ' ' + (q[1] + Math.sin(a1) * L) + 'L' + (q[0] + Math.cos(a0) * L) + ' ' + (q[1] + Math.sin(a0) * L) + 'Z');
    }
  }
  function to(v, ms, done) {
    cancelAnimationFrame(frame);
    el.style.display = 'block';
    var from = k, start = 0;
    function step(t) {
      if (!start) start = t;
      var x = Math.min(1, (t - start) / ms);
      var e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      set(from + (v - from) * e);
      if (x < 1) frame = requestAnimationFrame(step);
      else { if (v >= 1) el.style.display = 'none'; if (done) done(); }
    }
    frame = requestAnimationFrame(step);
  }
  var opened = false, clear;
  var opening = new Promise(function (r) { clear = r; });
  var api = {
    open: function () { if (opened) return; opened = true; glow.style.opacity = 0; if (calm) { el.style.display = 'none'; clear(); } else { to(1, 850, clear); setTimeout(clear, 1600); } },
    /* Settles when the shutter is out of the way: heavy work waits for it, so it never sticks half-way. */
    opening: opening,
    /* Shuts, runs `then` (the page change), and opens on the new page. */
    through: function (then) {
      if (calm) return then();
      if (el.style.display === 'none') set(1);
      to(0, 460, function () { then(); setTimeout(function () { to(1, 760); }, 120); });
    },
  };
  window.__iris = api;
  if (location.pathname !== '/' || calm) { opened = true; clear(); glow.style.opacity = 0; set(1); el.style.display = 'none'; return; }
  set(0);
  to(0.09, 500);
  /* The 3D land starts downloading together with the rest of the site. */
  ['height', 'relief'].forEach(function (n) { var im = new Image(); im.crossOrigin = 'anonymous'; im.src = '/home/' + n + '.webp'; });
  /* If the site is slow or fails, never leave the shutter in the way. */
  setTimeout(api.open, 5000);
})();
