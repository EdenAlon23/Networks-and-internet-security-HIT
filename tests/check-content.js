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
for (const lang of ['', 'he/']) for (const c of CH) {
  const s = pages[lang + c.id]; if (!s) continue;
  for (const [, h] of s.matchAll(/href="#([^"]*)"/g)) {
    const m = h.match(/^ch-([nt]?\d\d)(?:--(.+))?$/);
    if (m) {
      if (!known.has(m[1])) note(`${lang}${c.file}: link to unknown chapter #${h}`);
      else if (m[2] && !ids[lang + m[1]].has(m[2])) note(`${lang}${c.file}: #${h} points to a missing section`);
    } else if (!/^(v-|quiz|sum|home$|videos$)/.test(h) && !ids[lang + c.id].has(h)) note(`${lang}${c.file}: in-page anchor #${h} is missing`);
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
  });
}
// options are shuffled when shown: check that quiz.js still does that
if (!/shuffle\(it0\.o\.map/.test(read('quiz.js'))) note('quiz.js: options are no longer shuffled at render time');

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

console.log(`${CH.length} chapters × 2 languages, ${nq} quiz questions, ${Object.keys(S).length} summaries checked.`);
if (problems.length) { console.error(`\n${problems.length} problem(s):`); problems.forEach(p => console.error(' - ' + p)); process.exit(1); }
console.log('No problems found.');
