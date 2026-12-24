// Learning map engine tests, no dependencies: node --test tests/plan-core.test.js
'use strict';
const test = require('node:test'), A = require('node:assert/strict'), C = require('../plan/core.js');
const net = ['n01', 'n02', 'n03', 'n04', 'n06', 'n07', 'n08', 'n09', 'n11'], sec = ['00', '01', '03', '05', '06', '07', '08', '12'];
const PRE = { '00': ['n01', 'n11'], '03': ['n07', 'n06', 'n09', 'n08'], '05': ['n07', 'n09'], '08': ['n04'], '12': ['03'] };
const cat = C.makeCatalog([...net.map(id => ({ id, course: 'net' })), ...sec.map(id => ({ id, course: 'sec' }))].map(c => ({ words: 2400, anims: 2, quiz: 6, secs: ['a', 'b', 'c'], pre: PRE[c.id], ...c })));
const T = '2027-01-03'; // Sunday
const mk = (cfg = {}, log = {}, score = {}) => C.sanitize({ cfg: { t: 1, topics: ['03'], start: T, exam: '2027-02-10', days: [0, 1, 2, 3, 4], mins: 45, ...cfg }, log, score });
const all = p => p.days.flatMap(x => x.tasks.map(t => ({ ...t, d: x.d })));

test('prerequisites are added before the topic, transitively; the exam toolkit is never one', () => {
  const { ids, added } = C.expand(mk().cfg, cat);
  A.deepEqual([...added].sort(), ['00', 'n01', 'n06', 'n07', 'n08', 'n09']);
  ids.forEach((id, i) => cat.by[id].pre.filter(p => ids.includes(p)).forEach(p => A.ok(ids.indexOf(p) < i, `${p} before ${id}`)));
});
test('a known course, a removed topic and the off switch all stop the additions', () => {
  A.deepEqual(C.expand(mk({ known: ['net'] }).cfg, cat).ids, ['00', '03']);
  A.ok(!C.expand(mk({ skip: ['n09'] }).cfg, cat).ids.includes('n09'));
  A.deepEqual(C.expand(mk({ auto: { pre: false } }).cfg, cat).ids, ['03']);
});
test('a prerequisite cycle does not hang', () => {
  const c = C.makeCatalog([{ id: '20', pre: ['21'] }, { id: '21', pre: ['20'] }].map(x => ({ course: 'sec', words: 1000, anims: 0, quiz: 0, secs: [], ...x })));
  A.equal(C.expand(mk({ topics: ['20'] }).cfg, c).ids.length, 2); C.layers(['20', '21'], c);
});
test('schedule: only chosen days, before the exam, within the daily time, every part once and in order', () => {
  const p = C.schedule(mk({ topics: sec }), cat, T); A.ok(p.fits);
  p.days.forEach(x => { A.ok([0, 1, 2, 3, 4].includes(C.dow(x.d))); A.ok(x.d < '2027-02-10'); A.ok(x.used <= 50, x.d + ' ' + x.used); });
  const keys = all(p).map(t => t.key); A.equal(new Set(keys).size, keys.length);
  p.ids.forEach(id => { const ps = all(p).filter(t => t.kind === 'learn' && t.ch === id); A.equal(ps.length, ps[0].of); });
});
test('reviews come after the chapter with the right gap; mock sets close the plan', () => {
  const p = C.schedule(mk(), cat, T), done = all(p).find(t => t.kind === 'learn' && t.ch === 'n01' && t.last), r = all(p).filter(t => t.kind === 'review' && t.ch === 'n01');
  A.equal(r.length, 2); A.ok(C.diff(done.d, r[0].d) >= 2); A.ok(C.diff(done.d, r[1].d) >= 7);
  A.deepEqual(all(p).filter(t => t.kind === 'mock').map(t => t.d), ['2027-02-08', '2027-02-09']);
});
test('missed days roll forward: nothing is lost and nothing is planned in the past', () => {
  const st = mk(), later = '2027-01-12', p = C.schedule(st, cat, later);
  A.ok(p.days.every(x => x.d >= later)); A.equal(all(p).filter(t => t.kind === 'learn').length, all(C.schedule(st, cat, T)).filter(t => t.kind === 'learn').length);
  A.equal(C.missed(st, later), 7);
});
test('finishing today does not pull tomorrow into today', () => {
  const st = mk(), first = C.schedule(st, cat, T).days[0]; first.tasks.forEach(t => { st.log[t.key] = { t: 2, d: T, m: t.m, on: true }; });
  const p = C.schedule(st, cat, T); A.deepEqual(p.days[0].tasks, []); A.ok(p.days[1].tasks.length);
});
test('parts already read count when the daily time changes', () => {
  const st = mk({ topics: ['n01'], mins: 20 }), a = C.chapterParts('n01', st.cfg, cat, {}); st.log['P:n01:' + a.k + ':0'] = { t: 1, d: T, m: a.size, on: true };
  st.cfg.mins = 15; const b = C.chapterParts('n01', st.cfg, cat, st.log); A.ok(b.from >= 1 && b.from < b.k);
});
test('a weak quiz adds practice the next day, a strong one drops the first review', () => {
  const log = { 'L:n01': { t: 1, d: T, m: 30, on: true } };
  const weak = all(C.schedule(mk({ topics: ['n01'] }, log, { n01: { t: 1, d: T, p: 40 } }), cat, T)); A.equal(weak.find(t => t.kind === 'weak').d, '2027-01-04');
  A.ok(!all(C.schedule(mk({ topics: ['n01'], auto: { weak: false } }, log, { n01: { t: 1, d: T, p: 40 } }), cat, T)).some(t => t.kind === 'weak'));
  const strong = all(C.schedule(mk({ topics: ['n01'] }, log, { n01: { t: 1, d: T, p: 100 } }), cat, T)).filter(t => t.kind === 'review'); A.equal(strong.length, 1);
});
test('a plan that does not fit says so, and the suggestion really fits', () => {
  const st = mk({ topics: sec, exam: '2027-01-14', mins: 45 }), p = C.schedule(st, cat, T); A.equal(p.fits, false); A.ok(p.left > 0 && p.leftCh.length);
  const s = C.suggest(st, cat, T); A.ok(s.mins || s.quick || s.days); if (s.mins) A.ok(C.schedule({ ...st, cfg: { ...st.cfg, mins: s.mins } }, cat, T).fits);
});
test('edge dates: exam today, exam passed, no exam', () => {
  A.equal(C.schedule(mk({ exam: T }), cat, T).fits, false); A.equal(C.schedule(mk({ exam: '2026-12-01' }), cat, T).days.length, 0);
  const p = C.schedule(mk({ exam: '' }), cat, T); A.ok(p.fits && p.end); A.equal(C.addDays('2027-03-25', 3), '2027-03-28');
});
test('map: every edge goes down and implied edges are dropped', () => {
  const ids = C.expand(mk().cfg, cat).ids, { rows, edges } = C.layers(ids, cat), at = {}; rows.forEach((r, i) => r.forEach(x => { at[x] = i; }));
  A.equal(rows.flat().length, ids.length); edges.forEach(([a, b]) => A.ok(at[a] < at[b])); A.ok(!edges.some(([a, b]) => a === 'n06' && b === '03'));
});
test('sanitize rejects junk and hostile input', () => {
  for (const x of [null, 1, {}, { cfg: {} }, { cfg: { topics: ['<img>'] } }]) A.equal(C.sanitize(x), null);
  const s = C.sanitize({ cfg: { topics: ['01', '<b>'], level: 'constructor', exam: '2027-13-45', mins: 1e9, hour: '"><x', days: [9, 'a'] }, log: { 'L:<x>': { d: T, on: true }, __proto__: { a: 1 } }, score: { '01': { d: T, p: 900 } } });
  A.deepEqual(s.cfg.topics, ['01']); A.equal(s.cfg.level, 'mid'); A.equal(s.cfg.exam, ''); A.equal(s.cfg.mins, 240); A.equal(s.cfg.hour, '18:00'); A.deepEqual(s.log, {}); A.equal(s.score['01'].p, 100);
});
test('merge keeps ticks from both devices and does not depend on the order', () => {
  const a = mk({ t: 5 }, { 'L:n01': { t: 3, d: T, m: 30, on: true }, 'L:n06': { t: 9, d: T, m: 0, on: false } }), b = mk({ t: 9, mins: 60 }, { 'L:n08': { t: 4, d: T, m: 30, on: true }, 'L:n06': { t: 2, d: T, m: 30, on: true } });
  const m = C.merge(a, b); A.deepEqual(m, C.merge(b, a)); A.deepEqual(m, C.merge(m, a)); A.equal(m.cfg.mins, 60); A.ok(m.log['L:n01'].on && m.log['L:n08'].on && !m.log['L:n06'].on);
});
test('calendar file: escaped, folded to 75 bytes, one event per study day', () => {
  const st = mk(), p = C.schedule(st, cat, T), s = C.ics(p, st.cfg, 'לימוד, רשתות; ' + 'א'.repeat(60), t => t.key, 'https://x.test/#plan', '20270103T000000Z');
  A.equal(s.match(/BEGIN:VEVENT/g).length, p.days.filter(x => x.tasks.length).length); A.ok(s.includes('לימוד\\, רשתות\\;')); s.split('\r\n').forEach(l => A.ok(Buffer.byteLength(l) <= 75));
});
test('topics ticked on the course map count as reading, once, and today stays today', () => {
  const st = mk({ topics: ['n01'], mins: 15 }), k = C.chapterParts('n01', st.cfg, cat, {}), half = Math.ceil(k.total / 2);
  st.log['T:n01:a'] = { t: 1, d: T, m: half, on: true }; const p = C.chapterParts('n01', st.cfg, cat, st.log); A.ok(p.from >= 1 && p.from < p.k);
  A.equal(C.schedule(st, cat, T).doneToday, half); st.log['P:n01:' + k.k + ':0'] = { t: 1, d: T, m: k.size, on: true }; A.equal(C.schedule(st, cat, T).doneToday, Math.max(half, k.size));
});
test('tracking without a plan is kept, an empty state is not, and a real plan wins a merge', () => {
  const log = { 'T:03:icmp-atk': { t: 5, d: T, m: 3, on: true }, 'T:03:<x>': { t: 5, d: T, m: 3, on: true } }, only = C.sanitize({ cfg: { t: 0, topics: [] }, log });
  A.deepEqual(Object.keys(only.log), ['T:03:icmp-atk']); A.equal(C.sanitize({ cfg: { topics: [] } }), null); A.deepEqual(C.schedule(only, cat, T).ids, []);
  const both = C.merge(only, mk()); A.deepEqual(both.cfg.topics, ['03']); A.ok(both.log['T:03:icmp-atk']);
});
test('course map: both languages match, every topic exists in its chapter, stations are in order', () => {
  const fs = require('node:fs'), path = require('node:path'), he = require('../plan/course-he.js'), en = require('../plan/course-en.js'), dir = path.join(__dirname, '../ch');
  const shape = m => ({ strands: Object.entries(m.strands).map(([k, s]) => [k, s.color]), stations: m.stations.map(s => [s.id, s.strand, s.pre, s.t.map(t => [t[0], t[3], t[4]]), s.can.length, s.trap.length, s.ask.length, (s.rec || []).length, !!s.lab, !!s.date]), ideas: m.ideas.map(i => i[2].map(x => x[0])) });
  A.deepEqual(shape(he), shape(en));
  he.stations.forEach((s, i) => {
    s.pre.forEach(p => A.ok(he.stations.findIndex(x => x.id === p) < i, `${p} before ${s.id}`)); A.equal(new Set(s.t.map(t => t[0])).size, s.t.length);
    const f = fs.readdirSync(dir).find(x => x.startsWith(s.id + '-')); if (!f) return; // the chapter isn't on the site yet
    ['', 'he/'].forEach(l => { const html = fs.readFileSync(path.join(dir, l + f), 'utf8'); s.t.forEach(t => A.ok([t[0], t[4]].some(id => id && html.includes(`<section id="${id}"`)), `${l}${f} has no section ${t[0]}`)); });
  });
});
