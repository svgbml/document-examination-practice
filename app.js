'use strict';
// The screen. kit.js supplies $, el, t, num, recall, remember and start.
const { W, H } = Sheet;
let mode = recall('mode', 'I'), level = recall('level', 1), ex = null, a = null, message = null; // a: the answers so far
let view = 'white', nm = 640, side = 45, over = null; // over: the note that lies on the sheet

// ---------- exercises ----------
function open(code) {
  ({ mode, level } = Exercise.parse(code));
  remember('mode', mode); remember('level', level);
  ex = Exercise.build(code);
  a = { step: 0, lines: new Set(), text: '' };
  view = 'white'; nm = 640; side = 45; over = null; message = null;
  look.zoom = 1; look.x = W / 2; look.y = H / 2;
  render();
}
function record(what, right) {
  const all = recall('results', {}), r = (all[what] ??= [0, 0]);
  r[0]++; if (right) r[1]++;
  remember('results', all);
}

// ---------- the sheet ----------
const field = $('field'), pen = field.getContext('2d');
const look = {
  zoom: 1, x: W / 2, y: H / 2, // the point of the sheet in the middle
  to(zoom, at = { x: this.x, y: this.y }) { const k = this.zoom / (this.zoom = Sheet.clamp(zoom, 1, 6)); this.x = at.x + (this.x - at.x) * k; this.y = at.y + (this.y - at.y) * k; this.keep(); paint(true); },
  keep() { const m = W / 2 / this.zoom, n = H / 2 / this.zoom; this.x = Sheet.clamp(this.x, m, W - m); this.y = Sheet.clamp(this.y, n, H - n); },
};
// The printed part of the form, in the same black as a laser printer: it stays black in infrared.
function printed(g, part) {
  if (!ex.form) return null;
  g.setTransform(part.s, 0, 0, part.s, -part.x * part.s, -part.y * part.s);
  g.fillStyle = '#000';
  const f = ex.form, up = f.columns ? 78 : 105, font = (size, bold = '') => { g.font = `${bold} ${size}px "Franklin Gothic Medium","Arial Narrow",Arial,sans-serif`; };
  font(40, 'bold'); g.fillText(t('form_' + f.title), 100, up);
  font(18); g.fillText(t('formNo', { n: ex.code.slice(3) }), 100, up + 30);
  if (f.columns) { font(20); for (const [x, k] of f.columns) g.fillText(t('form_' + k), x, 146); g.fillRect(60, 155, 880, 1.6); for (const r of f.rows) { g.fillRect(60, r.y, 880, 0.9); g.fillText(String(r.n), 64, r.y - 10); } } else for (const r of f.fields) { font(20); g.fillText(t('form_' + r.f), 100, r.y); g.fillRect(320, r.y + 12, 570, 0.9); }
  const px = g.getImageData(0, 0, part.w, part.h).data, map = new Uint8Array(part.w * part.h);
  for (let i = 0; i < map.length; i++) map[i] = px[i * 4 + 3];
  return map;
}
let settle = 0, frame = 0, wantRough = false;
// While something moves the picture is coarse; it becomes sharp as soon as it stands still.
function paint(moving = false) {
  wantRough = moving;
  if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(wantRough); });
  clearTimeout(settle);
  if (moving) settle = setTimeout(() => paint(), 160);
}
function draw(rough) {
  if (!ex || !field.clientWidth) return;
  const want = field.clientWidth * devicePixelRatio, w = Math.round(Math.min(rough ? 460 : 1500, want)), h = Math.round((w * H) / W), s = (w / W) * look.zoom;
  const part = { x: look.x - W / 2 / look.zoom, y: look.y - H / 2 / look.zoom, s, w, h };
  field.width = w; field.height = h;
  const p = Sheet.draw(ex.sheet, ex.inks, view, part, { nm, angle: (side * Math.PI) / 180, print: printed(pen, part) });
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.putImageData(new ImageData(p.data, w, h), 0, 0);
  if (over !== null) {
    pen.setTransform(s, 0, 0, s, -part.x * s, -part.y * s);
    pen.strokeStyle = view === 'side' ? 'rgb(255 214 60/.9)' : 'rgb(200 0 130/.75)'; pen.lineWidth = 2; pen.lineJoin = pen.lineCap = 'round';
    stroke(pen, ex.notes[over]);
  }
}
function stroke(g, lines) { g.beginPath(); for (const l of lines) l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
const point = (e) => { const r = field.getBoundingClientRect(), k = W / r.width / look.zoom; return { x: look.x + (e.clientX - r.x - r.width / 2) * k, y: look.y + (e.clientY - r.y - r.height / 2) * k }; };
const fingers = new Map();
let held = null, spread = 0;
field.onpointerdown = (e) => {
  field.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e);
  held = null;
  if (fingers.size === 2) { const [p, q] = [...fingers.values()]; spread = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY); } else if (fingers.size === 1) held = point(e);
};
field.onpointermove = (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, e);
  if (fingers.size === 2) {
    const [p, q] = [...fingers.values()], now = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
    look.to((look.zoom * now) / (spread || now), point({ clientX: (p.clientX + q.clientX) / 2, clientY: (p.clientY + q.clientY) / 2 }));
    spread = now;
  } else if (held && look.zoom > 1) { const p = point(e); look.x += held.x - p.x; look.y += held.y - p.y; look.keep(); paint(true); }
  touchable();
};
field.onpointerup = field.onpointercancel = (e) => { fingers.delete(e.pointerId); held = null; };
field.addEventListener('wheel', (e) => { e.preventDefault(); look.to(look.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), point(e)); touchable(); }, { passive: false });
field.onkeydown = (e) => {
  const step = 40 / look.zoom, move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (move) { look.x += move[0]; look.y += move[1]; look.keep(); paint(true); } else if (e.key === '+' || e.key === '=') look.to(look.zoom * 1.3); else if (e.key === '-') look.to(look.zoom / 1.3); else return;
  touchable();
  e.preventDefault();
};
// On a phone one finger scrolls the page, until the sheet is enlarged.
const touchable = () => { field.style.touchAction = look.zoom > 1 ? 'none' : 'pan-y'; field.classList.toggle('large', look.zoom > 1); };
const zoomTo = (z) => { look.to(z); touchable(); };
$('zoomIn').onclick = () => zoomTo(look.zoom * 1.5);
$('zoomOut').onclick = () => zoomTo(look.zoom / 1.5);
$('zoomAll').onclick = () => zoomTo(1);
$('nm').oninput = () => { nm = Number($('nm').value); values(); paint(true); };
$('side').oninput = () => { side = Number($('side').value); values(); paint(true); };
const values = () => { $('nmValue').textContent = `${nm} nm`; $('sideValue').textContent = `${side}°`; };
new ResizeObserver(() => paint()).observe(field);

function renderBench() {
  $('views').replaceChildren(...ex.views.map((v) => el('button', { type: 'button', className: 'lamp', ariaPressed: String(v === view), onclick: () => { view = v; renderBench(); $('views').querySelector('[aria-pressed=true]').focus(); } }, el('i', { className: 'l_' + v }), t('view_' + v))));
  $('nmRow').hidden = view !== 'infrared'; $('sideRow').hidden = view !== 'side';
  $('nm').value = nm; $('side').value = side; values();
  $('about_view').textContent = t('about_' + view);
  $('zoomIn').ariaLabel = t('zoomIn'); $('zoomOut').ariaLabel = t('zoomOut');
  field.ariaLabel = `${t('fieldName')} ${t('view_' + view)}`;
  touchable();
  paint();
}

// ---------- the form ----------
const box = (n, ...kids) => el('div', { className: 'box' }, el('span', { className: 'no', ariaHidden: 'true' }, n), el('div', {}, ...kids.filter(Boolean)));
const title = (key) => el('h2', {}, t(key));
const say = (text, className = '') => el('p', { className }, text);
const verdict = (ok, right, wrong) => say(ok ? right : wrong, ok ? 'good' : 'bad');
function choices(prefix, keys, given, right, pick) {
  const done = given !== undefined;
  return el('div', { className: 'answers' }, ...keys.map((k) => el('button', { type: 'button', disabled: done, className: !done ? '' : k === right ? 'right' : k === given ? 'wrong' : '', onclick: () => pick(k) }, t(prefix + k))));
}
const lineList = (set) => [...set].sort().map((i) => i + 1).join(', ');

function formI() {
  const out = [], done = a.step > 0;
  const pick = (i) => { if (a.lines.has(i)) a.lines.delete(i); else a.lines.add(i); renderTask(); };
  const finish = () => { a.step = 1; a.score = Exercise.scoreLines(ex, a.lines); record('lines', a.score.right); render(); };
  out.push(box('1', title('ask_lines'), say(t('linesHow'), 'dim'),
    el('div', { className: 'toggles' }, ...[1, 2, 3, 4, 5].map((i) => el('button', { type: 'button', disabled: done, ariaPressed: String(a.lines.has(i)), className: done && ex.odd.has(i) ? 'right' : done && a.lines.has(i) ? 'wrong' : '', onclick: () => pick(i) }, t('line', { n: i + 1 })))),
    !done && el('button', { type: 'button', className: 'act', onclick: finish }, a.lines.size ? t('check') : t('noneDiffer')),
    done && verdict(a.score.right, t('right'), t('notRight')), done && say(ex.odd.size ? t('oddLines', { list: lineList(ex.odd) }) + ' ' + t('how_' + ex.how) : t('how_none'))));
  if (done) out.push(box('2', title('ask_report'), choices('c_', ['pen', 'alike', 'different', 'later'], a.report, ex.truth, (k) => { a.report = k; a.step = 2; record('report', k === ex.truth); render(); }),
    a.report && verdict(a.report === ex.truth, t('right'), t('notRight')), a.report && say(t('why_' + ex.truth))));
  return out;
}
function textQuestion(n, name, answer, how, extra) { // a typed answer; `extra` is a button for "cannot be read"
  const key = 'typed_' + name, done = a[key] !== undefined, id = 'text_' + name;
  const input = el('input', { type: 'text', id, value: a.text, disabled: done, autocomplete: 'off', spellcheck: false, maxLength: 24, oninput: () => { a.text = input.value; check.disabled = !Exercise.plain(a.text); } });
  const finish = (text) => { a[key] = text; a.score_ = answer === null ? { right: text === null } : text === null ? { right: false, good: 0, total: Exercise.plain(answer).length } : Exercise.scoreText(answer, text); a.step++; record(name, a.score_.right); render(); };
  const check = el('button', { className: 'act', disabled: !Exercise.plain(a.text) }, t('check')), score = a.score_;
  return box(n, el('h2', {}, el('label', { htmlFor: id }, t('ask_' + name))), say(how, 'dim'),
    el('form', { className: 'typed', onsubmit: (e) => { e.preventDefault(); if (!check.disabled) finish(a.text); } }, input, ...(done ? [] : [check]), ...(!done && extra ? [el('button', { type: 'button', onclick: () => finish(null) }, t(extra))] : [])),
    done && verdict(score.right, t('right'), answer === null || a[key] === null ? t('notRight') : t('partly', { n: score.good, total: score.total })), done && answer !== null && say(t('itSays', { x: answer })));
}
function formP() {
  const out = [textQuestion('1', 'indent', ex.answer, t(level === 3 ? 'indentHow3' : 'indentHow'))], done = a.note !== undefined;
  if (a.step > 0) {
    if (ex.wet) out[0].lastChild.append(say(t('wetWhy')));
    const pick = (i) => { a.note = i; a.step = 2; record('note', Exercise.scoreNote(ex, i)); if (i >= 0 && ex.truth !== i) record('falseNote', false); render(); };
    const card = (lines, i) => {
      const c = el('canvas', { width: 440, height: 230 }), g = c.getContext('2d'), all = lines.flat(), x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1])), k = Math.min(400 / (x1 - x0), 190 / (y1 - y0));
      g.setTransform(k, 0, 0, k, 220 - ((x0 + x1) / 2) * k, 115 - ((y0 + y1) / 2) * k); g.strokeStyle = '#1b2f86'; g.lineWidth = 3.6; g.lineCap = g.lineJoin = 'round'; stroke(g, lines);
      c.role = 'img'; c.ariaLabel = t('note', { n: 'ABCD'[i] });
      return el('div', { className: 'note' + (done && ex.truth === i ? ' right' : done && a.note === i ? ' wrong' : '') }, c, el('div', { className: 'row' }, el('button', { type: 'button', ariaPressed: String(over === i), onclick: () => { over = over === i ? null : i; renderTask(); paint(); } }, t('lay', { n: 'ABCD'[i] })), el('button', { type: 'button', disabled: done, onclick: () => pick(i) }, t('choose', { n: 'ABCD'[i] }))));
    };
    out.push(box('2', title('ask_note'), say(t('noteHow'), 'dim'), el('div', { className: 'notes' }, ...ex.notes.map(card)), el('button', { type: 'button', disabled: done, className: done && ex.truth === -1 ? 'right' : done && a.note === -1 ? 'wrong' : '', onclick: () => pick(-1) }, t('noNote')),
      done && verdict(a.note === ex.truth, t('right'), t('notRight')), done && say(ex.truth < 0 ? t('noteNone') : t('noteIs', { n: 'ABCD'[ex.truth] })), done && say(t('noteMeans'), 'dim')));
  }
  return out;
}
function formW() {
  const out = [], where = a.where, truth = ex.truth;
  out.push(box('1', title('ask_where'), say(t('whereHow'), 'dim'), choices('form_', [...Exercise.FIELDS, 'none'], where, truth, (k) => { a.where = k; a.step = 1; record('where', k === truth); if (truth === 'none' && k !== 'none') record('falseAlarm', false); render(); }),
    where && verdict(where === truth, t('right'), truth === 'none' ? t('notRight') : t('itIs', { x: t('form_' + truth) })), where && truth === 'none' && say(t('noneMeans'))));
  if (where && truth !== 'none') {
    out.push(box('2', title('ask_kind'), choices('k_', Exercise.KINDS, a.kind, ex.kind, (k) => { a.kind = k; a.step = 2; record('kind', k === ex.kind); record('k_' + ex.kind, k === ex.kind); render(); }),
      a.kind && verdict(a.kind === ex.kind, t('right'), t('itIs', { x: t('k_' + ex.kind) })), a.kind && say(t('why_' + ex.kind))));
    if (a.kind) { const q = textQuestion('3', 'original', ex.readable ? ex.original : null, t('originalHow'), 'unreadable'); if (a.typed_original !== undefined) q.lastChild.append(say(t(ex.readable ? 'from_' + ex.kind : 'from_opaque'))); out.push(q); }
  }
  return out;
}

function renderResults() {
  const all = recall('results', {}), rows = ['lines', 'report', 'indent', 'note', 'where', 'kind', 'original', ...Exercise.KINDS.map((k) => 'k_' + k)].filter((k) => all[k]), bad = ['falseNote', 'falseAlarm'].filter((k) => all[k]);
  const tr = (k, text) => el('tr', {}, el('th', { scope: 'row' }, t(k.startsWith('k_') ? k : 'n_' + k)), el('td', {}, text));
  $('results').replaceChildren(...(rows.length ? rows.map((k) => tr(k, t('ofTotal', { n: all[k][1], total: all[k][0] }))) : [el('tr', {}, el('td', {}, t('noResults')))]), ...bad.map((k) => tr(k, num(all[k][0]))));
  $('clear').hidden = !rows.length;
  // The k_ rows are the parts of 'kind': sending both would count an answer twice.
  showProgress($('results'), rows.filter((k) => !k.startsWith('k_')).map((k) => [...bothNames('n_' + k), all[k][1], all[k][0]]));
}
function renderTask() {
  // The form is built again after every answer: keep the keyboard where it was.
  const all = () => [...$('task').querySelectorAll('button, input')], at = all().indexOf(document.activeElement);
  $('task').replaceChildren(...{ I: formI, P: formP, W: formW }[mode]());
  if (at >= 0) (all().slice(at).find((b) => !b.disabled) ?? $('next')).focus();
}
function render() {
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === mode));
  document.querySelectorAll('#levels input').forEach((i) => { i.checked = Number(i.value) === level; });
  for (const [id, key] of [['how', 'controls'], ['sources', 'sources']]) $(id).replaceChildren(...TEXT[lang][key].map((x) => el('li', {}, ...(Array.isArray(x) ? [el('a', { href: x[1], target: '_blank', rel: 'noreferrer' }, x[0])] : [x]))));
  $('status').textContent = message ? t(message) : '';
  if (!ex) return;
  $('code').value = ex.code;
  renderBench();
  renderTask();
  renderResults();
}
document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => { if (b.dataset.mode !== mode) open(Exercise.newCode(b.dataset.mode, level)); }; });
document.querySelectorAll('#levels input').forEach((i) => { i.onchange = () => open(Exercise.newCode(mode, Number(i.value))); });
$('codeForm').onsubmit = (e) => {
  e.preventDefault();
  const c = Exercise.parse($('code').value);
  if (c) open(c.code); else { message = 'badCode'; $('status').textContent = t(message); }
};
$('next').onclick = () => { open(Exercise.newCode(mode, level)); $('sheet').scrollTop = 0; if (innerWidth < 900) scrollTo(0, 0); };
start();
$('clear').onclick = () => { remember('results', {}); renderResults(); };
open(Exercise.newCode(mode, level));
