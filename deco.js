/* Lavendaily: hiasan lavender + maskot, semuanya string SVG (window.Deco).
   Warna lewat CSS variable (dengan cadangan hex) supaya ikut tema.
   Deco.sprig(cls)  Deco.bunch(cls)  Deco.divider(cls)  Deco.petals(n)  Deco.mascot(mood, cls) */
(function () {
  'use strict';

  var v = function (name, hex) { return 'var(--' + name + ',' + hex + ')'; };
  var K = {
    ink: v('ink', '#3b2a5a'),
    bud: v('l5', '#8c6fd2'), bud2: v('l4', '#ac94e2'),
    stem: v('sage', '#86b392'), leaf: v('sage-l', '#b3d4ba'),
    rib: v('pink2', '#e07aa6'), rib2: v('berry', '#a23e78'),
    fur: v('fur', '#ddd1fb'), ear: v('fur2', '#cbb9f5'), blush: v('blush', '#f5b3cf'),
    nose: v('pink2', '#e07aa6'), heart: v('heart', '#e0679d'), star: v('butter', '#fdeb9a'),
  };
  var r1 = function (x) { return Math.round(x * 10) / 10; };
  var fill = function (c) { return ' style="fill:' + c + '"'; };
  var both = function (f, c, w) { return ' style="fill:' + f + ';stroke:' + c + '" stroke-width="' + w + '" stroke-linejoin="round"'; };
  var line = function (c, w) { return ' style="stroke:' + c + '" stroke-width="' + w + '" fill="none" stroke-linecap="round" stroke-linejoin="round"'; };
  function rng(seed) { return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; }
  function svg(vb, cls, body) {
    return '<svg class="deco ' + (cls || '') + '" viewBox="' + vb + '" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  function at(x, y, rot, inner) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')">' + inner + '</g>'; }
  function ell(x, y, rx, ry, rot) {
    return '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="' + r1(rx) + '" ry="' + r1(ry) + '" transform="rotate(' + r1(rot) + ' ' + r1(x) + ' ' + r1(y) + ')"/>';
  }

  /* Satu tangkai lavender, pangkal di (0,0), tumbuh ke atas sepanjang len.
     o: { seed, bud (ukuran kuncup), n (jumlah ruas), leaves (bool), bend } */
  function stalk(len, o) {
    o = o || {};
    var R = rng(o.seed || 3), k = o.bend == null ? len * 0.06 : o.bend;
    var P = [0, 0, k, -len * 0.35, -k * 0.6, -len * 0.7, k * 0.25, -len];
    var pt = function (t) {
      var u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]];
    };
    var ang = function (t) {
      var u = 1 - t;
      var dx = 3 * u * u * (P[2] - P[0]) + 6 * u * t * (P[4] - P[2]) + 3 * t * t * (P[6] - P[4]);
      var dy = 3 * u * u * (P[3] - P[1]) + 6 * u * t * (P[5] - P[3]) + 3 * t * t * (P[7] - P[5]);
      return Math.atan2(dy, dx);
    };
    var b = o.bud || len / 30, n = o.n || 9, t0 = 0.4;
    var out = '<path d="M0 0C' + P.slice(2).map(r1).join(' ') + '"' + line(K.stem, r1(b * 0.7)) + '/>';
    if (o.leaves !== false) {
      var lv = '';
      [[0.1, -1], [0.2, 1]].forEach(function (q) {
        var p = pt(q[0]), L = b * 5.4, w = b * 1.25;
        lv += '<path d="M0 0Q' + r1(w) + ' ' + r1(-L / 2) + ' 0 ' + r1(-L) + 'Q' + r1(-w) + ' ' + r1(-L / 2) + ' 0 0Z" transform="translate(' +
          r1(p[0]) + ' ' + r1(p[1]) + ') rotate(' + r1(ang(q[0]) * 57.3 + 90 + q[1] * 34) + ')"/>';
      });
      out += '<g' + fill(K.leaf) + '>' + lv + '</g>';
    }
    var back = '', front = '';
    for (var i = 0; i < n; i++) {
      var u = i / (n - 1), t = t0 + (0.99 - t0) * (1 - Math.pow(1 - u, 1.3));
      var p = pt(t), a = ang(t), s = b * (1 - 0.5 * Math.pow(u, 1.4)) * (0.9 + R() * 0.2);
      var dx = Math.cos(a), dy = Math.sin(a), deg = a * 57.3 + 90, j = (R() - 0.5) * 14;
      if (i < n - 1) {
        back += ell(p[0] + dy * s * 1.05 + dx * s * 0.25, p[1] - dx * s * 1.05 + dy * s * 0.25, s * 0.8, s * 1.35, deg - 40 + j);
        back += ell(p[0] - dy * s * 1.05 + dx * s * 0.25, p[1] + dx * s * 1.05 + dy * s * 0.25, s * 0.8, s * 1.35, deg + 40 + j);
      }
      front += ell(p[0] + dx * s * 0.55, p[1] + dy * s * 0.55, s * 0.72, s * 1.2, deg + j * 0.4);
    }
    return out + '<g' + fill(K.bud) + '>' + back + '</g><g' + fill(K.bud2) + '>' + front + '</g>';
  }

  // pita kupu-kupu kecil, simpul di (0,0)
  var BOW = '<g' + both(K.rib, K.rib2, 0.9) + '>' +
    '<path d="M-.5 1.5C-2 6-4.5 10-8 13.5L-4.8 13.2-3.6 16.4C-1.5 12-.2 6 .8 1.5Z"/>' +
    '<path d="M.5 1.5C2.5 5.5 5 9.5 9 12.5L9.8 9.2 12.8 8.6C8.5 6.6 4.5 4 1.6.8Z"/>' +
    '<path d="M0 0C-3-6.5-12-9.5-14.2-4-15.6-.2-10.5 2.6 0 0Z"/><path d="M0 0C3-6.5 12-9.5 14.2-4 15.6-.2 10.5 2.6 0 0Z"/>' +
    '<ellipse rx="3" ry="3.4"/></g>' +
    '<path d="M-10.5-4.2C-8-5.3-5.5-4.3-3.4-2.3M10.5-4.2C8-5.3 5.5-4.3 3.4-2.3"' + line('#fff', 1.1) + ' opacity=".7"/>';

  var cache = {};
  var once = function (key, make) { return cache[key] || (cache[key] = make()); };
  var withCls = function (s, cls) { return s.replace('class="deco ', 'class="deco ' + (cls ? cls + ' ' : '')); };

  /* ---------- maskot: kelinci-bulat, versi lebih imut ---------- */
  var HEART = 'M0 4.6C-1.5 3.5-5.8.9-5.8-2C-5.8-4-4.3-5.3-2.7-5.3-1.5-5.3-.5-4.6 0-3.7.5-4.6 1.5-5.3 2.7-5.3 4.3-5.3 5.8-4 5.8-2 5.8.9 1.5 3.5 0 4.6Z';
  var MOOD = {
    normal: {
      eyes: '<g' + fill(K.ink) + '><ellipse cx="44" cy="70" rx="6.4" ry="7.4"/><ellipse cx="76" cy="70" rx="6.4" ry="7.4"/></g>' +
        '<g fill="#fff"><circle cx="46.4" cy="66.8" r="2.6"/><circle cx="78.4" cy="66.8" r="2.6"/><circle cx="41.8" cy="73.6" r="1.2"/><circle cx="73.8" cy="73.6" r="1.2"/></g>',
      mouth: '<path d="M60 79.4v2.2M53.2 81.4q3.4 4.4 6.8 0q3.4 4.4 6.8 0"' + line(K.ink, 2.7) + '/>',
    },
    happy: {
      eyes: '<path d="M37 72.5q7-9.5 14 0M69 72.5q7-9.5 14 0"' + line(K.ink, 4.4) + '/>',
      mouth: '<path d="M53.6 81.2q6.4 9.6 12.8 0z"' + both(K.ink, K.ink, 1.8) + '/>' +
        '<path d="M56.4 85.6q3.6 2.8 7.2 0q-3.6-2.4-7.2 0z" fill="#f59bc0"/>',
      extra: '<path class="mascot-float" d="M15 27c.7 4.4 1.8 5.5 6.2 6.2-4.4.7-5.5 1.8-6.2 6.2-.7-4.4-1.8-5.5-6.2-6.2 4.4-.7 5.5-1.8 6.2-6.2z"' +
        both(K.star, K.ink, 1.3) + '/>',
    },
    love: {
      eyes: '<g' + fill(K.heart) + '><path transform="translate(44 70.5) scale(1.25)" d="' + HEART + '"/><path transform="translate(76 70.5) scale(1.25)" d="' + HEART + '"/></g>' +
        '<g fill="#fff" opacity=".85"><circle cx="41.4" cy="67.4" r="1.4"/><circle cx="73.4" cy="67.4" r="1.4"/></g>',
      mouth: '<path d="M60 79.4v2.2M53.2 81.4q3.4 4.4 6.8 0q3.4 4.4 6.8 0"' + line(K.ink, 2.7) + '/>',
      extra: '<path class="mascot-float" transform="translate(16 31) rotate(-12) scale(.95)" d="' + HEART + '"' + both(K.heart, K.ink, 1.2) + '/>',
    },
    sleepy: {
      eyes: '<path d="M37.5 70q6.5 5.5 13 0M69.5 70q6.5 5.5 13 0"' + line(K.ink, 3.8) + '/>',
      mouth: '<ellipse cx="60" cy="84.2" rx="2.7" ry="3.1"' + fill(K.ink) + '/>',
      extra: '<g class="mascot-float"' + line(K.ink, 2.2) + '><path d="M12 25h7l-7 8h7"/><path d="M4 12.5h5l-5 6h5"/></g>',
    },
  };

  function mascot(mood, cls) {
    var m = MOOD[mood] ? mood : 'happy', M = MOOD[m];
    var body = once('mbody', function () {
      return '<g class="mascot-sprig">' + at(85, 53, 28, stalk(51, { seed: 9, n: 8, bud: 2.5, leaves: false, bend: 2 })) + '</g>' +
        '<g style="stroke:' + K.ink + '" stroke-width="2.5" stroke-linejoin="round">' +
        '<g' + fill(K.ear) + '><ellipse cx="40" cy="31" rx="12" ry="24" transform="rotate(-13 40 31)"/><ellipse cx="80" cy="31" rx="12" ry="24" transform="rotate(15 80 31)"/></g>' +
        '<path' + fill(K.fur) + ' d="M60 36C86 36 107 54 107 80C107 103 88 113 60 113C32 113 13 103 13 80C13 54 34 36 60 36Z"/>' +
        '<g' + fill(K.fur) + '><ellipse cx="44" cy="110.5" rx="8.5" ry="5.6"/><ellipse cx="76" cy="110.5" rx="8.5" ry="5.6"/></g></g>' +
        '<g' + fill(K.blush) + '><ellipse cx="40.6" cy="34" rx="5" ry="15" transform="rotate(-13 40 31)"/><ellipse cx="79.4" cy="34" rx="5" ry="15" transform="rotate(15 80 31)"/></g>' +
        '<path d="M27 61q5-12.5 17.5-15.5"' + line('#fff', 3.6) + ' opacity=".75"/><circle cx="50" cy="44" r="1.9" fill="#fff" opacity=".75"/>' +
        '<g class="mascot-blush"' + fill(K.blush) + ' opacity=".9"><ellipse cx="30" cy="81.5" rx="8.6" ry="5.2"/><ellipse cx="90" cy="81.5" rx="8.6" ry="5.2"/></g>' +
        '<path d="M57.4 76.2h5.2l-2.6 3z"' + both(K.nose, K.nose, 1.6) + '/>';
    });
    return '<svg viewBox="0 0 120 120" class="mascot-svg m-' + m + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false">' +
      '<g class="mascot-body">' + body + '<g class="mascot-eyes">' + M.eyes + '</g>' + M.mouth + '</g>' + (M.extra || '') + '</svg>';
  }

  window.Deco = {
    sprig: function (cls) {
      return withCls(once('sprig', function () {
        return svg('0 0 30 100', '', at(15, 97, 3, stalk(92, { seed: 5 })));
      }), cls);
    },
    bunch: function (cls) {
      return withCls(once('bunch', function () {
        var s = function (rot, len, seed) { return at(40, 76, rot, '<g transform="translate(0 24)">' + stalk(len, { seed: seed, bend: 3 }) + '</g>'); };
        return svg('0 0 80 104', '', s(-21, 88, 7) + s(20, 86, 13) + s(-1, 98, 5) + at(40, 77, -4, BOW));
      }), cls);
    },
    divider: function (cls) {
      return withCls(once('divider', function () {
        var sp = function (rot, seed) { return at(100, 12, rot, '<g transform="translate(0 -6)">' + stalk(52, { seed: seed, n: 8, bud: 1.9, leaves: false, bend: 1.5 }) + '</g>'); };
        var wave = function (x) { return 'M' + x + ' 12.5q4-3 8 0t8 0 8 0 8 0'; };
        return svg('0 0 200 24', '', '<path d="' + wave(10) + wave(158) + '"' + line(K.bud2, 1.6) + ' opacity=".7"/>' +
          sp(-90, 4) + sp(90, 8) + '<circle cx="100" cy="12" r="3.2"' + both(K.rib, K.rib2, 0.9) + '/>');
      }), cls);
    },
    // kelopak yang melayang pelan; posisinya tetap (seed), bukan acak tiap render
    petals: function (n) {
      n = n == null ? 10 : n;
      var R = rng(11), h = '';
      for (var i = 0; i < n; i++) {
        h += '<i style="--x:' + r1(((i + 0.15 + R() * 0.7) * 100) / n) + '%;--d:' + r1(18 + R() * 14) + 's;--w:-' + r1(R() * 30) +
          's;--s:' + r1(0.7 + R() * 0.6) + ';--sw:' + Math.round((18 + R() * 36) * (i % 2 ? -1 : 1)) + 'px;--o:' + r1(0.35 + R() * 0.3) + '"></i>';
      }
      return '<div class="petals" aria-hidden="true">' + h + '</div>';
    },
    mascot: mascot,
  };
})();
