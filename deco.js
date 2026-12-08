/* Sakuradaily: hiasan bunga sakura + maskot, semuanya string SVG (window.Deco).
   Warna lewat CSS variable (dengan cadangan hex) supaya ikut tema.
   Deco.sprig(cls)  Deco.bunch(cls)  Deco.divider(cls)  Deco.petals(n)  Deco.mascot(mood, cls) */
(function () {
  'use strict';

  var v = function (name, hex) { return 'var(--' + name + ',' + hex + ')'; };
  var K = {
    ink: v('ink', '#4a2538'),
    petal: v('l3', '#f4bdd1'), petal2: v('l4', '#eb93b4'), petal3: v('l5', '#dd6b96'),
    branch: v('branch', '#9c6d63'), stem: v('sage', '#7ea884'), leaf: v('sage-l', '#b2d3b7'),
    rib: v('pink2', '#e66a98'), rib2: v('berry', '#9e3361'),
    fur: v('fur', '#ffe4ed'), ear: v('fur2', '#fad0df'), blush: v('blush', '#ff9ec2'),
    nose: v('pink2', '#e66a98'), heart: v('heart', '#e8568a'), star: v('butter', '#fdeca6'),
  };
  var r1 = function (x) { return Math.round(x * 10) / 10; };
  var fill = function (c) { return ' style="fill:' + c + '"'; };
  var both = function (f, c, w) { return ' style="fill:' + f + ';stroke:' + c + '" stroke-width="' + w + '" stroke-linejoin="round"'; };
  var line = function (c, w) { return ' style="stroke:' + c + '" stroke-width="' + w + '" fill="none" stroke-linecap="round" stroke-linejoin="round"'; };
  function rng(seed) { return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; }
  function svg(vb, cls, body) {
    return '<svg class="deco ' + (cls || '') + '" viewBox="' + vb + '" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  function at(x, y, rot, inner) { return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + r1(rot) + ')">' + inner + '</g>'; }

  // Satu kelopak sakura berlekuk di ujung, menghadap atas dari (0,0)
  function petalPath(r) {
    var w = r1(r * 0.54), y1 = r1(-r * 0.34), y2 = r1(-r * 0.88), n = r1(r * 0.16), yn = r1(-r * 0.8);
    return 'M0 0C-' + w + ' ' + y1 + ' -' + w + ' ' + y2 + ' -' + n + ' ' + r1(-r) +
      'L0 ' + yn + 'L' + n + ' ' + r1(-r) +
      'C' + w + ' ' + y2 + ' ' + w + ' ' + y1 + ' 0 0Z';
  }

  // Bunga sakura 5 kelopak di (x, y) berjari-jari r
  function blossom(x, y, r, rot, col) {
    var p = petalPath(r), g = '';
    for (var i = 0; i < 5; i++) {
      g += '<path d="' + p + '" transform="rotate(' + (i * 72) + ')"/>';
    }
    var c1 = col || K.petal, c2 = col === K.petal2 ? K.petal3 : K.petal2;
    var sr = r1(r * 0.24), sd = r1(r * 0.36);
    var st = '<circle r="' + sr + '"' + fill(K.star) + '/>';
    for (var j = 0; j < 5; j++) {
      var a = (j * 72 + 36) * Math.PI / 180;
      st += '<circle cx="' + r1(Math.cos(a) * sd) + '" cy="' + r1(Math.sin(a) * sd) + '" r="' + r1(r * 0.08) + '"' + fill(K.petal3) + '/>';
    }
    return at(x, y, rot || 0, '<g' + both(c1, c2, r1(Math.max(0.6, r * 0.09))) + '>' + g + '</g>' + st);
  }

  // Kuncup sakura kecil
  function bud(x, y, r, rot) {
    return at(x, y, rot || 0,
      '<path d="M0 0Q' + r1(r * 0.65) + ' ' + r1(-r * 0.55) + ' 0 ' + r1(-r * 1.4) + 'Q' + r1(-r * 0.65) + ' ' + r1(-r * 0.55) + ' 0 0Z"' + both(K.petal2, K.petal3, 0.7) + '/>' +
      '<path d="M-' + r1(r * 0.3) + ' ' + r1(-r * 0.2) + 'Q0 ' + r1(r * 0.2) + ' ' + r1(r * 0.3) + ' ' + r1(-r * 0.2) + '"' + line(K.stem, 1) + '/>');
  }

  // Daun kecil sakura
  function leaf(x, y, L, rot) {
    var w = r1(L * 0.36);
    return at(x, y, rot, '<path d="M0 0Q' + w + ' ' + r1(-L / 2) + ' 0 ' + r1(-L) + 'Q-' + w + ' ' + r1(-L / 2) + ' 0 0Z"' + both(K.leaf, K.stem, 0.7) + '/>');
  }

  /* Satu ranting sakura, pangkal di (0,0), tumbuh ke atas sepanjang len.
     o: { seed, scale, leaves (bool), bend } */
  function branch(len, o) {
    o = o || {};
    var k = o.bend == null ? len * 0.08 : o.bend;
    var s = o.scale || (len / 92);
    var P = [0, 0, k, -len * 0.35, -k * 0.7, -len * 0.7, k * 0.3, -len];
    var pt = function (t) {
      var u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]];
    };
    var out = '<path d="M0 0C' + P.slice(2).map(r1).join(' ') + '"' + line(K.branch, r1(2.1 * s)) + '/>';
    if (o.leaves !== false) {
      var p1 = pt(0.22), p2 = pt(0.56);
      out += leaf(p1[0], p1[1], 14 * s, -42) + leaf(p2[0], p2[1], 12 * s, 48);
    }
    var b1 = pt(0.45), b2 = pt(0.7), b3 = pt(0.92), b4 = pt(0.82);
    out += bud(b4[0] + 4 * s, b4[1], 4.2 * s, 32);
    out += blossom(b1[0] - 4 * s, b1[1], 7.4 * s, -15, K.petal);
    out += blossom(b2[0] + 4.5 * s, b2[1], 8.2 * s, 22, K.petal2);
    out += blossom(b3[0] - 1 * s, b3[1], 6.4 * s, 8, K.petal);
    return out;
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

  /* ---------- maskot: kelinci-bulat strawberry milk + bunga sakura di telinga ---------- */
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
        '<path d="M56.4 85.6q3.6 2.8 7.2 0q-3.6-2.4-7.2 0z" fill="#ff9ec2"/>',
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
      return '<g style="stroke:' + K.ink + '" stroke-width="2.5" stroke-linejoin="round">' +
        '<g' + fill(K.ear) + '><ellipse cx="40" cy="31" rx="12" ry="24" transform="rotate(-13 40 31)"/><ellipse cx="80" cy="31" rx="12" ry="24" transform="rotate(15 80 31)"/></g>' +
        '<path' + fill(K.fur) + ' d="M60 36C86 36 107 54 107 80C107 103 88 113 60 113C32 113 13 103 13 80C13 54 34 36 60 36Z"/>' +
        '<g' + fill(K.fur) + '><ellipse cx="44" cy="110.5" rx="8.5" ry="5.6"/><ellipse cx="76" cy="110.5" rx="8.5" ry="5.6"/></g></g>' +
        '<g' + fill(K.blush) + '><ellipse cx="40.6" cy="34" rx="5" ry="15" transform="rotate(-13 40 31)"/><ellipse cx="79.4" cy="34" rx="5" ry="15" transform="rotate(15 80 31)"/></g>' +
        '<path d="M27 61q5-12.5 17.5-15.5"' + line('#fff', 3.6) + ' opacity=".8"/><circle cx="50" cy="44" r="1.9" fill="#fff" opacity=".8"/>' +
        '<g class="mascot-sprig">' + leaf(91, 46, 13, 52) + blossom(88, 43, 10.5, 16, K.petal2) + '</g>' +
        '<g class="mascot-blush"' + fill(K.blush) + ' opacity=".9"><ellipse cx="30" cy="81.5" rx="8.6" ry="5.2"/><ellipse cx="90" cy="81.5" rx="8.6" ry="5.2"/></g>' +
        '<path d="M57.4 76.2h5.2l-2.6 3z"' + both(K.nose, K.nose, 1.6) + '/>';
    });
    return '<svg viewBox="0 0 120 120" class="mascot-svg m-' + m + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false">' +
      '<g class="mascot-body">' + body + '<g class="mascot-eyes">' + M.eyes + '</g>' + M.mouth + '</g>' + (M.extra || '') + '</svg>';
  }

  window.Deco = {
    sprig: function (cls) {
      return withCls(once('sprig', function () {
        return svg('0 0 34 100', '', at(17, 97, 2, branch(88, { seed: 5, scale: 0.96 })));
      }), cls);
    },
    bunch: function (cls) {
      return withCls(once('bunch', function () {
        var s = function (rot, len, bend) { return at(40, 76, rot, '<g transform="translate(0 24)">' + branch(len, { bend: bend, scale: len / 96 }) + '</g>'); };
        return svg('0 0 80 104', '', s(-24, 82, -5) + s(23, 80, 5) + s(-1, 92, 3) + at(40, 77, -4, BOW));
      }), cls);
    },
    divider: function (cls) {
      return withCls(once('divider', function () {
        var wave = function (x) { return 'M' + x + ' 12.5q4-3 8 0t8 0 8 0 8 0'; };
        return svg('0 0 200 24', '',
          '<path d="' + wave(10) + wave(158) + '"' + line(K.petal2, 1.6) + ' opacity=".7"/>' +
          '<path d="M52 12.5Q76 10 100 12Q124 14 148 12.5"' + line(K.branch, 1.6) + '/>' +
          leaf(74, 12, 10, -55) + leaf(126, 12, 10, 55) +
          blossom(64, 12, 5.2, -12, K.petal) + blossom(136, 12, 5.2, 18, K.petal) +
          blossom(100, 12, 7.6, 0, K.petal2));
      }), cls);
    },
    // kelopak sakura yang melayang pelan; posisinya tetap (seed), bukan acak tiap render
    petals: function (n) {
      n = n == null ? 10 : n;
      var R = rng(11), h = '';
      for (var i = 0; i < n; i++) {
        h += '<i style="--x:' + r1(((i + 0.15 + R() * 0.7) * 100) / n) + '%;--d:' + r1(18 + R() * 14) + 's;--w:-' + r1(R() * 30) +
          's;--s:' + r1(0.7 + R() * 0.6) + ';--sw:' + Math.round((18 + R() * 36) * (i % 2 ? -1 : 1)) + 'px;--o:' + r1(0.42 + R() * 0.3) + '"></i>';
      }
      return '<div class="petals" aria-hidden="true">' + h + '</div>';
    },
    mascot: mascot,
  };
})();
