// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'hand', 'sheet', 'exercise', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const many = (mode, n = 900) => Array.from({ length: n }, (_, i) => Exercise.build(`${mode}${1 + (i % 3)}-${String(i).padStart(4, '0')}`));

// The mean brightness (0 to 1) along lines on the sheet, and of the paper just next to them.
function along(ex, light, lines, options = {}) {
  const p = lines.flat(), x = Math.min(...p.map((q) => q[0])) - 30, y = Math.min(...p.map((q) => q[1])) - 30, w = Math.ceil(Math.max(...p.map((q) => q[0])) + 30 - x), h = Math.ceil(Math.max(...p.map((q) => q[1])) + 30 - y);
  const d = Sheet.draw(ex.sheet, ex.inks, light, { x, y, s: 1, w, h }, options).data, at = (a, b) => { const i = (Math.round(b) * w + Math.round(a)) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 765; };
  const mean = (l) => l.reduce((s, v) => s + v, 0) / l.length, edge = [];
  for (let a = 2; a < w - 2; a += 3) edge.push(at(a, 4), at(a, h - 5));
  return { line: mean(p.map((q) => at(q[0] - x, q[1] - y))), paper: mean(edge) };
}
const contrast = (...a) => { const c = along(...a); return c.line / c.paper; };

test('codes, and the same code gives the same exercise', () => {
  assert.equal(Exercise.parse(' i2 4821 ').code, 'I2-4821');
  for (const bad of ['I4-0001', 'X1-0001', 'I1-001', '']) assert.equal(Exercise.parse(bad), null);
  for (const c of ['I3-0007', 'P3-0008', 'W3-0009']) assert.deepEqual(Exercise.build(c), Exercise.build(c));
});

test('every letter that an exercise needs can be written, and stays on the sheet', () => {
  for (const m of 'IPW') for (const e of many(m, 600)) for (const tr of e.sheet.traces) for (const [x, y] of tr.lines.flat()) assert.ok(x > 40 && x < 960 && y > 20 && y < 690, `${e.code}: ${x}, ${y}`);
});

test('inks: the other ink can be seen in the light that the answer names, the same ink nowhere', () => {
  const list = many('I', 240), kinds = new Set(list.map((e) => e.how));
  assert.deepEqual([...kinds].sort(), ['colour', 'infrared', 'luminescence', 'none']);
  const lights = [['white'], ['luminescence'], ['uv'], ...[640, 680, 720, 760, 800, 840, 880, 920].map((nm) => ['infrared', { nm }])];
  for (const e of list.slice(0, 90)) {
    const inks = e.inks.map((_, k) => ({ ...e, sheet: { ...e.sheet, traces: e.sheet.traces.filter((x) => x.ink === k).slice(0, 3).map((x) => ({ ...x, k: 1 })) } }));
    if (e.how === 'none') { assert.equal(e.inks.length, 1); assert.equal(e.odd.size, 0); continue; }
    const seen = (l) => Math.abs(contrast(inks[0], l[0], inks[0].sheet.traces[0].lines, l[1]) - contrast(inks[1], l[0], inks[1].sheet.traces[0].lines, l[1]));
    const best = { colour: () => 1, infrared: () => Math.max(...lights.slice(3).map(seen)), luminescence: () => seen(lights[1]) }[e.how]();
    assert.ok(best > 0.25, `${e.code} ${e.how}: ${best}`);
    if (e.how === 'luminescence') assert.ok(Math.max(seen(lights[0]), ...lights.slice(3).map(seen)) < 0.12, e.code);
    if (e.how === 'colour') assert.ok(Exercise.differ(...e.inks).colour);
  }
});

test('indentations: invisible in white light, readable in side light or on the ESDA image', () => {
  const list = many('P', 300);
  assert.ok(list.some((e) => e.wet) && list.some((e) => e.truth === -1) && list.some((e) => e.truth >= 0));
  for (const e of list.slice(0, 60)) {
    const l = e.sheet.traces[0].lines, only = { ...e, sheet: { ...e.sheet, traces: [e.sheet.traces[0]], marks: [] } };
    assert.ok(Math.abs(contrast(only, 'white', l) - 1) < 0.02, e.code);
    if (e.wet) assert.ok(contrast(only, 'esda', l) > 0.93 && e.sheet.traces[0].press > 0.7, e.code); else assert.ok(contrast(only, 'esda', l) < 0.75, `${e.code}: ${contrast(only, 'esda', l)}`);
  }
});

test('indentations: only the right note fits', () => {
  const off = (a, b) => { // mean distance from the points of a note to the grooves
    const q = b.flat(), p = a.flat(); return p.reduce((s, [x, y]) => s + Math.min(...q.map(([u, v]) => Math.hypot(x - u, y - v))), 0) / p.length;
  };
  for (const e of many('P', 60)) e.notes.forEach((n, i) => { const d = off(n, e.sheet.traces[0].lines); if (i === e.truth) assert.equal(d, 0); else assert.ok(d > 1.1, `${e.code} note ${i}: ${d}`); });
});

test('alterations: every kind appears and leaves the signs that the explanation names', () => {
  const list = many('W', 900), of = (k) => list.filter((e) => e.kind === k).slice(0, 25), K = Exercise.KINDS;
  for (const k of [...K, null]) assert.ok(of(k).length > 10, String(k));
  for (const e of list.filter((x) => x.kind)) assert.notEqual(e.original, e.now, e.code);
  const last = (e, k) => e.sheet.traces.filter((x) => x.ink === k).at(-1).lines;
  for (const e of [...of('addition'), ...of('overwriting')]) { // the two inks can be told apart
    const alone = (k) => ({ ...e, sheet: { ...e.sheet, traces: e.sheet.traces.filter((x) => x.ink === k).slice(0, 1) } }), see = (l, o) => Math.abs(contrast(alone(0), l, alone(0).sheet.traces[0].lines, o) - contrast(alone(1), l, alone(1).sheet.traces[0].lines, o));
    assert.ok(Math.max(see('luminescence'), ...[700, 740, 780, 820].map((nm) => see('infrared', { nm }))) > 0.25, e.code);
  }
  for (const k of ['abrasion', 'chemical']) for (const e of of(k)) { // remains of the old ink glow; only scraping makes the paper thinner
    const only = { ...e, sheet: { ...e.sheet, traces: e.sheet.traces.filter((x) => x.ink === 2) } };
    assert.ok(contrast(only, 'luminescence', last(e, 2)) > 1.5, e.code);
    const bare = { ...e, sheet: { ...e.sheet, traces: [] } }, m = e.sheet.marks[0];
    const mid = (light) => { const d = Sheet.draw(bare.sheet, e.inks, light, { x: m.x - 20, y: m.y - 8, s: 1, w: 40, h: 16 }).data, f = Sheet.draw({ ...bare.sheet, marks: [] }, e.inks, light, { x: m.x - 20, y: m.y - 8, s: 1, w: 40, h: 16 }).data, sum = (a, c) => a.reduce((s, v, i) => (i % 4 === c ? s + v : s), 0); return [sum(d, 0) / sum(f, 0), sum(d, 2) / sum(f, 2)]; };
    assert.equal(mid('through')[0] > 1.05, k === 'abrasion', e.code);
    assert.equal(mid('uv')[0] > 1.2, k === 'chemical', e.code);
  }
  for (const e of of('obliteration')) { // readable: at some wavelength the scribble is gone and the text is not
    const text = { ...e, sheet: { ...e.sheet, traces: e.sheet.traces.filter((x) => x.ink === 0) } }, over = { ...e, sheet: { ...e.sheet, traces: e.sheet.traces.filter((x) => x.ink === 1) } };
    const best = Math.max(...[720, 760, 780, 800, 840, 900, 1000].map((nm) => contrast(over, 'infrared', last(e, 1), { nm }) - contrast(text, 'infrared', text.sheet.traces[0].lines, { nm })));
    assert.equal(best > 0.5, e.readable, `${e.code}: ${best}`);
  }
});

test('scores', () => {
  assert.deepEqual(Exercise.scoreText('€ 3794,78', '3794.78'), { good: 6, total: 6, right: true });
  assert.deepEqual(Exercise.scoreText('code 123456', '123956'), { good: 5, total: 6, right: false });
  assert.ok(Exercise.scoreText('12-HKP-3', '12 hkp 3').right);
  assert.ok(!Exercise.scoreText('123,00', '1123,00').right);
  const e = many('I', 60).find((x) => x.odd.size === 2);
  assert.ok(Exercise.scoreLines(e, new Set(e.odd)).right && !Exercise.scoreLines(e, new Set()).right);
});

test('every answer and every view has a text', () => {
  const E = Exercise, keys = [...E.KINDS.flatMap((k) => ['k_' + k, 'why_' + k, 'from_' + k]), ...E.FIELDS.map((f) => 'form_' + f), ...['white', 'infrared', 'luminescence', 'uv', 'side', 'through', 'esda'].flatMap((v) => ['view_' + v, 'about_' + v]), ...['colour', 'infrared', 'luminescence', 'none'].map((h) => 'how_' + h)];
  for (const k of keys) assert.ok(TEXT.nl[k], k);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html') + ['files', 'hint'].map((id) => ` id="${id}"`).join(''); // this tool opens no files, so it leaves those two out
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
