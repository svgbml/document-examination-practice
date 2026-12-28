'use strict';
// Draws one part of a sheet of paper under one kind of light. No screen in here: it returns pixels, so test.js can look at them too.
// A sheet is { seed, traces, marks }. A trace is a written or pressed line: { lines, ink, w, press }.
//   ink: number in `inks`, or null for writing that only left an indentation; press: depth of the indentation.
// A mark is a damaged spot: { kind: 'abrasion' | 'chemical' | 'touch', x, y, rx, ry, k }.
const Sheet = (() => {
  const W = 1000, H = 700;
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
  function random(text) { // the same text always gives the same row of numbers
    let h = 1779033703;
    for (const c of String(text)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
    const next = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    next.between = (a, b) => a + (b - a) * next();
    next.pick = (list) => list[Math.floor(next() * list.length)];
    next.chance = (p) => next() < p;
    next.shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return next;
  }
  const dot = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ s; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function cloud(x, y, s) { // smooth noise from 0 to 1
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return (dot(i, j, s) * (1 - u) + dot(i + 1, j, s) * u) * (1 - v) + (dot(i, j + 1, s) * (1 - u) + dot(i + 1, j + 1, s) * u) * v;
  }

  // ---------- inks ----------
  // rgb: absorption in visible light. edge: wavelength (nm) where the ink becomes transparent; 9999 is an ink with carbon, which stays black.
  // glow: infrared luminescence compared with the paper: 1 is much brighter, 0 the same, -1 dark. All invented, no real brands.
  const infrared = (ink, nm) => 2.6 / (1 + Math.exp((nm - ink.edge) / 14));
  const LUMINESCENCE = 720; // nm: the camera sees everything above this wavelength

  // Lines to a map with the coverage (0 to 1) of every pixel, for the part of the sheet that is on screen.
  function trace(map, view, lines, w, k = 1) {
    const { w: pw, h: ph, x: vx, y: vy, s } = view, r = (w / 2) * s, soft = Math.max(0.7, 0.35 * s);
    for (const l of lines) for (let i = 0; i < l.length - 1; i++) {
      const ax = (l[i][0] - vx) * s, ay = (l[i][1] - vy) * s, dx = (l[i + 1][0] - vx) * s - ax, dy = (l[i + 1][1] - vy) * s - ay, d2 = dx * dx + dy * dy || 1e-9, m = r + soft;
      const x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - m)), x1 = Math.min(pw - 1, Math.ceil(Math.max(ax, ax + dx) + m)), y0 = Math.max(0, Math.floor(Math.min(ay, ay + dy) - m)), y1 = Math.min(ph - 1, Math.ceil(Math.max(ay, ay + dy) + m));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / d2, 0, 1), d = Math.hypot(x - ax - t * dx, y - ay - t * dy), c = clamp((r - d) / (2 * soft) + 0.5, 0, 1) * k, j = y * pw + x;
        if (c > map[j]) map[j] = c;
      }
    }
  }
  // A groove with sloping sides, wider than the line.
  function groove(map, view, lines, w, k) {
    const { w: pw, h: ph, x: vx, y: vy, s } = view, m = w * 1.1 * s;
    for (const l of lines) for (let i = 0; i < l.length - 1; i++) {
      const ax = (l[i][0] - vx) * s, ay = (l[i][1] - vy) * s, dx = (l[i + 1][0] - vx) * s - ax, dy = (l[i + 1][1] - vy) * s - ay, d2 = dx * dx + dy * dy || 1e-9;
      const x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - m)), x1 = Math.min(pw - 1, Math.ceil(Math.max(ax, ax + dx) + m)), y0 = Math.max(0, Math.floor(Math.min(ay, ay + dy) - m)), y1 = Math.min(ph - 1, Math.ceil(Math.max(ay, ay + dy) + m));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / d2, 0, 1), d = Math.hypot(x - ax - t * dx, y - ay - t * dy) / m, c = d < 1 ? (1 - d * d) ** 2 * k : 0, j = y * pw + x;
        if (c > map[j]) map[j] = c;
      }
    }
  }

  // light: white | infrared (nm) | luminescence | uv | side (angle in radians) | through | esda
  // view: { x, y, s, w, h }: top left corner in sheet units, pixels per unit and size in pixels.
  // print: optional map of the printed form with the same size, 0 to 255.
  function draw(sheet, inks, light, view, { nm = 850, angle = 0, print = null } = {}) {
    const { w, h, x: vx, y: vy, s } = view, n = w * h, data = new Uint8ClampedArray(n * 4), seed = Math.floor(random(sheet.seed)() * 1e9);
    const used = [...new Set(sheet.traces.map((t) => t.ink))].filter((i) => i !== null), cover = used.map(() => new Float32Array(n));
    const pressed = light === 'side' || light === 'esda', deep = pressed && new Float32Array(n), scuff = new Float32Array(n), stain = new Float32Array(n), touch = new Float32Array(n);
    for (const t of sheet.traces) {
      if (t.ink !== null && light !== 'esda') trace(cover[used.indexOf(t.ink)], view, t.lines, t.w, t.k ?? 1);
      if (pressed && t.press) groove(deep, view, t.lines, t.w, t.press);
    }
    for (const m of sheet.marks) {
      const map = { abrasion: scuff, chemical: stain, touch }[m.kind];
      for (let y = Math.max(0, Math.floor((m.y - m.ry * 1.4 - vy) * s)); y < Math.min(h, (m.y + m.ry * 1.4 - vy) * s); y++) for (let x = Math.max(0, Math.floor((m.x - m.rx * 1.4 - vx) * s)); x < Math.min(w, (m.x + m.rx * 1.4 - vx) * s); x++) {
        const px = x / s + vx, py = y / s + vy, d = Math.hypot((px - m.x) / m.rx, (py - m.y) / m.ry) + (cloud(px / 9, py / 9, seed + 7) - 0.5) * 0.45, c = clamp((1.05 - d) * 4, 0, 1) * m.k, j = y * w + x;
        if (c > map[j]) map[j] = c;
      }
    }
    // Height of the paper: grooves, rough spots and the grain itself.
    const height = pressed && new Float32Array(n);
    if (light === 'side') for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) { const px = x / s + vx, py = y / s + vy; height[j] = -deep[j] + 0.1 * cloud(px / 2.2, py / 2.2, seed) + 0.12 * cloud(px / 60, py / 60, seed + 3) + scuff[j] * 0.75 * cloud(px / 1.7, py / 2.6, seed + 5); }
    const cx = Math.cos(angle), cy = Math.sin(angle), step = Math.max(1, Math.round(s)), per = s / step;
    for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) {
      const px = x / s + vx, py = y / s + vy, ix = Math.floor(px * 1.6), iy = Math.floor(py * 1.6), grain = dot(ix, iy, seed) - 0.5, toner = print ? (print[j] / 255) * 2.4 : 0;
      let r, g, b;
      if (light === 'white') {
        let ar = toner, ag = toner, ab = toner;
        for (let i = 0; i < used.length; i++) { const c = cover[i][j]; if (c) { const a = inks[used[i]].rgb; ar += c * a[0]; ag += c * a[1]; ab += c * a[2]; } }
        const p = 0.955 + grain * 0.025 - scuff[j] * 0.03 * cloud(px / 3, py / 3, seed + 5), q = stain[j] * 0.025;
        r = p * Math.exp(-ar); g = (p - q * 0.4) * Math.exp(-ag); b = (p - 0.012 - q) * Math.exp(-ab);
      } else if (light === 'infrared') {
        let a = toner;
        for (let i = 0; i < used.length; i++) a += cover[i][j] * infrared(inks[used[i]], nm);
        r = g = b = (0.86 + grain * 0.03) * Math.exp(-a);
      } else if (light === 'luminescence') {
        let a = toner, add = 0;
        for (let i = 0; i < used.length; i++) { const c = cover[i][j]; if (c) { const k = inks[used[i]]; a += c * (infrared(k, LUMINESCENCE + 60) + Math.max(0, -k.glow) * 1.6); add += c * Math.max(0, k.glow) * 0.6; } }
        for (const o of used) if (inks[o].edge > 900) add *= 1 - 0.9 * cover[used.indexOf(o)][j]; // an opaque ink on top hides the glow below it
        r = g = b = (0.27 + grain * 0.07 + stain[j] * 0.05) * Math.exp(-a) + add * (1 + grain * 0.25);
      } else if (light === 'uv') {
        let a = toner;
        for (let i = 0; i < used.length; i++) { const k = inks[used[i]]; a += cover[i][j] * 0.75 * Math.max(k.rgb[0], k.rgb[2], k.uv ?? 0); }
        const p = (0.72 + grain * 0.06) * (1 - 0.35 * scuff[j]) * Math.exp(-a), q = stain[j];
        r = p * (0.36 + 0.5 * q); g = p * (0.52 + 0.42 * q); b = p * (1.12 - 0.42 * q);
      } else if (light === 'through') {
        let a = toner;
        for (let i = 0; i < used.length; i++) { const k = inks[used[i]].rgb; a += cover[i][j] * 0.6 * (k[0] + k[1] + k[2]) / 3; }
        const p = (0.6 + 0.17 * (cloud(px / 7, py / 7, seed + 1) - 0.5) + 0.12 * (cloud(px / 2.5, py / 2.5, seed + 2) - 0.5) + scuff[j] * 0.2) * Math.exp(-a);
        r = p * 1.12; g = p * 1.03; b = p * 0.86;
      } else if (light === 'side') {
        const X = clamp(x, step, w - 1 - step), Y = clamp(y, step, h - 1 - step), J = Y * w + X;
        const slope = ((height[J + step] - height[J - step]) * cx + (height[J + step * w] - height[J - step * w]) * cy) * per;
        let a = toner;
        for (let i = 0; i < used.length; i++) { const k = inks[used[i]].rgb; a += cover[i][j] * 0.7 * (k[0] + k[1] + k[2]) / 3; }
        const p = clamp(0.5 + slope * 0.85 + grain * 0.05, 0.04, 1) * Math.exp(-a);
        r = p * 1.06; g = p; b = p * 0.9;
      } else { // esda: grey film with toner in the grooves; touching and wear give dirt
        const speck = dot(Math.floor(px * 1.3), Math.floor(py * 1.3), seed + 9), dirt = cloud(px / 80, py / 45, seed + 4) * 0.1 + touch[j] * (0.16 + 0.22 * cloud(px / 3, py / 14, seed + 6));
        const d = deep[j] * (sheet.esda ?? 1), a = d * (1.7 + 0.8 * (speck - 0.5)) + dirt * (0.6 + 0.8 * speck) + (speck > 0.985 ? 0.35 : 0) + scuff[j] * 0.35 * speck + (print ? 0.12 * print[j] / 255 : 0);
        r = g = b = (0.86 + grain * 0.05) * Math.exp(-a);
      }
      const i = j * 4;
      data[i] = r * 255; data[i + 1] = g * 255; data[i + 2] = b * 255; data[i + 3] = 255;
    }
    return { w, h, data };
  }
  return { W, H, LUMINESCENCE, clamp, random, infrared, draw };
})();
globalThis.Sheet = Sheet;
