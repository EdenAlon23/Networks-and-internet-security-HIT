/* Personal learning map: the planning engine. Pure functions, no DOM and no storage, so it can be tested in Node.

   The schedule is never stored. It is recomputed from three things: what the student chose (cfg), what they did (log)
   and today's date. That is why a missed day or a changed setting needs no "repair" step: the next render is already right. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.PlanCore = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // ---------- dates: 'YYYY-MM-DD' strings, arithmetic at UTC noon so daylight saving can't shift a day ----------
  const DAY = 864e5;
  const ms = d => Date.parse(d + 'T12:00:00Z');
  const addDays = (d, n) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
  const diff = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
  const dow = d => new Date(ms(d)).getUTCDay();
  const isDate = d => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && !isNaN(ms(d)) && new Date(ms(d)).toISOString().slice(0, 10) === d;
  const todayStr = (now) => { const t = now || new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };

  // ---------- prerequisites ----------
  // Order inside each course. Links from a security chapter to the networks course are read from its own
  // "Before you start" box at runtime, so a new chapter joins the map without a change here.
  const BASE_PRE = {
    n02: ['n01'], n03: ['n01'], n04: ['n03'], n05: ['n03'], n06: ['n01'], n07: ['n06'], n08: ['n01'], n09: ['n08'], n10: ['n01'],
    '02': ['01'], '03': ['00'], '04': ['00'], '05': ['00'], '07': ['06'], '08': ['07'], '09': ['00'], '10': ['03'], '11': ['10']
  };
  const NOT_BASE = ['n11', 'n12']; // exam toolkit and tools lab are practice, nothing builds on them
  const LEVEL = { new: 1.4, mid: 1, rev: 0.7 };
  const INTERVALS = [2, 7, 16];
  const WEAK = 70, STRONG = 90;
  const HORIZON = 400;

  /* catalog: [{id, course, words, anims, quiz, secs:[...], pre:[...]}] in course order */
  function makeCatalog(list) {
    const by = {}; list.forEach((c, i) => { by[c.id] = Object.assign({ i }, c); });
    list.forEach(c => {
      const pre = [...new Set([...(BASE_PRE[c.id] || []), ...(c.pre || [])])];
      by[c.id].pre = pre.filter(p => p !== c.id && by[p] && !NOT_BASE.includes(p));
    });
    return { list: list.map(c => by[c.id]), by };
  }

  // chosen topics + (optionally) everything they build on, in an order where the base always comes first
  function expand(cfg, cat) {
    const chosen = cfg.topics.filter(id => cat.by[id]), added = new Set(), skip = new Set(cfg.skip), known = new Set(cfg.known);
    if (cfg.auto.pre) {
      const seen = new Set(), walk = id => { if (seen.has(id)) return; seen.add(id); cat.by[id].pre.forEach(p => { if (skip.has(p) || (known.has(cat.by[p].course) && !chosen.includes(p))) return; if (!chosen.includes(p)) added.add(p); walk(p); }); };
      chosen.forEach(walk);
    }
    const inPlan = new Set([...chosen, ...added]), out = [], state = {};
    const visit = id => { if (state[id]) return; state[id] = 1; cat.by[id].pre.filter(p => inPlan.has(p)).sort((a, b) => cat.by[a].i - cat.by[b].i).forEach(visit); out.push(id); };
    [...inPlan].sort((a, b) => cat.by[a].i - cat.by[b].i).forEach(visit);
    return { ids: out, added: [...added] };
  }

  // rows of the map: a topic sits one row below the deepest topic it builds on; edges skip what is already implied
  function layers(ids, cat) {
    const inP = new Set(ids), depth = {}, up = {};
    ids.forEach(id => {
      const ps = cat.by[id].pre.filter(p => inP.has(p) && depth[p] !== undefined);
      depth[id] = ps.length ? Math.max(...ps.map(p => depth[p])) + 1 : 0;
      up[id] = new Set(ps.flatMap(p => [p, ...up[p]]));
    });
    const rows = []; ids.forEach(id => { (rows[depth[id]] = rows[depth[id]] || []).push(id); });
    const edges = ids.flatMap(id => { const ps = cat.by[id].pre.filter(p => inP.has(p) && depth[p] < depth[id]); return ps.filter(p => !ps.some(q => q !== p && up[q].has(p))).map(p => [p, id]); });
    return { rows, edges };
  }

  const round5 = n => Math.max(5, Math.round(n / 5) * 5);
  const quick = (id, cfg) => cfg.quick && !cfg.star.includes(id);
  function minutes(id, cfg, cat) {
    const c = cat.by[id];
    const full = quick(id, cfg) ? 8 + c.quiz * 1.2 : c.words / 140 + c.anims * 2.5 + c.quiz * 1.2;
    return round5(full * LEVEL[cfg.level] * (cfg.star.includes(id) ? 1.25 : 1));
  }
  const on = (log, k) => !!(log[k] && log[k].on);
  const topicMin = (id, log, day) => Object.keys(log).reduce((s, k) => s + (k.startsWith('T:' + id + ':') && log[k].on && (!day || log[k].d === day) ? log[k].m : 0), 0);
  // time already spent today. A chapter ticked both by part and by topic counts once.
  function spentOn(day, log) {
    const by = {}, tops = new Set(); let sum = 0;
    Object.keys(log).forEach(k => { const e = log[k], [kind, ch] = k.split(':'); if (!e.on || e.d !== day) return; if (kind === 'T') tops.add(ch); else if (kind === 'P' || kind === 'L') by[ch] = (by[ch] || 0) + e.m; else sum += e.m; });
    new Set([...Object.keys(by), ...tops]).forEach(ch => { sum += Math.max(by[ch] || 0, topicMin(ch, log, day)); });
    return sum;
  }
  // a long chapter is cut into parts that fit one sitting (up to 30 minutes)
  function chapterParts(id, cfg, cat, log) {
    const total = minutes(id, cfg, cat), k = Math.max(1, Math.ceil(total / Math.min(cfg.mins, 30))), size = Math.ceil(total / k);
    let did = 0; Object.keys(log).forEach(key => { if (key.startsWith('P:' + id + ':') && log[key].on) did += log[key].m; });
    did = Math.max(did, topicMin(id, log)); // the same reading, ticked topic by topic on the course map
    const from = on(log, 'L:' + id) ? k : Math.min(k - 1, Math.floor(did / size + 0.01));
    return { k, size, from, total };
  }

  function reviewsOf(id, st) {
    const { cfg, log } = st, s = st.score[id];
    let iv = cfg.star.includes(id) ? INTERVALS.slice() : INTERVALS.slice(0, 2);
    if (s && s.p >= STRONG) iv = iv.slice(1);
    return iv;
  }
  const revMin = (id, cfg) => cfg.star.includes(id) ? 15 : 10;

  /* → {days:[{d, used, cap, tasks:[{key, kind, ch, m, ...}]}], fits, left, end, today, ids, added} */
  function schedule(st, cat, today) {
    const { cfg, log } = st, { ids, added } = expand(cfg, cat);
    const start = cfg.start > today ? cfg.start : today;
    const last = cfg.exam ? addDays(cfg.exam, -1) : addDays(start, HORIZON);
    const studyDays = []; for (let d = start; d <= last && studyDays.length < HORIZON; d = addDays(d, 1)) if (cfg.days.includes(dow(d))) studyDays.push(d);
    const doneToday = spentOn(today, log);

    const queue = [];
    ids.forEach(id => { const p = chapterParts(id, cfg, cat, log); for (let i = p.from; i < p.k; i++) queue.push({ key: p.k === 1 ? 'L:' + id : 'P:' + id + ':' + p.k + ':' + i, kind: 'learn', ch: id, m: p.size, part: i + 1, of: p.k, last: i === p.k - 1, quick: quick(id, cfg) }); });

    // reviews waiting for a day: {ch, n, due}. The next one is created only when the previous one gets a day.
    const wait = [];
    const nextReview = (id, doneOn, from, prev) => {
      if (!cfg.auto.rev) return;
      const iv = reviewsOf(id, st), n = iv.findIndex((v, i) => i >= from && !on(log, 'R:' + id + ':' + v));
      if (n < 0) return;
      const gap = n ? Math.ceil((iv[n] - iv[n - 1]) / 2) : 0;
      const due = addDays(doneOn, iv[n]), min = prev ? addDays(prev, gap) : due;
      wait.push({ ch: id, v: iv[n], n, due: due > min ? due : min, doneOn });
    };
    ids.forEach(id => {
      const e = log['L:' + id];
      if (e && e.on) {
        if (e.old) { if (cfg.auto.rev && !on(log, 'R:' + id + ':0')) wait.push({ ch: id, v: 0, n: 99, due: start, doneOn: start }); }
        else { const past = Object.keys(log).filter(k => k.startsWith('R:' + id + ':') && log[k].on).map(k => log[k].d).sort(); nextReview(id, e.d, 0, past.pop()); }
      }
      const s = st.score[id];
      if (cfg.auto.weak && s && s.p < WEAK && !on(log, 'W:' + id + ':' + s.d)) wait.push({ ch: id, weak: s.p, key: 'W:' + id + ':' + s.d, due: addDays(s.d, 1), doneOn: s.d });
    });

    const mocks = cfg.auto.mock && cfg.exam && studyDays.length ? ['M:1', 'M:2'].filter(k => !on(log, k)) : [];
    const nFinal = Math.min(mocks.length, studyDays.length >= 5 ? 2 : studyDays.length >= 3 ? 1 : 0);
    const finals = new Map(studyDays.slice(studyDays.length - nFinal).map((d, i) => [d, mocks[mocks.length - nFinal + i]]));
    const courses = [...new Set(ids.map(id => cat.by[id].course))];

    const days = [];
    for (const d of studyDays) {
      const spent = d === today ? doneToday : 0;
      let cap = cfg.mins - spent; const tasks = [];
      const put = t => { tasks.push(t); cap -= t.m; };
      if (finals.has(d) && cap > 0) { const key = finals.get(d); put({ key, kind: 'mock', course: courses[(key === 'M:1' ? 0 : courses.length - 1)], m: Math.min(30, cfg.mins) }); }
      wait.sort((a, b) => (b.weak !== undefined) - (a.weak !== undefined) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
      let revCap = queue.length ? Math.max(cfg.mins / 2, 15) : cfg.mins;
      for (let i = 0; i < wait.length;) {
        const r = wait[i], m = revMin(r.ch, cfg);
        if (r.due > d || m > cap || m > revCap) { i++; continue; }
        wait.splice(i, 1); revCap -= m;
        put({ key: r.key || 'R:' + r.ch + ':' + r.v, kind: r.weak !== undefined ? 'weak' : 'review', ch: r.ch, m, score: r.weak });
        if (!r.key && r.n < 99) nextReview(r.ch, r.doneOn, r.n + 1, d);
      }
      while (queue.length && queue[0].m <= cap + 5) { const t = queue.shift(); put(t); if (t.last) nextReview(t.ch, d, 0); }
      if (tasks.length || d === today) days.push({ d, used: tasks.reduce((s, t) => s + t.m, 0), cap: cfg.mins, tasks });
      if (!queue.length && !wait.length && ![...finals.keys()].some(x => x > d)) break;
    }
    const left = queue.reduce((s, t) => s + t.m, 0);
    const learnDays = days.filter(x => x.tasks.some(t => t.kind === 'learn'));
    return { days, fits: !left, left, leftCh: [...new Set(queue.map(t => t.ch))], ids, added, end: learnDays.length ? learnDays[learnDays.length - 1].d : null, studyDays: studyDays.length, doneToday };
  }

  // when the plan doesn't fit before the exam: the smallest daily time that does, or summaries instead of full chapters
  function suggest(st, cat, today) {
    const tryIt = c => schedule(Object.assign({}, st, { cfg: Object.assign({}, st.cfg, c) }), cat, today).fits;
    if (tryIt({})) return null;
    const out = {};
    for (let m = Math.ceil((st.cfg.mins + 1) / 15) * 15; m <= 240; m += 15) if (tryIt({ mins: m })) { out.mins = m; break; }
    if (!st.cfg.quick && tryIt({ quick: true })) out.quick = true;
    if (st.cfg.days.length < 7 && tryIt({ days: [0, 1, 2, 3, 4, 5, 6] })) out.days = true;
    return out;
  }

  // study days that passed with nothing done since the last activity: shown as "I moved your plan"
  function missed(st, today) {
    const acts = Object.values(st.log).filter(e => e.on && !e.old).map(e => e.d).filter(d => d <= today).sort();
    const from = acts.length ? addDays(acts[acts.length - 1], 1) : st.cfg.start; let n = 0;
    for (let d = from; d < today && n < 99; d = addDays(d, 1)) if (st.cfg.days.includes(dow(d))) n++;
    return n;
  }

  // ---------- state: sanitizing (backup files and cloud copies are untrusted input) and merging ----------
  const ID = /^[nt]?\d\d$/, KEY = /^(L:[nt]?\d\d|T:[nt]?\d\d:[a-z][a-z0-9-]{0,23}|P:[nt]?\d\d:\d{1,2}:\d{1,2}|R:[nt]?\d\d:\d{1,2}|W:[nt]?\d\d:20\d\d-\d\d-\d\d|M:[12])$/;
  const num = (v, lo, hi, d) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;
  const idList = v => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && ID.test(x)))].slice(0, 99) : [];
  function sanitize(x) {
    if (!x || typeof x !== 'object' || !x.cfg || typeof x.cfg !== 'object') return null;
    const c = x.cfg, a = c.auto && typeof c.auto === 'object' ? c.auto : {}, topics = idList(c.topics);
    const days = Array.isArray(c.days) ? [...new Set(c.days.filter(d => Number.isInteger(d) && d >= 0 && d < 7))].sort() : [];
    const st = { v: 1, cfg: {
      t: num(c.t, 0, 9e15, 0), topics, star: idList(c.star), skip: idList(c.skip),
      known: Array.isArray(c.known) ? c.known.filter(k => typeof k === 'string' && /^[a-z]{1,8}$/.test(k)).slice(0, 5) : [],
      level: LEVEL[c.level] && Object.prototype.hasOwnProperty.call(LEVEL, c.level) ? c.level : 'mid', start: isDate(c.start) ? c.start : todayStr(), exam: isDate(c.exam) ? c.exam : '',
      days: days.length ? days : [0, 1, 2, 3, 4], mins: num(c.mins, 15, 240, 45), hour: typeof c.hour === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(c.hour) ? c.hour : '18:00',
      quick: !!c.quick, auto: { pre: a.pre !== false, rev: a.rev !== false, weak: a.weak !== false, done: a.done !== false, mock: a.mock !== false }
    }, log: {}, score: {} };
    Object.keys(x.log && typeof x.log === 'object' ? x.log : {}).slice(0, 1500).forEach(k => { const e = x.log[k]; if (!KEY.test(k) || !e || !isDate(e.d)) return; st.log[k] = { t: num(e.t, 0, 9e15, 0), d: e.d, m: num(e.m, 0, 600, 0), on: !!e.on }; if (e.old) st.log[k].old = true; });
    Object.keys(x.score && typeof x.score === 'object' ? x.score : {}).slice(0, 99).forEach(k => { const e = x.score[k]; if (ID.test(k) && e && isDate(e.d)) st.score[k] = { t: num(e.t, 0, 9e15, 0), d: e.d, p: num(e.p, 0, 100, 0) }; });
    // no topics = no plan, only personal tracking on the course map
    return topics.length || Object.keys(st.log).length || Object.keys(st.score).length || st.cfg.t ? st : null; // a dated empty choice means the plan was deleted
  }
  // last write wins per entry, so two devices that both worked offline keep both sets of ticks
  const newer = (a, b) => !a ? b : !b ? a : a.t !== b.t ? (a.t > b.t ? a : b) : (JSON.stringify(a) >= JSON.stringify(b) ? a : b);
  function merge(a, b) {
    if (!a) return b; if (!b) return a;
    const mix = (x, y) => { const o = {}; [...new Set([...Object.keys(x), ...Object.keys(y)])].sort().forEach(k => { o[k] = newer(x[k], y[k]); }); return o; };
    return { v: 1, cfg: newer(a.cfg, b.cfg), log: mix(a.log, b.log), score: mix(a.score, b.score) };
  }

  // ---------- calendar file (RFC 5545): reminders through the student's own calendar, no server and no e-mail address ----------
  function ics(plan, cfg, title, describe, url, stamp) {
    const tx = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null, len = s => enc.encode(s).length;
    const fold = l => { const out = []; let cur = ''; for (const ch of l) { if (len(cur + ch) > 73) { out.push(cur); cur = ' '; } cur += ch; } out.push(cur); return out.join('\r\n'); };
    const [h, m] = cfg.hour.split(':').map(Number), z = n => String(n).padStart(2, '0');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Networks and Security Hub//Learning map//EN', 'CALSCALE:GREGORIAN'];
    plan.days.filter(x => x.tasks.length).forEach(x => {
      const from = x.d.replace(/-/g, '') + 'T' + z(h) + z(m) + '00';
      L.push('BEGIN:VEVENT', 'UID:' + x.d + '@networks-security-hub.learning-map', 'DTSTAMP:' + stamp, 'DTSTART:' + from, 'DURATION:PT' + Math.max(15, x.used) + 'M', 'SUMMARY:' + tx(title), 'DESCRIPTION:' + tx(x.tasks.map(describe).join('\n') + '\n' + url), 'URL:' + url, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(title), 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }

  return { addDays, diff, dow, isDate, todayStr, makeCatalog, expand, layers, minutes, chapterParts, schedule, suggest, missed, sanitize, merge, ics, WEAK, STRONG };
});
