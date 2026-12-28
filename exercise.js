'use strict';
// Turns a code such as I2-4821 into an exercise and scores the answers. No screen in here.
// I = compare inks, P = read indentations, W = find alterations; then the level (1 to 3) and a number of four digits.
const Exercise = (() => {
  const { random } = Sheet;
  const LETTERS = 'IPW';
  function parse(text) {
    const m = /^\s*([IPW])\s*([1-3])\s*-?\s*(\d{4})\s*$/i.exec(text);
    return m && { mode: m[1].toUpperCase(), level: Number(m[2]), code: `${m[1].toUpperCase()}${m[2]}-${m[3]}` };
  }
  const newCode = (mode, level) => `${mode}${level}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;

  // ---------- inks ----------
  const BLUE = [1.9, 1.25, 0.32], BLACK = [2.0, 2.0, 1.85];
  // Two inks count as different only when a view shows it clearly: see visible() below.
  function ink(rnd, colour, own = {}) {
    const base = colour === 'blue' ? BLUE : BLACK;
    return { rgb: base.map((x) => x * rnd.between(0.97, 1.03)), edge: rnd.between(700, 730), glow: 0, ...own };
  }
  // A pair that differs in one way: in colour, in the infrared or only in luminescence.
  function pair(rnd, how) {
    const colour = rnd.pick(['blue', 'black']);
    if (how === 'colour') { const a = ink(rnd, 'blue', { edge: 710 }); return [a, { ...a, rgb: rnd.pick([[1.5, 1.75, 0.35], [2.0, 0.85, 0.5]]), edge: 780 }]; }
    if (how === 'infrared') { const low = rnd.between(690, 740), a = ink(rnd, colour, { edge: low }), b = { ...a, edge: rnd.chance(0.35) ? 9999 : low + rnd.between(90, 150) }; return rnd.chance(0.5) ? [a, b] : [b, a]; }
    const a = ink(rnd, colour, { edge: rnd.between(690, 720), glow: 1 }), b = { ...a, glow: rnd.pick([-1, 0]) };
    return rnd.chance(0.5) ? [a, b] : [b, a];
  }
  const differ = (a, b) => ({ colour: a.rgb.reduce((s, x, i) => s + Math.abs(x - b.rgb[i]), 0) > 0.6, infrared: Math.abs(Math.min(a.edge, 1100) - Math.min(b.edge, 1100)) > 60, luminescence: Math.abs(a.glow - b.glow) > 0.6 });

  // ---------- paper with a form ----------
  // form: { title, rows: [{ label, y }], lines } in sheet units; the screen draws it in a normal typeface.
  const FIRST = ['Jan', 'Anna', 'Karel', 'Marit', 'Pieter', 'Sanne', 'Bram', 'Femke', 'Hanna', 'Daan', 'Lotte', 'Wim'], LAST = ['Bakker', 'de Wit', 'Dekker', 'Jansen', 'Kuiper', 'Meijer', 'Smit', 'Visser', 'Hendriks', 'van Dam'], TOWN = ['Breda', 'Tilburg', 'Delft', 'Leiden', 'Almelo', 'Weert'];
  const money = (rnd, lo, hi) => `${Math.floor(rnd.between(lo, hi))},${rnd.pick(['00', '50', '25', '75'])}`;
  const date = (rnd) => `${1 + Math.floor(rnd() * 28)}-${1 + Math.floor(rnd() * 12)}-2026`;
  const name = (rnd) => `${rnd.pick(FIRST)} ${rnd.pick(LAST)}`;
  const lines = (chars) => chars.flatMap((c) => c.lines);

  function inks(code, level, rnd) {
    const how = rnd.chance(0.27) ? 'none' : level === 1 ? rnd.pick(['colour', 'infrared', 'infrared']) : level === 2 ? rnd.pick(['infrared', 'luminescence']) : rnd.pick(['luminescence', 'luminescence', 'infrared']);
    const list = how === 'none' ? [ink(rnd, rnd.pick(['blue', 'black']), { glow: rnd.pick([-1, 0, 1]), edge: rnd.pick([700, 760, 820]) })] : pair(rnd, how), n = 6;
    const wanted = how === 'none' ? 0 : rnd.pick(level === 1 ? [1, 1, 2] : [1, 2, 3]), odd = new Set(rnd.shuffle([1, 2, 3, 4, 5]).slice(0, wanted));
    const w = Hand.writer(rnd), traces = [], rows = [], goods = rnd.shuffle(['Papier', 'Koffie', 'Benzine', 'Postzegels', 'Schroeven', 'Verf', 'Lampen', 'Bloemen', 'Sleutels', 'Tape']);
    const words = goods.filter((x) => [...x].every(Hand.has));
    for (let i = 0; i < n; i++) {
      const y = 205 + i * 78, k = odd.has(i) ? 1 : 0;
      // The pressure differs per line: a darker line is not another ink.
      const thick = rnd.between(2.5, 3.3), dark = level === 1 ? rnd.between(0.92, 1) : rnd.between(0.74, 1);
      for (const [text, x] of [[date(rnd), 105], [words[i], 385], [`${money(rnd, 4, 95)}`, 760]]) traces.push({ lines: lines(Hand.write(w, text, x, y, 33, rnd)), ink: k, w: thick, k: dark, press: 0.5 });
      rows.push({ y: y + 14, n: i + 1 });
    }
    return { sheet: { seed: code, traces, marks: [] }, inks: list, form: { title: 'cashbook', columns: [[105, 'date'], [385, 'what'], [760, 'amount']], rows }, how, odd, truth: how === 'none' ? 'alike' : 'different', views: ['white', 'infrared', 'luminescence', 'uv'] };
  }

  // ---------- indentations ----------
  const NOTES = [(r) => ['Bel', `06-${digits(r, 8)}`], (r) => ['Kluis', `code ${digits(r, 6)}`], (r) => ['Kenteken', `${digits(r, 2)}-${r.pick(['HKP', 'RTB', 'SPL', 'TKR'])}-${1 + Math.floor(r() * 9)}`], (r) => ['Rekening', `€ ${digits(r, 4)},${digits(r, 2)}`]];
  const digits = (r, n) => Array.from({ length: n }, (_, i) => Math.floor(r() * (i ? 10 : 9)) + (i ? 0 : 1)).join('');
  // A note: the same lines on the note itself and as grooves in the sheet below it.
  function note(rnd, w, text, x, y) { return text.map((s, i) => Hand.write(w, s, x + i * 14, y + i * 105, 56, rnd)); }
  function indentations(code, level, rnd) {
    const w = Hand.writer(rnd), kind = Math.floor(rnd() * NOTES.length), text = NOTES[kind](rnd), x = rnd.between(130, 300), y = rnd.between(210, 400);
    const main = note(rnd, w, text, x, y), wet = level > 1 && rnd.chance(0.2);
    const press = wet ? 0.8 : [0.95, 0.5, 0.3][level - 1], traces = [{ lines: lines(main.flat()), ink: null, w: 4, press }], marks = [], list = [];
    if (level > 1) { // writing on the sheet itself, and in level 3 weak grooves of an older note
      list.push(ink(rnd, 'blue'));
      const own = Hand.writer(rnd);
      [`Lijst ${date(rnd)}`, name(rnd)].forEach((s, i) => traces.push({ lines: lines(Hand.write(own, s, rnd.between(80, 330), y + (i ? 190 : -90) + rnd.between(-12, 12), 36, rnd)), ink: 0, w: 3, press: 0.3 }));
    }
    if (level === 3) traces.push({ lines: lines(note(rnd, w, NOTES[(kind + 1) % NOTES.length](rnd), x + rnd.between(60, 150), y + rnd.between(35, 60)).flat()), ink: null, w: 4, press: 0.13 });
    for (let i = 0; i < level * 2; i++) marks.push({ kind: 'touch', x: rnd.between(60, 940), y: rnd.between(60, 640), rx: rnd.between(28, 44), ry: rnd.between(38, 60), k: rnd.between(0.4, 1) });
    // Four notes: the real one, the same text written again, and other texts. In some exercises the real one is missing.
    const present = !rnd.chance(0.3), again = () => note(rnd, w, text, x + rnd.between(-2, 2), y + rnd.between(-2, 2));
    const near = () => { const t = [...text], s = [...t[1]], at = s.map((c, i) => (/\d/.test(c) ? i : -1)).filter((i) => i >= 0), i = at[Math.floor(rnd() * at.length)]; s[i] = String((Number(s[i]) + 1 + Math.floor(rnd() * 8)) % 10); return note(rnd, w, [t[0], s.join('')], x + rnd.between(-2, 2), y + rnd.between(-2, 2)); };
    const cards = rnd.shuffle([{ real: present, chars: present ? main : again() }, { chars: again() }, { chars: near() }, { chars: level === 1 ? note(rnd, Hand.writer(rnd), text, x, y) : near() }]);
    return { sheet: { seed: code, traces, marks, esda: wet ? 0 : 1 }, inks: list, form: null, wet, answer: text[1], notes: cards.map((c) => lines(c.chars.flat())), truth: present ? cards.findIndex((c) => c.real) : -1, views: ['white', 'side', 'esda'] };
  }

  // ---------- alterations ----------
  const KINDS = ['addition', 'overwriting', 'abrasion', 'chemical', 'obliteration'];
  // Which digit can be turned into which by adding strokes. The lines use the grid of hand.js.
  const OVER = { 1: { 4: ['5,19 -4,6 -4,6 7,6'], 7: ['-4,18 5,19', '1,10 8,10'], 9: ['5,13 0,10 -3,14 1,19 5,18'] }, 3: { 8: ['5,10 1,14 5,19', '4,10 0,5 5,0'] }, 5: { 6: ['1,11 0,5 4,0'] }, 0: { 9: ['10,14 11,8 9,-3'], 6: ['8,20 3,17 1,11'] }, 6: { 8: ['3,13 4,19 9,17 7,9'] } };
  const FIELDS = ['date', 'name', 'item', 'amount', 'paid'];
  function alterations(code, level, rnd) {
    const w = Hand.writer(rnd), none = rnd.chance(0.18), kind = none ? null : rnd.pick(KINDS), size = 38, X = 330, yOf = (i) => 225 + i * 88;
    const title = rnd.pick(['receipt', 'loan', 'invoice']), colour = rnd.pick(['blue', 'black']);
    // 0 is the ink of the document, 1 the ink of the alteration.
    const same = level === 3 && rnd.chance(0.5), a = ink(rnd, colour, { edge: rnd.between(690, 730), glow: same ? 1 : rnd.pick([0, 1]) });
    let b = same ? { ...a, glow: rnd.pick([-1, 0]) } : { ...a, edge: a.edge + rnd.between(95, 150), glow: -1 };
    const values = { date: date(rnd), name: name(rnd), item: rnd.pick(['Fiets', 'Laptop', 'Reparatie dak', 'Huur schuur', 'Piano']), amount: money(rnd, 110, 890), paid: rnd.pick(['Contant', 'Bank']) };
    const chars = {}, traces = [], marks = [], put = (list, k, more = {}) => traces.push({ lines: lines(list), ink: k, w: 3.1, press: 0.45, ...more });
    const line = (f, text, x = X, lower = 0) => Hand.write(w, text, x, yOf(FIELDS.indexOf(f)) + lower, size, rnd);
    let field = null, original = null, now = null, readable = true, inksLeft = null;
    if (kind === 'addition') { // a digit in front of the amount
      field = 'amount'; original = values.amount; const d = String(1 + Math.floor(rnd() * 9));
      now = d + original; chars.amount = line('amount', original, X + 27); const front = line('amount', d, X + 2);
      put(front, 1); put(chars.amount, 0);
    } else if (kind === 'overwriting') {
      field = rnd.pick(['amount', 'amount', 'date']);
      const from = rnd.pick(Object.keys(OVER)), to = rnd.pick(Object.keys(OVER[from]));
      original = field === 'amount' ? `${from === '0' ? '2' : from}${from === '0' ? 0 : Math.floor(rnd() * 10)}${Math.floor(rnd() * 10)},${rnd.pick(['00', '50'])}` : `1${from}-${1 + Math.floor(rnd() * 9)}-2026`;
      const at = field === 'amount' ? (from === '0' ? 1 : 0) : 1;
      now = original.slice(0, at) + to + original.slice(at + 1);
      chars[field] = line(field, original); put(chars[field], 0);
      const c = chars[field][at], k = size / 19, y0 = yOf(FIELDS.indexOf(field));
      const extra = OVER[from][to].map((l) => l.split(' ').map((p) => p.split(',').map(Number)).map(([p, q]) => [c.x0 + (p * w.wide + q * w.slant) * k, y0 - q * k]));
      traces.push({ lines: extra, ink: 1, w: 3.3, press: 0.5 });
    } else if (kind === 'abrasion' || kind === 'chemical') { // taken away, and something else written over it
      field = rnd.pick(['amount', 'amount', 'name', 'date']);
      original = values[field]; do now = { amount: () => money(rnd, 910, 2900), name: () => name(rnd), date: () => date(rnd) }[field](); while (now === original);
      const old = line(field, original); chars[field] = line(field, now, X + rnd.between(5, 12), rnd.pick([-7, 6]));
      const left = [0.2, 0.13, 0.08][level - 1];
      // What is left of the old ink: a little colour, and more luminescence. Erasing does not flatten the groove.
      inksLeft = { rgb: a.rgb.map((x) => x * left * (kind === 'chemical' ? 0.6 : 1)), edge: 600, glow: 0.62, uv: kind === 'chemical' ? 1.1 : 0 };
      traces.push({ lines: lines(old), ink: 2, w: 3.1, press: 0.5 }); put(chars[field], 1);
      const x1 = old.at(-1).x1, y = yOf(FIELDS.indexOf(field)) - 13;
      marks.push({ kind, x: (X + x1) / 2, y, rx: (x1 - X) / 2 + 22, ry: 34, k: [1, 0.75, 0.5][level - 1] });
    } else if (kind === 'obliteration') { // scribbled over; ink with carbon keeps the secret
      field = rnd.pick(['name', 'amount', 'item']); original = values[field]; now = null; readable = !rnd.chance(level === 1 ? 0.15 : 0.35);
      const opaque = !readable, y = yOf(FIELDS.indexOf(field));
      // The writing below has to stay dark where the scribble is already transparent, or shine through it.
      Object.assign(a, { edge: 820, glow: 0 }); b = { ...a, edge: opaque ? 9999 : 715, glow: 0, rgb: a.rgb.map((x) => x * 1.15) };
      chars[field] = line(field, original); put(chars[field], 0, { press: 0.2 });
      const x1 = chars[field].at(-1).x1 + 8;
      for (let k = 0; k < 3; k++) { const l = []; for (let x = X - 8, i = 0; x < x1; x += 4.2, i++) l.push([x + rnd.between(-2, 2), y + (i % 2 ? 9 : -36) + rnd.between(-3, 3)]); traces.push({ lines: [l], ink: 1, w: 4.6, press: 0.55 }); }
    }
    for (const f of FIELDS) if (!chars[f]) { chars[f] = line(f, values[f]); put(chars[f], 0); }
    // Things that look odd but are normal: a line pressed harder and a greasy spot.
    if (level > 1) { const f = rnd.pick(FIELDS.filter((x) => x !== field)), t = traces.find((x) => x.lines[0] === chars[f][0].lines[0]); t.w = 3.7; }
    traces.sort((p, q) => (p.ink ?? 0) - (q.ink ?? 0));
    const erased = kind === 'abrasion' || kind === 'chemical';
    return { sheet: { seed: code, traces, marks }, inks: [a, b, ...(erased ? [inksLeft] : [])], form: { title, fields: FIELDS.map((f, i) => ({ f, y: yOf(i) })) }, kind, field, original, now, readable, truth: field ?? 'none', views: ['white', 'side', 'through', 'infrared', 'luminescence', 'uv'] };
  }

  const build = (code) => { const p = parse(code); return { ...p, ...{ I: inks, P: indentations, W: alterations }[p.mode](p.code, p.level, random(`exercise ${p.code}`)) }; };

  // ---------- scores ----------
  const plain = (s) => String(s ?? '').toUpperCase().replace(/CODE|TEL|€/g, '').replace(/[^A-Z0-9]/g, '');
  // How many characters are right, in order; capitals, spaces, dots and dashes do not count.
  function scoreText(answer, given) {
    const a = plain(answer), b = plain(given); let good = 0;
    for (let i = 0; i < a.length; i++) if (a[i] === b[i]) good++;
    return { good: b.length > a.length ? Math.max(0, good - (b.length - a.length)) : good, total: a.length, right: a === b };
  }
  const scoreLines = (ex, chosen) => { const missed = [...ex.odd].filter((i) => !chosen.has(i)), extra = [...chosen].filter((i) => !ex.odd.has(i)); return { missed, extra, right: !missed.length && !extra.length }; };
  const scoreNote = (ex, i) => ex.truth === i;
  return { LETTERS, KINDS, FIELDS, OVER, parse, newCode, build, differ, plain, scoreText, scoreLines, scoreNote };
})();
globalThis.Exercise = Exercise;
