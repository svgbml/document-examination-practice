'use strict';
// Handwriting as lines: letters are drawn from our own points, and every invented writer has a slant, a size and letter shapes that vary a little.
const Hand = (() => {
  // x to the right, y up; the baseline is 0, small letters are 10 high and capitals 19. A point that is given twice makes a corner.
  const G = {
    0: [11, '6,19 1,14 1,5 6,0 11,5 11,14 6,19'], 1: [7, '1,14 5,19 5,19 5,0'], 2: [11, '1,15 5,19 10,16 9,10 1,0 1,0 11,0'], 3: [10, '1,17 6,19 9,15 4,10 4,10 9,6 6,0 0,2'],
    4: [11, '8,0 8,19 8,19 0,6 0,6 11,6'], 5: [11, '10,19 2,19 2,19 1,11 1,11 7,12 10,6 6,0 0,2'], 6: [10, '9,18 3,13 1,5 5,0 9,4 7,9 1,6'], 7: [10, '0,19 10,19 10,19 4,0', '3,10 9,10'],
    8: [10, '8,16 5,19 2,15 5,10 9,5 5,0 1,4 5,10 9,15 7,19'], 9: [10, '9,14 5,10 1,14 5,19 9,15 9,14 8,5 4,0'],
    ',': [4, '2,1 1,-4'], '.': [4, '2,0 2,1'], '-': [9, '1,8 8,8'], ':': [4, '2,2 2,3', '2,9 2,10'], '/': [8, '0,-2 8,20'], '€': [12, '11,17 6,19 2,13 2,6 6,0 11,2', '0,12 8,12', '0,8 7,8'],
    a: [10, '9,8 5,10 1,5 4,0 9,7 9,10 9,3 11,0'], b: [10, '1,19 1,0 1,0 1,6 6,10 9,5 5,0 1,2'], c: [8, '8,8 5,10 1,5 4,0 8,2'], d: [10, '9,7 5,10 1,5 4,0 9,5 9,19 9,19 9,3 11,0'], e: [9, '1,5 8,6 5,10 1,5 4,0 9,2'],
    f: [8, '8,17 5,19 3,14 3,-6', '0,9 7,9'], g: [10, '9,8 5,10 1,5 4,1 9,7 9,10 9,-4 5,-8 0,-5'], h: [10, '1,19 1,0 1,0 2,7 6,10 8,6 8,0'], i: [4, '1,10 1,2 3,0', '1.5,14 1.5,15'], j: [5, '3,10 3,-5 0,-8', '3,14 3,15'],
    k: [9, '1,19 1,0', '8,10 1,4 1,4 9,0'], l: [4, '1,19 1,2 3,0'], m: [15, '1,10 1,0 1,0 2,7 5,10 7,6 7,0 7,0 8,7 11,10 13,6 13,0'], n: [10, '1,10 1,0 1,0 2,7 6,10 8,6 8,0'], o: [10, '5,10 1,5 5,0 9,5 5,10'],
    p: [10, '1,10 1,-8 1,-8 1,6 6,10 9,5 5,0 1,2'], r: [7, '1,10 1,0 1,0 2,7 7,10'], s: [8, '7,9 3,10 2,7 6,4 5,0 0,1'], t: [7, '3,16 3,2 6,0', '0,11 7,11'], u: [10, '1,10 1,3 4,0 8,5 8,10 8,10 8,2 10,0'], v: [9, '0,10 4,0 4,0 8,10'],
    w: [13, '0,10 3,0 3,0 6,9 6,9 9,0 9,0 12,10'], x: [9, '0,10 8,0', '8,10 0,0'], y: [9, '0,10 4,1', '8,10 3,-8'], z: [9, '1,10 8,10 8,10 0,0 0,0 9,0'],
    C: [12, '11,16 7,19 1,13 1,5 6,0 11,3'], A: [13, '0,0 7,19 7,19 12,0', '3,7 11,7'], B: [12, '1,19 1,0', '1,19 9,16 1,10 1,10 11,6 1,0'], D: [13, '1,19 1,0', '0,19 9,17 12,9 8,1 0,0'], F: [11, '1,19 1,0', '0,19 11,19', '1,10 9,10'], H: [13, '1,19 1,0', '11,19 11,0', '1,10 11,10'],
    J: [10, '3,19 9,19 9,19 8,3 4,0 0,4'], K: [12, '1,19 1,0', '11,19 1,8 1,8 12,0'], L: [10, '1,19 1,0 1,0 10,0'], M: [16, '1,0 2,19 2,19 8,5 8,5 14,19 14,19 15,0'], P: [11, '1,19 1,0', '1,19 10,17 8,10 1,9'], R: [12, '1,19 1,0', '1,19 10,17 8,10 1,9 1,9 11,0'],
    S: [11, '10,17 5,19 2,14 8,9 9,3 4,0 0,3'], T: [12, '6,19 6,0', '0,19 12,19'], V: [12, '0,19 6,0 6,0 12,19'], W: [17, '0,19 4,0 4,0 8,14 8,14 12,0 12,0 17,19'],
  };
  const GLYPHS = Object.fromEntries(Object.entries(G).map(([c, [w, ...s]]) => [c, { w, lines: s.map((l) => l.split(' ').map((p) => p.split(',').map(Number))) }]));

  function smooth(p) { // a flowing line through the points
    const out = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b, c, d] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
      if (b[0] === c[0] && b[1] === c[1]) continue;
      const n = 6;
      for (let k = 1; k <= n; k++) { const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([f(0), f(1)]); }
    }
    return out;
  }
  // The habits of one writer: these stay the same in everything that this writer writes.
  function writer(rnd) {
    const own = {};
    for (const [c, g] of Object.entries(GLYPHS)) own[c] = { w: g.w * rnd.between(0.93, 1.07), lines: g.lines.map((l) => { let last = null; return l.map((p, i) => { if (i && p[0] === l[i - 1][0] && p[1] === l[i - 1][1]) return last; return (last = [p[0] + rnd.between(-0.7, 0.7), p[1] + rnd.between(-0.7, 0.7)]); }); }) };
    return { slant: rnd.between(-0.05, 0.38), wide: rnd.between(0.88, 1.12), gap: rnd.between(2.6, 4.6), own };
  }
  // Text to lines in document units. Writing the same text twice never gives exactly the same lines.
  // Returns one entry per character, so that a digit can be added or replaced: { c, lines, x0, x1 }.
  function write(w, text, x, y, size, rnd) {
    const k = size / 19, out = [], tilt = rnd.between(-0.012, 0.012), start = x;
    for (const c of text) {
      if (c === ' ') { x += 9 * k * rnd.between(0.85, 1.25); continue; }
      const g = w.own[c];
      if (!g) throw new Error(`No letter ${c}`);
      const h = rnd.between(0.94, 1.07), up = rnd.between(-0.7, 0.7);
      const lines = g.lines.map((l) => { let last = null; return smooth(l.map((p, i) => { if (i && p === l[i - 1]) return last; return (last = [p[0] + rnd.between(-0.4, 0.4), p[1] + rnd.between(-0.4, 0.4)]); })).map(([a, b]) => [x + (a * w.wide + b * w.slant) * k, y - (b * h + up) * k + (x - start) * tilt]); });
      const to = x + g.w * w.wide * k;
      out.push({ c, lines, x0: x, x1: to });
      x = to + w.gap * k * rnd.between(0.8, 1.2);
    }
    return out;
  }
  return { writer, write, has: (c) => c in GLYPHS };
})();
globalThis.Hand = Hand;
