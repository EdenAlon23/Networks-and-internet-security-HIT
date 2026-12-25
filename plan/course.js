/* The course map (#map, #map-03): the security course as one cable. Four wire pairs are the tracks, each station is a chapter.
   Everyone sees the same map. What a student ticked, and their plan if they have one, is drawn on top of it.
   The content is in course-he.js and course-en.js; the student's state belongs to map.js, which passes itself in as X. */
(function () {
  'use strict';
  const HE = window.LANG === 'he';
  const T = HE ? {
    h1: 'מפת הלמידה לאבטחת רשתות ומרשתת', lead: 'הקורס הוא כבל אחד עם ארבעה זוגות. כל זוג הוא קו לימוד, וכל תחנה עליו היא נושא מההרצאות. בחרו תחנה כדי לראות מה ללמוד בה ובאיזה סדר, וסמנו מה כבר למדתם.',
    map: 'מפת התחנות', count: (n, all, st) => n ? n + ' מתוך ' + all + ' נושאים' : all + ' נושאים ב-' + st + ' תחנות', start: 'להתחיל עם ', go: 'להמשיך עם ', all: 'כל התחנות הושלמו. זה הזמן לשאלות הבדיקה.',
    full: 'הושלמה', of: (n, m) => n + ' מתוך ' + m, topics: n => n + ' נושאים', today: 'היום', need: 'ללמוד קודם', weak: 'לחזק',
    pre: 'ללמוד קודם: ', noPre: 'אפשר להתחיל כאן, אין תחנות קודמות.', opens: 'פותחת את: ', week: w => '. ב-2025 נלמד בשיעור ' + w, date: d => '. בהקלטות 2026: ' + d,
    learn: 'מה ללמוד, לפי הסדר', read: 'קריאה', readOn: 'קריאה על ', slides: 'שקפים ', can: 'בסוף התחנה צריך לדעת', rec: 'דגשים מהשיעור', trapH: 'איפה מתבלבלים', trap: 'טעות: ', ask: 'בדיקה עצמית', chapter: 'לפרק המלא', quiz: 'לבוחן', exam: 'מבחן על הפרק',
    prev: 'הקודמת: ', next: 'הבאה: ', ideas: 'שישה רעיונות שחוזרים בכל הקורס', ideasP: 'אם מבינים אותם, חלק גדול מהתקיפות וההגנות נראה כמו וריאציה על אותו נושא.',
    score: p => 'הציון האחרון שלכם בבוחן: ' + p, add: 'הוספה לתכנית שלי', drop: 'הסרה מהתכנית', inPlan: 'בתכנית שלכם', base: 'בתכנית שלכם, כבסיס לנושאים שבחרתם', on: d => '. הלימוד מתוכנן ל-' + d, onToday: '. הלימוד מתוכנן להיום', done: '. הפרק הושלם',
    foot: 'המפה בנויה על עשר מצגות הקורס ועל הקלטות השיעורים מאוקטובר עד 23 בדצמבר 2026. באוקטובר ובנובמבר נעזרנו רק בשקפים שהוצגו, והשיעורים של 25.11 ו-2.12 עוד חסרים. ההתקדמות נשמרת בדפדפן הזה בלבד, אלא אם התחברתם לחשבון.', noStore: 'הדפדפן חוסם שמירה, ולכן הסימונים ייעלמו כשתסגרו את הדף.', load: 'טוען…', fail: 'המפה לא נטענה. רעננו את הדף כדי לנסות שוב.'
  } : {
    h1: 'Network security learning map', lead: 'The course is one cable with four pairs. Each pair is a track, and each station on it is a topic from the lectures. Pick a station to see what to learn there and in what order, and tick what you’ve learned.',
    map: 'Station map', count: (n, all, st) => n ? n + ' of ' + all + ' topics' : all + ' topics in ' + st + ' stations', start: 'Start with ', go: 'Continue with ', all: 'Every station is done. Time for the self-check questions.',
    full: 'Done', of: (n, m) => n + ' of ' + m, topics: n => n + ' topics', today: 'today', need: 'Learn first', weak: 'needs practice',
    pre: 'Learn first: ', noPre: 'You can start here, nothing comes before it.', opens: 'Leads to: ', week: w => '. Taught in lesson ' + w + ' in 2025', date: d => '. In the 2026 recordings: ' + d,
    learn: 'What to learn, in order', read: 'Read', readOn: 'Read about ', slides: 'Slides ', can: 'By the end you should be able to', rec: 'Emphasized in class', trapH: 'Common mistakes', trap: 'Mistake: ', ask: 'Check yourself', chapter: 'Full chapter', quiz: 'Quiz', exam: 'Chapter exam',
    prev: 'Previous: ', next: 'Next: ', ideas: 'Six ideas that keep coming back', ideasP: 'Once you understand them, many of the attacks and defenses look like variations on the same theme.',
    score: p => 'Your last quiz score: ' + p, add: 'Add to my plan', drop: 'Remove from my plan', inPlan: 'In your plan', base: 'In your plan, as groundwork for the topics you chose', on: d => '. Planned for ' + d, onToday: '. Planned for today', done: '. Chapter done',
    foot: 'The map is built on the course’s ten slide decks and the lesson recordings from October to December 23, 2026. For October and November only the slides shown on screen were used, and the lessons of November 25 and December 2 are still missing. Your progress is saved in this browser only, unless you sign in to an account.', noStore: 'This browser blocks storage, so your ticks disappear when you close the page.', load: 'Loading…', fail: 'The map didn’t load. Refresh the page to try again.'
  };
  let X = null, M = null, by = {}, root = null, cur = null;
  const $ = s => root.querySelector(s);
  // ~...~ marks a formula or command that is always read left to right
  const tx = s => X.esc(s).replace(/~([^~]+)~/g, '<bdi dir="ltr">$1</bdi>'), plain = s => X.esc(s.replace(/~/g, ''));
  const color = s => 'c-' + M.strands[s.strand].color;
  const count = s => s.t.filter(t => X.ticked(s.id, t[0])).length, full = s => count(s) === s.t.length;
  const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString(HE ? 'he-IL' : 'en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }); // short: it has to fit on a station
  const link = (s, text) => '<a href="#map-' + s.id + '"><bdi>' + tx(text || s.short) + '</bdi></a>';

  // ---------- the student's plan, in the terms of the map ----------
  function overlay() {
    const x = X.plan(); if (!x) return null;
    const when = {}; x.p.days.forEach(d => d.tasks.forEach(t => { if (t.ch && !when[t.ch]) when[t.ch] = d.d; }));
    return { when, cfg: x.cfg, has: id => x.p.ids.includes(id), base: id => x.p.added.includes(id), today: x.p.days.length && x.p.days[0].d === X.today() ? x.p.days[0].tasks.map(t => t.ch) : [] };
  }
  // today's task first; otherwise the first open station whose earlier stations are done
  function nextStation(o) {
    const t = o && o.today.map(id => by[id]).find(s => s && !full(s));
    return t || M.stations.find(s => !full(s) && s.pre.every(p => full(by[p]))) || M.stations.find(s => !full(s));
  }

  // ---------- drawing the cable. Coordinates are for a right-to-left page and are mirrored for a left-to-right one ----------
  const NS = 'http://www.w3.org/2000/svg', WIRE = { orange: '#f07d14', green: '#2f9e44', blue: '#2274e0', brown: '#935a30' }, TRACKS = ['recon', 'attack', 'crypto', 'defend'];
  let W = 0, g = null;
  const add = (d, stroke, w, dash) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.style.stroke = stroke; p.setAttribute('stroke-width', w); if (dash) p.setAttribute('stroke-dasharray', dash); g.append(p); };
  const place = (el, x, y) => { el.style.left = (HE ? x : W - x) + 'px'; el.style.top = y + 'px'; };
  const nodeOf = s => $('[data-st="' + s.id + '"]');
  // a twisted pair: one solid and one striped wire that swap places every half turn
  function pair(center, len, col, pitch, amp) {
    const at = (s, sign) => { const [x, y, nx, ny] = center(s), o = sign * amp * Math.cos(Math.PI * s / pitch); return (x + nx * o).toFixed(1) + ' ' + (y + ny * o).toFixed(1); };
    const seg = (a, b, sign) => { let d = 'M' + at(a, sign); for (let s = a + 3; s < b; s += 3) d += 'L' + at(s, sign); return d + 'L' + at(b, sign); };
    const wire = (d, striped) => { add(d, 'rgba(0,0,0,.45)', 9); add(d, striped ? '#fff' : col, 7); if (striped) add(d, col, 7, '5 9'); };
    for (let i = 0, a = 0; a < len; i++, a += pitch) { const b = Math.min(len, a + pitch + 1), up = i % 2 ? -1 : 1; wire(seg(a, b, -up), up > 0 ? true : false); wire(seg(a, b, up), up < 0 ? true : false); }
  }
  // points of a centre line → a function of arc length that also returns the normal
  function along(pts) {
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    let j = 1;
    return [s => { while (j > 1 && len[j - 1] > s) j--; while (j < len.length - 1 && len[j] < s) j++;
      const [x0, y0] = pts[j - 1], [x1, y1] = pts[j], q = len[j] - len[j - 1] || 1, f = (s - len[j - 1]) / q;
      return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, -(y1 - y0) / q, (x1 - x0) / q]; }, len[len.length - 1]];
  }
  const ease = f => f * f * (3 - 2 * f);
  function label(k, fromEdge, y) { const l = document.createElement('div'); l.className = 'cm-lbl'; l.innerHTML = tx(M.strands[k].name) + '<small>' + tx(M.strands[k].line) + '</small>'; l.style.insetInlineStart = fromEdge + 'px'; l.style.top = y + 'px'; $('.cm-map').append(l); }
  function plug(x, y) { // RJ45
    const p = document.createElementNS(NS, 'g'); p.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    p.innerHTML = '<rect x="-96" y="-66" width="104" height="132" rx="7" fill="#c9d6dc" fill-opacity=".45" stroke="#7d8a91" stroke-width="2"/><rect x="-30" y="-28" width="52" height="56" rx="5" fill="none" stroke="#7d8a91" stroke-width="2"/>' + Array.from({ length: 8 }, (_, i) => '<rect x="-94" y="' + (-56 + i * 14.6) + '" width="36" height="8" rx="1" fill="#d9a520" stroke="#8d6a10"/>').join('');
    g.append(p);
  }
  function draw(force) {
    const map = $('.cm-map'), w = map.clientWidth; if (!w || (w === W && force !== true)) return; W = w;
    const svg = $('.cm-map svg'); svg.replaceChildren(); g = document.createElementNS(NS, 'g'); if (!HE) g.setAttribute('transform', 'translate(' + W + ' 0) scale(-1 1)'); svg.append(g);
    root.querySelectorAll('.cm-lbl').forEach(e => e.remove());
    const t = W < 700; map.classList.toggle('tall', t); map.classList.toggle('mid', !t && W < 1000);
    M.stations.forEach(s => { nodeOf(s).style.width = ''; });
    const H = t ? tall() : wide(); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.style.height = H + 'px';
  }
  function wide() {
    const mid = W < 1000, H = 640, cy = 330, yOf = i => 105 + i * 150, end = Math.max(114, W * .115), trunk = mid ? W - 165 : W - Math.max(320, W * .25), fan = W * (mid ? .07 : .1), join = W * (mid ? .05 : .08);
    TRACKS.forEach((k, i) => {
      const y0 = cy + (i - 1.5) * 20, y1 = yOf(i), y2 = cy + (i - 1.5) * 30, pts = [];
      for (let x = trunk + 30; x >= end - 34; x -= 4) pts.push([x, x > trunk - fan ? y0 + (y1 - y0) * ease(Math.min(1, Math.max(0, (trunk - x) / fan))) : x < end + join ? y2 + (y1 - y2) * ease(Math.max(0, (x - end) / join)) : y1]);
      const [c, len] = along(pts); pair(c, len, WIRE[M.strands[k].color], 30, 7);
      label(k, W - trunk + fan * .8, i < 2 ? y1 - 84 : y1 + 34); // on the outer side of the line, away from the fan
      const row = M.stations.filter(s => s.strand === k), hi = trunk - fan - (mid ? 52 : 62), lo = end + join + (mid ? 40 : 48);
      row.forEach((s, n) => place(nodeOf(s), row.length < 3 ? lo + (hi - lo) * (.8 - n * .6) : hi - (hi - lo) * n / (row.length - 1), y1));
    });
    const jh = mid ? 160 : 104; add('M' + (W + 10) + ' ' + cy + 'L' + trunk + ' ' + cy, 'var(--jacket)', jh); add('M' + (W + 10) + ' ' + (cy - jh / 2 + 9) + 'L' + (trunk + 2) + ' ' + (cy - jh / 2 + 9), 'rgba(255,255,255,.14)', 7);
    plug(end - 14, cy);
    M.stations.filter(s => s.strand === 'base').forEach((s, n) => mid ? place(nodeOf(s), W - 80, cy - 32 + n * 66) : place(nodeOf(s), W - (n ? 235 : 82), cy));
    M.stations.filter(s => s.strand === 'lab').forEach(s => place(nodeOf(s), Math.max(56, W * .06), cy + 102));
    return H;
  }
  function tall() {
    const x = W - 24, wd = Math.min(W - 64, 420), runs = []; let y = 10, prev = null;
    M.stations.forEach(s => {
      if (s.strand !== prev) { y += prev ? 56 : 0; label(s.strand, 48, y); runs.push([s.strand, y]); y += 92; prev = s.strand; } else y += 74;
      const el = nodeOf(s); el.style.width = wd + 'px'; el.style.left = (HE ? W - 52 - wd : 52) + 'px'; el.style.top = y + 'px';
    });
    const H = y + 60;
    runs.forEach(([k, a], i) => { const b = i < runs.length - 1 ? runs[i + 1][1] : H, c = M.strands[k].color; c === 'jacket' ? add('M' + x + ' ' + (a - (i ? 0 : 20)) + 'L' + x + ' ' + b, 'var(--jacket)', 30) : pair(s => [x, a + s, 1, 0], b - a, WIRE[c], 30, 7); });
    return H;
  }

  // ---------- the station ----------
  function planLine(s, o) {
    if (!X.cat().by[s.id]) return ''; // a station whose chapter isn't on the site yet can be ticked but not scheduled
    if (!o || !o.has(s.id)) return '<button type="button" class="cm-btn" data-plan="add">' + X.esc(T.add) + '</button>';
    const d = o.when[s.id], base = o.base(s.id);
    return '<p>' + X.esc((base ? T.base : T.inPlan) + (X.isDone(s.id) ? T.done : d === X.today() ? T.onToday : d ? T.on(X.fmt(d, true)) : '') + '.') + '</p>' + (base || o.cfg.topics.length < 2 ? '' : '<button type="button" class="cm-btn" data-plan="drop">' + X.esc(T.drop) + '</button>');
  }
  function show(s) {
    cur = s;
    const i = M.stations.indexOf(s), p = M.stations[i - 1], n = M.stations[i + 1], ch = X.cat().by[s.id], opens = M.stations.filter(x => x.pre.includes(s.id)), el = $('.cm-st');
    const go = ([id, , , sl, at]) => { const sec = ch && [id, at].find(x => ch.secs.includes(x)); return ch ? '#ch-' + s.id + (sec ? '--' + sec : '') : ''; };
    el.className = 'cm-st ' + color(s);
    el.innerHTML = '<div class="cm-head"><div><h2>' + tx(s.name) + '</h2><p class="cm-q">' + tx(s.q) + '</p>' + (ch ? '<p class="cm-links"><a href="#ch-' + s.id + '">' + T.chapter + '</a>' + (ch.quiz ? '<a href="#ch-' + s.id + '--review">' + T.quiz + '</a>' : '') + (window.Exam && Exam.has(s.id) ? '<a href="#exam-' + s.id + '">' + T.exam + '</a>' : '') + '</p>' : '') + '</div>'
      + '<div class="cm-meta"><p>' + tx(s.slides) + (s.week ? X.esc(T.week(s.week)) : '') + (s.date ? X.esc(T.date(s.date)) : '') + '</p><p>' + (s.pre.length ? T.pre + s.pre.map(x => link(by[x])).join(', ') : T.noPre) + '</p>' + (opens.length ? '<p>' + T.opens + opens.map(x => link(x)).join(', ') + '</p>' : '') + (s.lab ? '<p>' + tx(s.lab) + '</p>' : '') + '<div class="cm-plan" aria-live="polite"></div></div></div>'
      + '<div class="cm-body"><div><p class="cm-why">' + tx(s.why) + '</p><h3>' + T.learn + '</h3><ul class="cm-topics">' + s.t.map(t => { const u = go(t); return '<li><label><input type="checkbox" data-t="' + t[0] + '"><span><b>' + tx(t[1]) + '</b><span>' + tx(t[2]) + '</span></span></label>' + (u ? '<a href="' + u + '" aria-label="' + X.esc(T.readOn) + plain(t[1]) + '">' + T.read + '</a>' : '<small>' + T.slides + '<bdi dir="ltr">' + X.esc(t[3] || '') + '</bdi></small>') + '</li>'; }).join('') + '</ul></div>'
      + '<aside>' + (s.rec ? '<h3>' + T.rec + '</h3><ul>' + s.rec.map(x => '<li>' + tx(x) + '</li>').join('') + '</ul>' : '') + '<h3>' + T.can + '</h3><ul>' + s.can.map(x => '<li>' + tx(x) + '</li>').join('') + '</ul><h3>' + T.trapH + '</h3><dl>' + s.trap.map(([a, b]) => '<dt><span>' + T.trap + '</span>' + tx(a) + '</dt><dd>' + tx(b) + '</dd>').join('') + '</dl><h3>' + T.ask + '</h3>' + s.ask.map(([a, b]) => '<details><summary>' + tx(a) + '</summary><p>' + tx(b) + '</p></details>').join('') + '</aside></div>'
      + '<div class="cm-pager">' + (p ? link(p, T.prev + p.short) : '<span></span>') + (n ? link(n, T.next + n.short) : '') + '</div>';
    refresh();
  }
  function refresh() {
    if (!root || !root.isConnected || !cur) return;
    const o = overlay(), all = M.stations.reduce((n, s) => n + s.t.length, 0), n = M.stations.reduce((a, s) => a + count(s), 0), nx = nextStation(o);
    M.stations.forEach(s => {
      const el = nodeOf(s), c = count(s), f = full(s), sc = X.score(s.id), weak = sc && sc.p < PlanCore.WEAK, d = o && !f && o.when[s.id];
      el.querySelector('small').textContent = weak ? T.weak : f ? '✓ ' + T.full : d ? (c ? c + '/' + s.t.length + ' · ' : '') + (d === X.today() ? T.today : day(d)) : c ? T.of(c, s.t.length) : T.topics(s.t.length);
      el.classList.toggle('done', f); el.classList.toggle('mine', !!d);
      const need = cur.pre.includes(s.id) && !f; el.classList.toggle('need', need); need ? el.dataset.need = T.need : delete el.dataset.need;
      s === cur ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current');
    });
    $('.cm-next').innerHTML = '<b>' + X.esc(T.count(n, all, M.stations.length)) + '</b><div class="cm-bar"><i style="width:' + n / all * 100 + '%"></i></div>' + (nx ? link(nx, (n ? T.go : T.start) + nx.name) : X.esc(T.all)) + (X.stored() ? '' : '<p>' + X.esc(T.noStore) + '</p>');
    root.querySelectorAll('[data-t]').forEach(b => { b.checked = X.ticked(cur.id, b.dataset.t); });
    const sc = X.score(cur.id); $('.cm-plan').innerHTML = (sc ? '<p>' + X.esc(T.score(sc.p)) + '</p>' : '') + planLine(cur, o);
  }

  async function page(id) {
    if (!X.cat() || !window.COURSE_MAP) { X.mount('<p class="loading">' + X.esc(T.load) + '</p>'); await X.catalog(); const m = location.hash.match(/^#map(?:-(\d\d))?$/); if (!m) return; id = m[1]; }
    if (!window.COURSE_MAP) return void X.mount('<p class="loading">' + X.esc(T.fail) + '</p>');
    if (!M) { M = COURSE_MAP; by = Object.fromEntries(M.stations.map(s => [s.id, s])); }
    const s = by[id]; if (id && !s) return void X.S.notFound();
    if (!root || !root.isConnected) build();
    show(s || nextStation(overlay()) || M.stations[0]); draw();
    if (s) { const el = $('.cm-st'); el.scrollIntoView(); el.focus({ preventScroll: true }); } else window.scrollTo(0, 0);
  }
  function build() {
    W = 0;
    root = X.mount('<header class="top">' + X.tabs(0) + '<div class="cm-top"><div><h1>' + X.esc(T.h1) + '</h1><p class="lead">' + X.esc(T.lead) + '</p></div><div class="cm-next" aria-live="polite"></div></div></header>'
      + '<nav class="cm-map" aria-label="' + X.esc(T.map) + '"><svg aria-hidden="true"></svg>' + M.stations.map(s => '<a class="cm-node ' + color(s) + '" data-st="' + s.id + '" href="#map-' + s.id + '">' + tx(s.short) + '<small></small></a>').join('') + '</nav>'
      + '<div class="cm-st" tabindex="-1"></div>'
      + '<div class="cm-ideas"><h2>' + X.esc(T.ideas) + '</h2><p class="pl-note">' + X.esc(T.ideasP) + '</p>' + M.ideas.map(([t, d, l]) => '<div class="cm-idea"><div><h3>' + tx(t) + '</h3><p>' + tx(d) + '</p></div><ol>' + l.map(([id, x]) => '<li class="' + color(by[id]) + '"><a href="#map-' + id + '"><b>' + tx(by[id].short) + '</b><span>' + tx(x) + '</span></a></li>').join('') + '</ol></div>').join('') + '</div>'
      + X.account() + '<p class="pl-note">' + X.esc(T.foot) + '</p>', 'cm');
    root.addEventListener('change', e => { const t = e.target.dataset.t; if (t) X.topic(cur.id, t, e.target.checked); });
    root.addEventListener('click', e => { const b = e.target.closest('[data-plan]'); if (!b) return X.act(e); X[b.dataset.plan](cur.id); const again = $('[data-plan]'); if (again) again.focus(); });
    const r = root, ro = new ResizeObserver(() => { r.isConnected ? r === root && draw() : ro.disconnect(); }); ro.observe($('.cm-map'));
  }
  window.CourseMap = { init: x => { X = x; }, page, refresh };
})();
