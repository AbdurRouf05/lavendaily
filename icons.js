/* konsisten — hand-drawn inline SVG icon set + rubber-stamp generator.
   Plain script: exposes window.ic, window.stampSVG, window.STAMP_KINDS. */
(function () {
  'use strict';

  var r2 = function (n) { return Math.round(n * 100) / 100; };

  // Transform an absolute, pair-only path (M/L/C/Z) by scale s around origin then translate to (x,y).
  function tp(d, s, x, y) {
    var i = 0;
    return d.replace(/-?\d*\.?\d+/g, function (m) {
      var v = parseFloat(m) * s + (i++ % 2 === 0 ? x : y);
      return ' ' + r2(v);
    }).replace(/([MLCZ]) /g, '$1');
  }

  // Unit heart centered around (0,0): spans x ±4, y -3.8..3.6
  var HEART = 'M0 3.6C-1.1 2.7-4 0.8-4-1.5C-4-3-2.9-3.9-1.8-3.9C-1-3.9-0.3-3.4 0-2.7C0.3-3.4 1-3.9 1.8-3.9C2.9-3.9 4-3 4-1.5C4 0.8 1.1 2.7 0 3.6Z';
  function heart(cx, cy, s) { return tp(HEART, s, cx, cy + 0.15 * s); }

  function circ(cx, cy, r) {
    return 'M' + r2(cx - r) + ' ' + r2(cy) + 'a' + r + ' ' + r + ' 0 1 0 ' + r2(2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + r2(-2 * r) + ' 0Z';
  }

  function starPath(cx, cy, R, r, n) {
    n = n || 5;
    var p = [];
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + (i * Math.PI) / n;
      var rad = i % 2 ? r : R;
      p.push(r2(cx + rad * Math.cos(a)) + ' ' + r2(cy + rad * Math.sin(a)));
    }
    return 'M' + p.join('L') + 'Z';
  }

  // Scalloped flower: n petal arcs between points on a circle of radius R
  function flowerPath(cx, cy, R, pr, n) {
    n = n || 5;
    var d = '';
    for (var i = 0; i <= n; i++) {
      var a = -Math.PI / 2 + Math.PI / n + (i * 2 * Math.PI) / n;
      var x = r2(cx + R * Math.cos(a)), y = r2(cy + R * Math.sin(a));
      d += i === 0 ? 'M' + x + ' ' + y : 'A' + pr + ' ' + pr + ' 0 1 1 ' + x + ' ' + y;
    }
    return d + 'Z';
  }

  function gearPath(cx, cy, n, ro, ri, ta, ba) {
    var p = [], step = (2 * Math.PI) / n;
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + i * step;
      [[ri, -ba], [ro, -ta], [ro, ta], [ri, ba]].forEach(function (q) {
        p.push(r2(cx + q[0] * Math.cos(a + q[1])) + ' ' + r2(cy + q[0] * Math.sin(a + q[1])));
      });
    }
    return 'M' + p.join('L') + 'Z';
  }

  var P = function (d) { return '<path d="' + d + '"/>'; };
  var F = function (d) { return '<path d="' + d + '" fill="currentColor" stroke="none"/>'; };
  var C = function (cx, cy, r) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>'; };
  var D = function (cx, cy, r) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="currentColor" stroke="none"/>'; };
  // tiny 4-point sparkle accent (filled)
  var SP = function (cx, cy, s) {
    s = s || 1;
    return F(tp('M0 -2.2C0.2 -0.6 0.6 -0.2 2.2 0C0.6 0.2 0.2 0.6 0 2.2C-0.2 0.6 -0.6 0.2 -2.2 0C-0.6 -0.2 -0.2 -0.6 0 -2.2Z', s, cx, cy));
  };

  var D18 = 1.8;

  var ICONS = {
    home: P('M3.8 11 12 4.3l8.2 6.7') +
      P('M6 9.6v8.9A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V9.6') +
      P('M10 20v-3.8a2 2 0 0 1 4 0V20') + D(12, 11.6, 1.1),

    book: P('M5.5 18.2V6.2A2.2 2.2 0 0 1 7.7 4h10.8v12.6H7.6a2.1 2.1 0 0 0 0 4.2h10.9') +
      P('M10.5 4v6l1.6-1.2 1.6 1.2V4') + P('M8 18.7h8'),

    bookOpen: P('M12 7.2C10 5.6 7.2 5 4 5.2v12.4c3.2-.2 6 .4 8 2 2-1.6 4.8-2.2 8-2V5.2c-3.2-.2-6 .4-8 2z') +
      P('M12 7.2v12.2') + P('M6.6 9.2c1.2 0 2.3.3 3.2.8') + SP(17, 9.5, .8),

    brush: P('M19.8 4.2c-1.7 2.6-4.6 5.8-6.7 7.7l-1.1-1.1c1.9-2.1 5.1-5 7.8-6.6z') +
      P('M10.8 12.3c-2.2-.3-3.9 1.1-4.2 3.2-.2 1.7-.9 2.9-2.4 3.6 3.4 1.4 7.3.4 7.9-3.1.2-1.4-.2-2.6-1.3-3.7z') +
      D(19.5, 18.5, 1),

    body: C(12, 4.9, 1.9) + P('M12 8.4v5.8') + P('M5.6 5.4 12 9.6l6.4-4.2') +
      P('M7.6 20.4 12 14.2l4.4 6.2') + P('M3.6 11.6l1.6.4M20.4 11.6l-1.6.4'),

    gear: P(gearPath(12, 12, 8, 8.9, 6.6, 0.17, 0.26)) + C(12, 12, 2.6),

    plus: P('M12 5.2v13.6M5.2 12h13.6'),

    list: D(5.2, 6.8, 1.15) + D(5.2, 12, 1.15) + D(5.2, 17.2, 1.15) +
      P('M9.2 6.8h10M9.2 12h10M9.2 17.2h6.5'),

    couple: P(heart(9.4, 10.4, 1.55)) + F(heart(15.4, 14.2, 1.2)),

    user: C(12, 8.3, 3.6) + P('M5 20c.6-3.8 3.4-6.1 7-6.1s6.4 2.3 7 6.1'),

    speaker: P('M4.8 9.4h2.7L12 5.6v12.8l-4.5-3.8H4.8a1 1 0 0 1-1-1V10.4a1 1 0 0 1 1-1z') +
      P('M15.4 9.6a3.4 3.4 0 0 1 0 4.8') + P('M17.8 7.2a6.8 6.8 0 0 1 0 9.6'),

    check: P('M5 12.6l4.4 4.4L19 7.4'),

    x: P('M6.6 6.6l10.8 10.8M17.4 6.6 6.6 17.4'),

    tilde: P('M4 13.6c2.2-3.8 4.6-3.8 8-1.6s5.8 2.2 8-1.6'),

    flame: P('M12 20.5c-3.6 0-6.3-2.5-6.3-6 0-3 2-4.8 3.3-7.5.6 1.5 1.3 2.5 2.6 3 0-2.8 1-5 3-6.8.4 3.4 4.1 5.7 4.1 10.8 0 3.9-2.9 6.5-6.7 6.5z') +
      P('M12 17.8a1.9 1.9 0 0 1-1.9-1.9c0-1.3.9-2 1.9-3.4 1 1.4 1.9 2.1 1.9 3.4a1.9 1.9 0 0 1-1.9 1.9z'),

    lifebuoy: C(12, 12, 8.3) + C(12, 12, 3.6) +
      P('M14.6 9.4l3.3-3.3M9.4 9.4 6.1 6.1M9.4 14.6l-3.3 3.3M14.6 14.6l3.3 3.3'),

    target: P('M19.6 10.6A7.8 7.8 0 1 1 13.4 4.4') + C(12, 12, 4.2) + D(12, 12, 1.4) +
      P('M12.8 11.2 19 5') + P('M16.4 4.6 19 5l.4 2.6'),

    gift: P('M4.5 10h15a.5.5 0 0 1 .5.5v3a.5.5 0 0 1-.5.5h-15a.5.5 0 0 1-.5-.5v-3a.5.5 0 0 1 .5-.5z') +
      P('M5.5 14v5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-5') + P('M12 10v10') +
      P('M12 10C10.6 7.4 7 5.6 6.6 7.6 6.3 9.3 9.4 9.9 12 10zM12 10c1.4-2.6 5-4.4 5.4-2.4.3 1.7-2.8 2.3-5.4 2.4z'),

    calendar: P('M6.5 5.5h11A2.5 2.5 0 0 1 20 8v9.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5V8a2.5 2.5 0 0 1 2.5-2.5z') +
      P('M8.5 3.6v3.8M15.5 3.6v3.8M4 10.2h16') + F(heart(15.2, 15, .62)) + D(8.6, 14.2, .9) + D(11.6, 14.2, .9),

    download: P('M12 4.2v10.6') + P('M7.8 10.8 12 15l4.2-4.2') +
      P('M4.8 15.8v2.7A1.5 1.5 0 0 0 6.3 20h11.4a1.5 1.5 0 0 0 1.5-1.5v-2.7'),

    upload: P('M12 15V4.4') + P('M7.8 8.6 12 4.4l4.2 4.2') +
      P('M4.8 15.8v2.7A1.5 1.5 0 0 0 6.3 20h11.4a1.5 1.5 0 0 0 1.5-1.5v-2.7'),

    search: C(10.6, 10.6, 6.1) + P('M15.1 15.1 19.6 19.6') + P('M7.9 9.4a3 3 0 0 1 2-2'),

    trash: P('M4.6 7h14.8') + P('M9.5 7V5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7') +
      P('M6.6 7l.8 11.6A1.5 1.5 0 0 0 8.9 20h6.2a1.5 1.5 0 0 0 1.5-1.4L17.4 7') + P('M10.4 11v5M13.6 11v5'),

    pencil: P('M15.4 4.6a2 2 0 0 1 2.9 0l1.1 1.1a2 2 0 0 1 0 2.9L9 19l-4.6 1.1L5.5 15.5z') +
      P('M13.5 6.5l4 4') + P('M5.5 15.5 8.9 19'),

    reset: P('M5 12a7 7 0 1 0 2.05-4.95') + P('M6.9 3.4v3.8h3.8') + D(12, 12, 1.2),

    camera: P('M4 8.6A1.6 1.6 0 0 1 5.6 7h2.2l1.4-2h5.6l1.4 2h2.2A1.6 1.6 0 0 1 20 8.6v9a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 17.6z') +
      C(12, 13, 3.3) + D(17, 10.1, .9),

    clock: C(12, 12, 8.3) + P('M12 7.4V12l3 2.2') + D(12, 12, 1),

    medal: P('M8.2 3.6l2.6 6M15.8 3.6l-2.6 6') + C(12, 14.8, 5.3) + F(starPath(12, 15, 2.8, 1.25)),

    sparkle: P('M11 4c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7z') +
      P('M18.6 3.4v3M17.1 4.9h3') + D(19, 17.6, 1),

    letter: P('M5.5 6h13a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z') +
      P('M4.4 7.4 12 13l7.6-5.6') + F(heart(17, 15.8, .45)),

    phone: P('M9.5 3h5A2.5 2.5 0 0 1 17 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 18.5v-13A2.5 2.5 0 0 1 9.5 3z') +
      P('M10.6 18h2.8') + D(12, 5.7, .7),

    alert: P('M10.3 4.6a2 2 0 0 1 3.4 0l7 12.2a2 2 0 0 1-1.7 3H5a2 2 0 0 1-1.7-3z') +
      P('M12 9.6v4') + D(12, 16.6, 1.05),

    dice: P('M7.5 4h9A3.5 3.5 0 0 1 20 7.5v9a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16.5v-9A3.5 3.5 0 0 1 7.5 4z') +
      D(8.6, 8.6, 1.25) + D(15.4, 8.6, 1.25) + D(12, 12, 1.25) + D(8.6, 15.4, 1.25) + D(15.4, 15.4, 1.25),

    repeat: P('M4.6 11.2V9.6A2.6 2.6 0 0 1 7.2 7h11.6') + P('M15.9 4.1 18.8 7l-2.9 2.9') +
      P('M19.4 12.8v1.6a2.6 2.6 0 0 1-2.6 2.6H5.2') + P('M8.1 19.9 5.2 17l2.9-2.9'),

    eye: P('M2.8 12c2-4 5.3-6.4 9.2-6.4s7.2 2.4 9.2 6.4c-2 4-5.3 6.4-9.2 6.4S4.8 16 2.8 12z') +
      C(12, 12, 3.1) + D(12, 12, 1.2),

    package: P('M12 3.5l7.6 4v9L12 20.5l-7.6-4v-9z') + P('M4.6 7.6 12 11.5l7.4-3.9') +
      P('M12 11.5v8.8') + P('M8.2 5.5l7.5 4v2.8'),

    image: P('M6 5h12a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 6 5z') +
      C(9, 9.8, 1.6) + P('M3.8 17.2l4.6-4.4 3.1 2.8 3.6-3.8 5.2 5.2'),

    chevronRight: P('M9.6 5.6 16 12l-6.4 6.4'),

    heart: P(heart(12, 12.2, 2.05)) + P('M7.4 9.4a2 2 0 0 1 1.6-1.6'),

    star: P(starPath(12, 12.8, 8.8, 4.2)),

    moon: P('M19.6 14.6A8 8 0 1 1 9.4 4.4a6.4 6.4 0 0 0 10.2 10.2z') + SP(16.6, 6.4, .9) + D(19.6, 9.6, .75),

    flower: P(flowerPath(12, 12, 4.3, 2.8, 5)) + C(12, 12, 1.9),

    bunny: P('M6.2 15.2c0-3 2.6-5 5.8-5s5.8 2 5.8 5-2.6 5-5.8 5-5.8-2-5.8-5z') +
      P('M9.3 10.7C7.9 7.7 7.7 3.4 9.1 3.2c1.5-.2 2.3 3.6 2.2 7.1') +
      P('M14.7 10.7c1.4-3 1.6-7.3.2-7.5-1.5-.2-2.3 3.6-2.2 7.1') +
      D(9.7, 14.6, .95) + D(14.3, 14.6, .95) + P('M11.2 16.6l.8.7.8-.7'),

    strawberry: P('M12 20.6c-3.8-1.6-6.6-5-6.6-8.5 0-2 1.5-3.4 3.4-3.4 1.2 0 2.1.4 3.2.4s2-.4 3.2-.4c1.9 0 3.4 1.4 3.4 3.4 0 3.5-2.8 6.9-6.6 8.5z') +
      P('M8.8 8.9 10.4 7.1 12 8.4 13.6 7.1 15.2 8.9') + P('M12 7.6V4.6c.5-.6 1.2-.9 2-.9') +
      D(10, 12, .65) + D(14, 12, .65) + D(12, 14.3, .65) + D(10.4, 16.4, .65) + D(13.6, 16.4, .65),

    crown: P('M5 17.2 3.8 8.8l4.6 3.6L12 6.2l3.6 6.2 4.6-3.6L19 17.2z') + P('M5.2 20.2h13.6') +
      D(3.8, 7.2, 1) + D(12, 4.5, 1) + D(20.2, 7.2, 1) + D(12, 13.6, .9),

    trophy: P('M7.6 4.4h8.8v5a4.4 4.4 0 0 1-8.8 0z') +
      P('M7.6 6.2H5.2c-.2 2.4 1 4 2.9 4.4') + P('M16.4 6.2h2.4c.2 2.4-1 4-2.9 4.4') +
      P('M12 13.8v3.4') + P('M8.6 20.2h6.8') + P('M9.8 17.2h4.4l.6 3h-5.6z') + SP(12, 8.6, .75),

    sprout: P('M12 20.4V11.2') + P('M12 13.4C8 13.6 5.4 11.4 5.4 7.8 9.2 7.5 11.8 9.6 12 13.4z') +
      P('M12 11.2c.2-3.7 2.4-6.1 6.6-6.1 0 3.9-2.6 6.1-6.6 6.1z') + P('M7.4 20.4h9.2'),

    pin: '<g transform="rotate(28 12 12)">' + P('M8.8 3.4h6.4') + P('M10.2 3.4v5.4L7.2 12.8h9.6l-3-4V3.4') +
      P('M12 12.8v8') + '</g>'
  };

  var warned = {};
  window.ic = function (name, cls) {
    cls = cls || '';
    var body = ICONS[name];
    if (!body) {
      if (!warned[name]) { warned[name] = 1; console.warn('[icons] unknown icon: ' + name); }
      return '';
    }
    return '<svg class="ic ' + cls + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' + D18 + '" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  };
  window.ic.names = Object.keys(ICONS);

  /* ---------------- rubber stamp ---------------- */

  window.STAMP_KINDS = ['heart', 'flower', 'star', 'bunny', 'strawberry', 'crown'];

  // Glyphs drawn in 24-unit space centered at (12,12); scaled into the stamp.
  var FS = ' fill="currentColor" stroke="currentColor" stroke-width=".7" stroke-linejoin="round"';
  var OS = ' fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"';
  var EO = ' fill-rule="evenodd"';
  function fp(d, extra) { return '<path d="' + d + '"' + FS + (extra || '') + '/>'; }
  function op(d) { return '<path d="' + d + '"' + OS + '/>'; }

  var GLYPHS = {
    heart: function () {
      return fp(heart(12, 12.4, 1.75) + circ(9.3, 9.6, .9), EO) + op(heart(12, 12.4, 2.45));
    },
    flower: function () {
      return fp(flowerPath(12, 12, 4.6, 3, 5) + circ(12, 12, 2.4), EO) + '<circle cx="12" cy="12" r="1.2" fill="currentColor"/>';
    },
    star: function () {
      return fp(starPath(12, 12.8, 8.2, 3.9) + starPath(12, 12.8, 3.2, 1.5), EO) +
        fp(tp('M0 -2.2C0.2 -0.6 0.6 -0.2 2.2 0C0.6 0.2 0.2 0.6 0 2.2C-0.2 0.6 -0.6 0.2 -2.2 0C-0.6 -0.2 -0.2 -0.6 0 -2.2Z', .75, 19.2, 5.6)) +
        fp(tp('M0 -2.2C0.2 -0.6 0.6 -0.2 2.2 0C0.6 0.2 0.2 0.6 0 2.2C-0.2 0.6 -0.6 0.2 -2.2 0C-0.6 -0.2 -0.2 -0.6 0 -2.2Z', .6, 4.8, 18.6));
    },
    bunny: function () {
      var head = 'M6 15.2C6 12 8.7 10 12 10S18 12 18 15.2 15.3 20.4 12 20.4 6 18.4 6 15.2Z';
      var eyes = circ(9.5, 14.4, 1.15) + circ(14.5, 14.4, 1.15);
      var nose = 'M10.9 16.6L13.1 16.6L12 17.8Z';
      return fp(head + eyes + nose, EO) +
        fp('M9.1 10.9C7.6 7.8 7.4 3.2 9 3C10.7 2.8 11.5 6.8 11.3 10.4Z') +
        fp('M14.9 10.9C16.4 7.8 16.6 3.2 15 3C13.3 2.8 12.5 6.8 12.7 10.4Z');
    },
    strawberry: function () {
      var body = 'M12 21C8 19.4 5 15.8 5 12.1C5 10 6.6 8.5 8.6 8.5C9.9 8.5 10.8 8.9 12 8.9S14.1 8.5 15.4 8.5C17.4 8.5 19 10 19 12.1C19 15.8 16 19.4 12 21Z';
      var seeds = circ(9.4, 12, .85) + circ(14.6, 12, .85) + circ(12, 14.4, .85) + circ(9.9, 16.8, .85) + circ(14.1, 16.8, .85);
      return fp(body + seeds, EO) +
        fp('M8 8.6L10.2 6.4L12 7.9L13.8 6.4L16 8.6L12 9.6Z') +
        op('M12 7.6V4.4C12.6 3.6 13.4 3.2 14.4 3.2');
    },
    crown: function () {
      var c = 'M5 17L3.6 8.4L8.4 12L12 5.6L15.6 12L20.4 8.4L19 17Z';
      var jewels = circ(12, 13.4, 1.1) + circ(8.4, 14.6, .7) + circ(15.6, 14.6, .7);
      return fp(c + jewels, EO) +
        '<rect x="5" y="18.6" width="14" height="2" rx="1" fill="currentColor"/>' +
        '<circle cx="3.6" cy="7.2" r="1.2" fill="currentColor"/><circle cx="12" cy="4.3" r="1.2" fill="currentColor"/><circle cx="20.4" cy="7.2" r="1.2" fill="currentColor"/>';
    }
  };

  var stampN = 0;
  function rng(seed) {
    var s = seed * 9301 + 49297;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }
  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  window.stampSVG = function (kind, label, cls) {
    if (label == null) label = 'SETORAN DITERIMA';
    cls = cls || '';
    var g = GLYPHS[kind] || GLYPHS.heart;
    var id = 'stp' + (++stampN) + Math.random().toString(36).slice(2, 6);
    var rand = rng(stampN * 7 + 3);
    var txt = String(label).toUpperCase();
    var fsz = txt.length > 22 ? 9.5 : 11;
    var ls = txt.length > 18 ? 1.2 : 2.2;

    var specks = '';
    for (var i = 0; i < 14; i++) {
      var a = rand() * Math.PI * 2, rad = 18 + rand() * 40;
      specks += '<circle cx="' + r2(60 + rad * Math.cos(a)) + '" cy="' + r2(60 + rad * Math.sin(a)) + '" r="' + r2(.5 + rand() * 1.3) + '" fill="#000"/>';
    }
    // a couple of faint "dry ink" arcs on the outer ring
    var a0 = rand() * 6.28;
    var dry = '<path d="M' + r2(60 + 56 * Math.cos(a0)) + ' ' + r2(60 + 56 * Math.sin(a0)) +
      'A56 56 0 0 1 ' + r2(60 + 56 * Math.cos(a0 + .35)) + ' ' + r2(60 + 56 * Math.sin(a0 + .35)) +
      '" stroke="#000" stroke-width="1.6" fill="none" opacity=".55"/>';

    return '<svg class="stamp-svg ' + cls + '" viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs>' +
      '<filter id="' + id + 'f" x="-5%" y="-5%" width="110%" height="110%">' +
      '<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="' + (stampN % 97) + '" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" xChannelSelector="R" yChannelSelector="G"/>' +
      '</filter>' +
      '<mask id="' + id + 'm" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">' +
      '<rect width="120" height="120" fill="#fff"/>' + specks + dry + '</mask>' +
      '<path id="' + id + 'p" d="M60 98.5A38.5 38.5 0 1 1 60 21.5A38.5 38.5 0 1 1 60 98.5"/>' +
      '</defs>' +
      '<g filter="url(#' + id + 'f)" mask="url(#' + id + 'm)" fill="none" stroke="currentColor">' +
      '<circle cx="60" cy="60" r="55.5" stroke-width="4.2"/>' +
      '<circle cx="60" cy="60" r="50" stroke-width="1.3"/>' +
      '<circle cx="60" cy="60" r="31.5" stroke-width="1.6"/>' +
      '<text fill="currentColor" stroke="none" font-size="' + fsz + '" font-weight="800" letter-spacing="' + ls + '" style="font-family:inherit">' +
      '<textPath href="#' + id + 'p" startOffset="50%" text-anchor="middle">' + esc(txt) + '</textPath></text>' +
      '<path d="' + starPath(60, 101, 3.2, 1.4) + '" fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round"/>' +
      '<circle cx="51.5" cy="100" r="1.3" fill="currentColor" stroke="none"/><circle cx="68.5" cy="100" r="1.3" fill="currentColor" stroke="none"/>' +
      '<g transform="translate(60 60.5) scale(2.45) translate(-12 -12)">' + g() + '</g>' +
      '</g></svg>';
  };
})();
