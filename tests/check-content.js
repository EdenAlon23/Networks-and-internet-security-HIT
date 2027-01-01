// Static checks on the site's data and pages. No dependencies: node tests/check-content.js
// Exits non-zero and lists every problem found.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const load = f => { const ctx = { window: {} }; vm.runInNewContext(read(f), ctx); return ctx.window; };
const problems = [], note = m => problems.push(m);
const HEB = /[\u0590-\u05FF]/, plain = s => s.replace(/<[^>]+>/g, '');

// ---------- chapters listed in index.html ----------
const html = read('index.html');
const CH = [...html.matchAll(/\{id:'([^']+)',file:'([^']+)'/g)].map(m => ({ id: m[1], file: m[2] }));
if (CH.length < 20) note(`index.html: found only ${CH.length} chapters in CH`);
const ids = {}, pages = {};
for (const lang of ['', 'he/']) for (const c of CH) {
  const f = 'ch/' + lang + c.file;
  if (!fs.existsSync(path.join(ROOT, f))) { note(`missing chapter file ${f}`); continue; }
  const s = read(f); pages[lang + c.id] = s;
  const all = [...s.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  ids[lang + c.id] = new Set(all);
  const dup = [...new Set(all.filter((x, i) => all.indexOf(x) !== i))];
  if (dup.length) note(`${f}: duplicate ids ${dup.join(', ')}`);
}
// ---------- links: cross-chapter, in-page, EN/HE parity ----------
const known = new Set(CH.map(c => c.id));
const EX = Object.assign({}, ...['data-1', 'data-2', 'data-final'].map(f => load(`exam/${f}.js`).EXAM_DATA)), exams = new Set(Object.keys(EX));
for (const lang of ['', 'he/']) for (const c of CH) {
  const s = pages[lang + c.id]; if (!s) continue;
  for (const [, h] of s.matchAll(/href="#([^"]*)"/g)) {
    const m = h.match(/^ch-([nt]?\d\d)(?:--(.+))?$/);
    if (m) {
      if (!known.has(m[1])) note(`${lang}${c.file}: link to unknown chapter #${h}`);
      else if (m[2] && !ids[lang + m[1]].has(m[2])) note(`${lang}${c.file}: #${h} points to a missing section`);
    } else if (/^exam-/.test(h)) { if (!exams.has(h.slice(5))) note(`${lang}${c.file}: link to unknown exam #${h}`);
    } else if (!/^(v-|quiz|sum|exam|home$|videos$)/.test(h) && !ids[lang + c.id].has(h)) note(`${lang}${c.file}: in-page anchor #${h} is missing`);
  }
}
for (const c of CH) {
  const a = ids[c.id], b = ids['he/' + c.id]; if (!a || !b) continue;
  const onlyEn = [...a].filter(x => !b.has(x)), onlyHe = [...b].filter(x => !a.has(x));
  if (onlyEn.length || onlyHe.length) note(`${c.id}: EN/HE section ids differ (EN only: ${onlyEn}; HE only: ${onlyHe})`);
}

// ---------- quiz ----------
const D = load('quiz.js').QUIZ_DATA; let nq = 0; const seen = new Map();
for (const [ch, list] of Object.entries(D)) {
  if (!known.has(ch)) note(`quiz: unknown chapter ${ch}`);
  list.forEach((q, i) => {
    nq++; const tag = `quiz ${ch} #${i + 1}`;
    if (!(Number.isInteger(q.a) && q.a >= 0 && q.a < q.o.length)) note(`${tag}: answer index ${q.a} out of range`);
    if (q.o.length < 3) note(`${tag}: fewer than 3 options`);
    for (const k of [0, 1]) { const v = q.o.map(o => plain(o[k]).trim().toLowerCase()); if (new Set(v).size !== v.length) note(`${tag}: two options are the same (${k ? 'HE' : 'EN'})`); }
    if (!HEB.test(q.q[1])) note(`${tag}: Hebrew question is not translated`);
    if (HEB.test(q.q[0]) || HEB.test(q.e[0])) note(`${tag}: English text contains Hebrew`);
    if (q.e[1] === q.e[0] && /[a-z]{3,}\s+[a-z]{3,}/i.test(plain(q.e[0]))) note(`${tag}: Hebrew explanation is a copy of the English one`);
    const key = plain(q.q[0]).trim().toLowerCase();
    if (seen.has(key)) note(`${tag}: same question as ${seen.get(key)}`); else seen.set(key, tag);
    for (const s of [q.q, q.e, ...q.o].flat()) {
      const open = (s.match(/<[a-z]+\b[^>]*>/gi) || []).filter(t => !/^<(br|img|hr)\b/i.test(t)).length, close = (s.match(/<\/[a-z]+>/gi) || []).length;
      if (open !== close) note(`${tag}: unbalanced HTML in "${s.slice(0, 60)}"`);
    }
    // the right answer must not give itself away by length (the quiz shuffles positions at runtime)
    const L = q.o.map(o => plain(o[0]).length), wrong = L.filter((_, k) => k !== q.a), avg = wrong.reduce((a, b) => a + b, 0) / wrong.length;
    if (L[q.a] / avg > 2) note(`${tag}: the right answer is ${(L[q.a] / avg).toFixed(1)}x longer than the wrong ones on average (limit 2x)`);
    for (const k of [0, 1]) { const N = q.o.map(o => plain(Array.isArray(o) ? o[k] : o).length), top = Math.max(...N.filter((_, j) => j !== q.a)); if (N[q.a] > 1.3 * top && N[q.a] - top > 8) note(`${tag}: the right answer stands out as the longest (${k ? 'HE' : 'EN'}: ${N[q.a]} characters, the next one has ${top})`); }
  });
}
// options are shuffled when shown: check that quiz.js still does that
if (!/shuffle\(it0\.o\.map/.test(read('quiz.js'))) note('quiz.js: options are no longer shuffled at render time');

// ---------- practice exams ----------
let ne = 0; const FIGS = [...read('exam/exam.js').matchAll(/^ {4}(\w+): \(\) => svg/gm)].map(m => m[1]);
for (const [id, x] of Object.entries(EX)) {
  if (id !== 'final' && !known.has(id)) note(`exam: unknown chapter ${id}`);
  const sum = x.q.reduce((n, q) => n + q.p, 0); if (sum !== 100) note(`exam ${id}: points add up to ${sum}, not 100`);
  for (const t of ['mc', 'fill', 'open']) if (!x.q.some(q => q.t === t)) note(`exam ${id}: no ${t} question`);
  x.q.forEach((q, i) => {
    ne++; const tag = `exam ${id} #${i + 1}`, pair = (v, what, he) => { // he: must contain Hebrew
      if (!Array.isArray(v)) return; if (v.length !== 2 || !v[0] || !v[1]) return note(`${tag}: ${what} is missing a language`);
      if (HEB.test(v[0])) note(`${tag}: English ${what} contains Hebrew`); if (he && !HEB.test(v[1])) note(`${tag}: Hebrew ${what} is not translated`);
      for (const s of v) if ((s.match(/~/g) || []).length % 2 || (s.match(/`/g) || []).length % 2) note(`${tag}: unpaired ~ or \` in "${s.slice(0, 50)}"`);
    };
    pair(q.q, 'question', true); if (q.fig && !FIGS.includes(q.fig)) note(`${tag}: unknown figure ${q.fig}`);
    const key = plain(q.q[0]).trim().toLowerCase(); if (seen.has(key)) note(`${tag}: same question as ${seen.get(key)}`); else seen.set(key, tag);
    if (q.t === 'mc') {
      pair(q.e, 'explanation', true); q.o.forEach(o => pair(o, 'option'));
      if (q.o.length !== 4 || !(q.a >= 0 && q.a < 4)) note(`${tag}: needs 4 options and a valid answer`);
      for (const k of [0, 1]) { const v = q.o.map(o => Array.isArray(o) ? o[k] : o); if (new Set(v).size !== 4) note(`${tag}: two options are the same`); const w = v.filter((_, j) => j !== q.a).reduce((n, s) => n + s.length, 0) / 3; if (v[q.a].length / w > 2) note(`${tag}: the right answer is over 2x longer than the wrong ones`); const top = Math.max(...v.filter((_, j) => j !== q.a).map(s => s.length)); if (v[q.a].length > 1.3 * top && v[q.a].length - top > 8) note(`${tag}: the right answer stands out as the longest`); }
    } else if (q.t === 'fill') {
      pair(q.e, 'explanation', true);
      q.parts.forEach((p, k) => { pair(p.l, `part ${k + 1}`); for (const l of p.l) if (l.split('___').length !== 2) note(`${tag} part ${k + 1}: needs exactly one ___`); if (p.s ? !p.s[p.a] : !p.a.length) note(`${tag} part ${k + 1}: no valid answer`); (p.s || []).forEach(o => pair(o, 'option')); });
    } else { pair(q.m, 'model answer', true); if (q.r.length < 3) note(`${tag}: rubric needs at least 3 lines`); q.r.forEach(r => pair(r, 'rubric line')); }
  });
}

// ---------- summaries ----------
const S = load('summaries.js').SUMMARY || {};
for (const [id, v] of Object.entries(S)) {
  if (!known.has(id)) { note(`summary: unknown chapter ${id}`); continue; }
  if (!v.en || !v.he) { note(`summary ${id}: missing a language`); continue; }
  if (v.en.pts.length !== v.he.pts.length) note(`summary ${id}: EN has ${v.en.pts.length} points, HE has ${v.he.pts.length}`);
  if (v.en.keys.length !== v.he.keys.length) note(`summary ${id}: EN has ${v.en.keys.length} exam keys, HE has ${v.he.keys.length}`);
  v.en.pts.forEach(([, sec], i) => {
    if (sec && !ids[id].has(sec)) note(`summary ${id} point ${i + 1}: section #${sec} does not exist`);
    const he = v.he.pts[i]; if (he && he[1] !== sec) note(`summary ${id} point ${i + 1}: EN links #${sec}, HE links #${he[1]}`);
  });
}

// ---------- Hebrew pages: formulas and units read left to right (bidi.js), and hand-written marks do not swallow the punctuation around them ----------
if (!fs.existsSync(path.join(ROOT, 'bidi.js'))) note('bidi.js is missing: formulas on the Hebrew pages are shown out of order');
else {
  const ltr = require('../bidi.js'), show = t => ltr(t).replace(/<bdi dir="ltr">/g, '[[').replace(/<\/bdi>/g, ']]');
  for (const [from, to] of [
    ['7·L/R', '[[7·L/R]]'], ['ההתפשטות (10 ms) קטנה', 'ההתפשטות [[(10 ms)]] קטנה'], ['שידור 80 ms, התפשטות 10 ms', 'שידור [[80 ms]], התפשטות [[10 ms]]'], ['חלון -N ועוד', 'חלון [[-N]] ועוד'],
    ['מחשבים: 0.875 × 100 + 0.125 × 140 = 105 ms.', 'מחשבים: [[0.875 × 100 + 0.125 × 140 = 105 ms]].'], ['כך ש-e·d mod z = 1. הצפנה', 'כך ש-[[e·d mod z = 1]]. הצפנה'],
    ['מפתחות: n = p·q, z = (p−1)(q−1), ואז', 'מפתחות: [[n = p·q]], [[z = (p−1)(q−1)]], ואז'], ['גששים עם TTL = 1, 2, 3 …; הנתב', 'גששים עם [[TTL = 1, 2, 3 …]]; הנתב'],
    ['d<sub>prop</sub> = 2·10<sup>6</sup> / 2 = 10 ms', '[[d<sub>prop</sub> = 2·10<sup>6</sup> / 2 = 10 ms]]'], ['הכלי <code>-sS</code> סורק', 'הכלי <code dir="ltr">-sS</code> סורק'],
    ['פרק 3, שכבות 1–2 ועוד 5 packets', 'פרק 3, שכבות 1–2 ועוד 5 packets'], ['<pre>a = 1 ms</pre>', '<pre>a = 1 ms</pre>'], ['<a title="a = b">קישור</a>', '<a title="a = b">קישור</a>'], ['(<IP מקור, TTL>)'.replace('<', '&lt;').replace('>', '&gt;'), '(&lt;IP מקור, TTL&gt;)'],
  ]) if (show(from) !== to) note(`bidi.js: "${from}" became "${show(from)}", expected "${to}"`);
}
const marks = s => [...s.matchAll(/<bdi dir="ltr"[^>]*>((?:(?!<\/bdi>).)*)<\/bdi>/g)].filter(m => /^[\s=-]|[\s,.;:=+×·(]$/.test(m[1])).map(m => m[1]);
for (const [id, v] of Object.entries(S)) for (const t of [v.he.big, ...v.he.keys, ...v.he.pts.map(p => p[0])]) for (const m of marks(t)) note(`summary ${id}: the left-to-right mark includes punctuation of the Hebrew sentence: "${m}"`);
for (const c of CH) for (const m of marks(pages['he/' + c.id] || '')) note(`he/${c.file}: the left-to-right mark includes punctuation of the Hebrew sentence: "${m}"`);

// ---------- quiz wording: one form of address, so a different tone does not give an answer away; longest-prefix question has two matching entries ----------
for (const [ch, list] of Object.entries(D)) list.forEach((q, i) => { const t = [q.q, q.e, ...q.o].map(x => Array.isArray(x) ? x[1] : x).join(' '), m = t.match(/(?:^|[^א-ת])(אתה|לך|ש?לך|משלך|קיבלת)(?![א-ת])/); if (m) note(`quiz ${ch} #${i + 1}: Hebrew text addresses one reader ("${m[1]}"), the quizzes use the plural`); });
for (const [ch, list] of Object.entries(D)) list.forEach((q, i) => { const m = plain(q.q[0]).match(/table has ([01 ]+)\*+ and ([01 ]+)\*.*Destination ([01 ]+) goes/); if (m) { const [a, b, d] = m.slice(1).map(x => x.replace(/ /g, '')); if (!d.startsWith(a) || !d.startsWith(b)) note(`quiz ${ch} #${i + 1}: asks about the longest prefix, but only one entry matches the destination`); } });

// ---------- the course has one name in each language everywhere; text colors are readable on their backgrounds (WCAG AA, 4.5:1) ----------
for (const f of ['index.html', 'README.md', 'exam/exam.js', 'plan/course.js', 'plan/course-he.js', 'plan/map.js', ...CH.map(c => 'ch/he/' + c.file)]) if (/משרתת/.test(read(f))) note(`${f}: the course is called "אבטחת רשתות ומרשתת"`);
for (const f of ['index.html', 'README.md', 'exam/exam.js', 'plan/course.js', 'plan/course-en.js', 'plan/map.js', ...CH.map(c => 'ch/' + c.file)]) if (/Server Security/i.test(read(f))) note(`${f}: the course is called "Network and Internet Security"`);
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const [theme, at] of [['light', ':root{'], ['dark', ':root[data-theme="dark"]{']]) {
  const css = html.slice(html.indexOf(at)), v = Object.fromEntries([...css.slice(0, css.indexOf('}')).matchAll(/--([\w-]+):(#[0-9a-f]{6})/gi)].map(m => [m[1], m[2]]));
  for (const c of ['accent', 'atk', 'def', 'warn']) for (const bg of ['surface', c + '-soft']) if (!(ratio(v[c], v[bg]) >= 4.5)) note(`${theme} theme: --${c} on --${bg} has contrast ${ratio(v[c], v[bg]).toFixed(2)}, below 4.5`);
}

console.log(`${CH.length} chapters × 2 languages, ${nq} quiz questions, ${Object.keys(S).length} summaries, ${exams.size} exams with ${ne} questions checked.`);
if (problems.length) { console.error(`\n${problems.length} problem(s):`); problems.forEach(p => console.error(' - ' + p)); process.exit(1); }
console.log('No problems found.');
