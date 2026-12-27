/* Practice exams (#exam): one per security chapter and a final exam. Questions live in exam/data-*.js and load only when an exam page opens.
   window.EXAM_DATA = { id: { q: [question, ...] } }, id = chapter id or 'final'. Every text is [en, he], or one string for both. ~...~ marks a run that reads left to right.
   Question: { t, p: points, q, fig? } plus
     mc    o: options, a: index of the right one, e: explanation
     fill  parts: [{ l: label ("___" = where the field goes), a: [accepted answers] } or { l, s: options, a: index }], e
     open  m: model answer, r: rubric lines (equal weight, the student ticks what the answer covered) */
(function () {
  'use strict';
  const HE = window.LANG === 'he', KEY = 'netsec-exams', DRAFT = 'netsec-exam-draft-', FILES = ['data-1.js', 'data-2.js', 'data-final.js'];
  const T = HE ? {
    nav: 'מבחני תרגול', eye: 'מבחני תרגול · אבטחת רשתות ומרשתת', h1: 'מבחנים לפי פרק ומבחן מסכם',
    lead: 'מבחן לכל פרק בקורס, ומבחן מסכם אחד על הכול. בכל מבחן יש שאלות אמריקאיות, שאלות השלמה ושאלות פתוחות. התשובות וההסברים מופיעים רק אחרי שמסיימים.',
    tips: 'טיפים למבחן: רמזים מההרצאות ודגשים מהמצגות', final: 'מבחן מסכם', finalD: 'כל הקורס, כ-18 שאלות', honest: 'השאלות מקוריות ונכתבו לאתר הזה על סמך ההרצאות והשיעורים. אלה לא שאלות ממבחנים קודמים. מספר השאלות במבחן המסכם, והחלוקה לחצי אמריקאיות וחצי כתיבה, נבחרו לפי מה שנאמר בשיעור. הניקוד הוא בחירה שלנו.',
    qs: n => n + ' שאלות', last: s => 'ציון אחרון: ' + s, ch: 'פרק ', of: ' · מבחן', intro: 'ענו על הכול בלי לפתוח את הפרק, ואז לחצו על "סיום ובדיקה". אמריקאיות והשלמות נבדקות לבד. בשאלות הפתוחות משווים לתשובה לדוגמה ומסמנים מה כתבתם. התשובות נשמרות בלשונית הזאת עד שסוגרים אותה.',
    type: { mc: 'אמריקאית', fill: 'השלמה', open: 'פתוחה' }, pts: p => p + ' נק׳', q: 'שאלה ', part: 'סעיף ', choose: 'בחרו', write: 'התשובה שלכם',
    done: 'סיום ובדיקה', sure: n => (n === 1 ? 'שאלה אחת לא נענתה במלואה' : n + ' שאלות לא נענו במלואן') + '. ללחוץ שוב כדי לסיים', again: 'להתחיל מחדש', wipe: 'התשובות יימחקו. ללחוץ שוב כדי לאשר', print: 'הדפסה / PDF', all: 'לכל המבחנים', read: 'לפרק',
    right: 'נכון. ', wrong: 'לא נכון. ', noAns: 'לא נענתה. ', exp: 'תשובה: ', same: 'כתבתי תשובה שקולה', model: 'תשובה לדוגמה', rub: 'סמנו מה הופיע בתשובה שלכם:', score: 'ציון', selfN: 'הציון כולל את הסימונים שלכם בשאלות הפתוחות. עברו עליהן כדי להשלים אותו.', load: 'טוען…', err: 'לא ניתן לטעון את המבחן. רעננו את הדף כדי לנסות שוב.', btn: 'מבחן על הפרק', fig: 'תרשים לשאלה'
  } : {
    nav: 'Practice exams', eye: 'Practice exams · Network and Internet Security', h1: 'Exams by chapter, and a final exam',
    lead: 'One exam for every chapter of the course, and one final exam on everything. Each has multiple choice, completion and open questions. Answers and explanations appear only when you finish.',
    tips: 'Exam tips: hints from the lectures and points from the slides', final: 'Final exam', finalD: 'The whole course, about 18 questions', honest: 'The questions are original, written for this site from the lectures and lessons. They are not questions from past exams. The number of questions in the final, and its split into half multiple choice and half written, follow what was said in class. The points are our own choice.',
    qs: n => n + ' questions', last: s => 'Last score: ' + s, ch: 'Chapter ', of: ' · exam', intro: 'Answer everything without opening the chapter, then press "Finish and check". Multiple choice and completion are checked for you. For open questions, compare with the model answer and tick what you wrote. Your answers stay in this tab until you close it.',
    type: { mc: 'Multiple choice', fill: 'Completion', open: 'Open' }, pts: p => p + ' pts', q: 'Question ', part: 'Part ', choose: 'Choose', write: 'Your answer',
    done: 'Finish and check', sure: n => (n === 1 ? '1 question is' : n + ' questions are') + ' not fully answered. Press again to finish', again: 'Start over', wipe: 'This deletes your answers. Press again to confirm', print: 'Print / PDF', all: 'All exams', read: 'Read the chapter',
    right: 'Correct. ', wrong: 'Not correct. ', noAns: 'Not answered. ', exp: 'Answer: ', same: 'My answer means the same', model: 'Model answer', rub: 'Tick what your answer covered:', score: 'Score', selfN: 'The score includes your own ticks on the open questions. Go over them to complete it.', load: 'Loading…', err: 'Could not load the exam. Refresh the page to try again.', btn: 'Chapter exam', fig: 'Diagram for the question'
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const raw = p => (Array.isArray(p) ? p[HE ? 1 : 0] : p);
  // data is written as plain text: everything is escaped, then ~ltr~, `code` and line breaks are added
  const tx = p => esc(raw(p)).replace(/~([^~]+)~/g, (_, t) => '<bdi dir="ltr"' + (t.length < 25 ? ' class="nw"' : '') + '>' + t + '</bdi>').replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>').replace(/\n/g, '<br>');
  // a model answer written as "1. ... 2. ..." gets one line per step
  const steps = p => { const s = raw(p); return tx(s.startsWith('1. ') ? s.replace(/ (?=[2-9]\. )/g, '\n') : s); };
  const plain = p => raw(p).replace(/[~`]/g, '');
  // in a number or an address the point, the minus and the slash carry meaning (99.9 is not 999, 9 is not .9). Only thousands commas, spaces and a % are optional
  const number = s => s.toLowerCase().replace(/[−–]/g, '-').replace(/[\s'"`()\[\]]+/g, '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.').replace(/[.%]+$/, '');
  const norm = s => /\d/.test(s) ? number(String(s)) : String(s).toLowerCase().replace(/[\s,.;:'"`´׳״’()\[\]{}\-–_/\\]+/g, '').replace(/^ה(?=[א-ת]{3})/, '');
  // stores are passed by name: when the browser blocks storage, even reading window.sessionStorage throws
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const jget = (st, k, d) => { try { const v = JSON.parse(window[st].getItem(k)); return isObj(v) ? v : d; } catch (e) { return d; } };
  const jset = (st, k, v) => { try { window[st].setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked: the exam still works */ } };
  let S, loading;

  // ---------- diagrams: "name the boxes" and "what runs on each arrow", as described in class ----------
  const bx = (x, y, s, w = 60) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="40" rx="8" class="xf-b"/><text x="' + (x + w / 2) + '" y="' + (y + 25) + '" text-anchor="middle" class="xf-t">' + s + '</text>';
  const ln = d => '<path d="' + d + '" class="xf-l" marker-end="url(#ar)"/>', plus = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="14" class="xf-b"/><text x="' + x + '" y="' + (y + 6) + '" text-anchor="middle" class="xf-t">||</text>';
  const num = (x, y, n) => '<circle cx="' + x + '" cy="' + y + '" r="11" class="xf-n"/><text x="' + x + '" y="' + (y + 5) + '" text-anchor="middle" class="xf-nt">' + n + '</text>';
  const lbl = (x, y, s) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" class="xf-t">' + s + '</text>';
  const svg = (w, h, s) => '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" direction="ltr" role="img" aria-label="' + esc(T.fig) + '">' + s + '</svg>';
  const pgpLines = ln('M60 90H303') + ln('M75 90V180H88') + ln('M150 180H198') + ln('M260 180H320V107') + ln('M334 90H368') + ln('M430 90H488') + ln('M550 90H623') + ln('M654 90H738') + ln('M520 34V68') + ln('M455 180H488') + ln('M550 180H640V107') + ln('M230 238V202') + ln('M520 238V202')
    + lbl(520, 26, 'Ks') + lbl(438, 185, 'Ks') + bx(10, 70, 'M', 50) + plus(320, 90) + plus(640, 90);
  const FIG = {
    pgpBoxes: () => svg(750, 270, pgpLines + bx(90, 160, '') + bx(200, 160, '') + bx(370, 70, '') + bx(490, 70, '') + bx(490, 160, '') + num(120, 180, 1) + num(230, 180, 2) + num(400, 90, 3) + num(520, 90, 4) + num(520, 180, 5) + num(230, 251, 6) + num(520, 251, 7)),
    pgpArrows: () => svg(750, 270, pgpLines + bx(90, 160, 'H') + bx(200, 160, 'E') + bx(370, 70, 'ZIP') + bx(490, 70, 'E') + bx(490, 160, 'E') + num(174, 180, 1) + num(290, 180, 2) + num(351, 90, 3) + num(588, 90, 4) + num(595, 180, 5) + num(520, 251, 6) + lbl(230, 256, 'PRa')),
    sig: () => svg(620, 210, ln('M70 60H543') + ln('M90 60V140H118') + ln('M180 140H298') + ln('M360 140H560V77') + ln('M330 180V162') + ln('M574 60H612') + plus(560, 60) + bx(10, 40, '', 60) + bx(120, 120, '') + bx(300, 120, '') + num(40, 60, 1) + num(150, 140, 2) + num(240, 140, 3) + num(330, 140, 4) + num(330, 191, 5) + num(460, 140, 6))
  };

  // ---------- data ----------
  function data() {
    return loading || (loading = Promise.all(FILES.map(f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'exam/' + f; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(f)); }; document.head.appendChild(s); })))
      .then(() => window.EXAM_DATA).catch(e => { loading = null; throw e; }));
  }
  const ORDER = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '12', '10', '11'];
  const title = id => (id === 'final' ? T.final : S.cT(S.getCh(id)));

  // ---------- list of exams ----------
  function list(D) {
    const last = jget('localStorage', KEY, {}), sc = id => (last[id] && Number.isFinite(last[id].s) ? '<span class="meta">' + T.last(last[id].s) + '</span>' : '');
    const card = (id, d) => '<a class="card" href="#exam-' + id + '"><span class="num">' + (id === 'final' ? '★' : T.ch + id) + '</span><b>' + esc(title(id)) + '</b><small>' + d + '</small>' + sc(id) + '</a>';
    return '<header class="top"><div class="eyebrow">' + T.eye + '</div><h1>' + T.h1 + '</h1><p class="lead">' + T.lead + '</p><div class="sum-acts"><a class="pri" href="#exam-final">' + T.final + '</a><a href="#ch-t02">' + T.tips + '</a></div></header>'
      + '<div class="cards">' + ORDER.filter(id => D[id]).map(id => card(id, T.qs(D[id].q.length))).join('') + card('final', T.finalD) + '</div><p class="note">' + T.honest + '</p>';
  }

  // ---------- one exam ----------
  const field = (i, k, part) => {
    const id = 'x' + i + '-' + k, name = esc(plain(part.l).replace('___', '…'));
    const f = part.s ? '<select id="' + id + '" data-i="' + i + '" data-k="' + k + '" aria-label="' + name + '"><option value="">' + T.choose + '…</option>' + part.s.map((o, n) => '<option value="' + n + '">' + esc(plain(o)) + '</option>').join('') + '</select>'
      : '<input id="' + id + '" data-i="' + i + '" data-k="' + k + '" type="text" dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="' + name + '">';
    const l = tx(part.l);
    return '<li>' + (l.includes('___') ? l.replace('___', () => f) : l + ' ' + f) + '<div class="x-res" hidden></div></li>';
  };
  function ask(q, i) {
    const h = '<div class="x-h"><b>' + T.q + (i + 1) + '</b><span>' + T.type[q.t] + ' · ' + T.pts(q.p) + '</span></div><div class="x-q" id="xq' + i + '">' + tx(q.q) + '</div>' + (q.fig ? '<figure class="x-fig" tabindex="0">' + FIG[q.fig]() + '</figure>' : '');
    if (q.t === 'mc') return h + '<div class="x-opts" role="radiogroup" aria-labelledby="xq' + i + '">' + q.ord.map(k => '<label><input type="radio" name="x' + i + '" value="' + k + '" data-i="' + i + '"><span>' + tx(q.o[k]) + '</span></label>').join('') + '</div><div class="x-res" hidden></div>';
    if (q.t === 'fill') return h + '<ol class="x-fill' + (q.fig ? ' x-num' : '') + '">' + q.parts.map((p, k) => field(i, k, p)).join('') + '</ol><div class="x-res x-exp" hidden></div>';
    return h + '<textarea data-i="' + i + '" rows="6" dir="auto" aria-labelledby="xq' + i + '" placeholder="' + T.write + '"></textarea><div class="x-res" hidden></div>';
  }
  const okPart = (p, v) => (p.s ? v !== '' && v != null && +v === p.a : !!norm(v || '') && p.a.some(x => norm(x) === norm(v)));
  function points(q, a, m) {
    if (q.t === 'mc') return a !== undefined && +a === q.a ? q.p : 0;
    if (q.t === 'fill') return q.p * q.parts.filter((p, k) => okPart(p, (a || {})[k]) || (m || {})[k]).length / q.parts.length;
    return q.p * q.r.filter((_, k) => (m || {})[k]).length / q.r.length;
  }
  const full = (q, a) => (q.t === 'mc' ? a !== undefined : q.t === 'fill' ? q.parts.every((_, k) => a && String(a[k] || '').trim() !== '') : !!(a && a.trim()));

  // a saved draft is used only if it fits the exam; an entry of the wrong kind is dropped
  function draft(st, ex) {
    if (!st || !isObj(st.a) || !isObj(st.m) || !Array.isArray(st.ord) || st.ord.length !== ex.q.length) return null;
    if (!ex.q.every((q, i) => q.t !== 'mc' || (Array.isArray(st.ord[i]) && st.ord[i].length === q.o.length && q.o.every((_, k) => st.ord[i].includes(k))))) return null;
    ex.q.forEach((q, i) => { const a = st.a[i]; if (q.t === 'mc' ? !q.o.some((_, k) => String(k) === a) : q.t === 'fill' ? !isObj(a) : typeof a !== 'string') delete st.a[i]; if (!isObj(st.m[i])) delete st.m[i]; });
    return st;
  }
  function paper(w, id, ex) {
    const dk = DRAFT + id, shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // st: a = answers, m = the student's own ticks, ord = option order, done = checked
    let st = draft(jget('sessionStorage', dk, null), ex);
    if (!st) st = { a: {}, m: {}, ord: ex.q.map(q => (q.t === 'mc' ? shuffle(q.o.map((_, k) => k)) : 0)), done: false };
    const Q = ex.q.map((q, i) => Object.assign({}, q, { ord: st.ord[i] })), save = () => jset('sessionStorage', dk, st);
    w.innerHTML = '<header class="top"><div class="eyebrow">' + (id === 'final' ? T.eye : T.ch + id + T.of) + '</div><h1>' + esc(id === 'final' ? T.final : title(id)) + '</h1><p class="lead">' + T.intro + '</p><div class="sum-acts">' + (id === 'final' ? '<a href="#ch-t02">' + T.tips + '</a>' : '<a href="#ch-' + id + '">' + T.read + '</a>') + '<a href="#exam">' + T.all + '</a><button type="button" class="x-print">' + T.print + '</button></div></header>'
      + '<form class="x-form" novalidate>' + Q.map((q, i) => '<section class="x-item" data-n="' + i + '">' + ask(q, i) + '</section>').join('') + '<div class="x-end"><button type="submit" class="x-go">' + T.done + '</button><button type="button" class="x-again">' + T.again + '</button><p class="x-score" role="status" tabindex="-1"></p></div></form>';
    const form = w.querySelector('form'), go = w.querySelector('.x-go'), out = w.querySelector('.x-score');
    const item = i => form.querySelector('[data-n="' + i + '"]');
    // put saved answers back
    Q.forEach((q, i) => {
      const a = st.a[i]; if (a === undefined) return;
      if (q.t === 'mc') { const r = item(i).querySelector('input[value="' + a + '"]'); if (r) r.checked = true; }
      else if (q.t === 'fill') item(i).querySelectorAll('[data-k]').forEach(f => { f.value = a[f.dataset.k] || ''; });
      else item(i).querySelector('textarea').value = a;
    });
    const total = () => {
      const s = Math.round(Q.reduce((n, q, i) => n + points(q, st.a[i], st.m[i]), 0)), max = Q.reduce((n, q) => n + q.p, 0);
      out.innerHTML = '<b>' + T.score + ': <bdi dir="ltr">' + s + ' / ' + max + '</bdi></b> ' + T.selfN;
      const all = jget('localStorage', KEY, {}); all[id] = { s, d: new Date().toISOString().slice(0, 10) }; jset('localStorage', KEY, all);
    };
    const tick = (i, k, label) => '<label class="x-tick"><input type="checkbox" data-m="' + i + '" data-r="' + k + '"' + ((st.m[i] || {})[k] ? ' checked' : '') + '> <span>' + label + '</span></label>';
    function check() {
      st.done = true; form.classList.add('checked');
      form.querySelectorAll('input[data-i],select,textarea').forEach(f => { f.disabled = true; });
      Q.forEach((q, i) => {
        const el = item(i), a = st.a[i];
        if (q.t === 'mc') {
          el.querySelectorAll('label').forEach(l => { const v = +l.firstChild.value; if (v === q.a) l.classList.add('ok'); else if (String(v) === String(a)) l.classList.add('bad'); });
          const r = el.querySelector('.x-res'); r.hidden = false; r.innerHTML = '<b>' + (a === undefined ? T.noAns : +a === q.a ? T.right : T.wrong) + '</b>' + tx(q.e);
        } else if (q.t === 'fill') {
          el.querySelectorAll('li').forEach((li, k) => {
            const p = q.parts[k], v = (a || {})[k], ok = okPart(p, v), r = li.querySelector('.x-res'); li.classList.add(ok ? 'ok' : 'bad'); r.hidden = false;
            r.innerHTML = ok ? '<b>' + T.right + '</b>' : '<b>' + (v ? T.wrong : T.noAns) + '</b>' + T.exp + '<bdi>' + (p.s ? tx(p.s[p.a]) : esc(p.show ? raw(p.show) : p.a[0])) + '</bdi>' + (v && !p.s ? tick(i, k, T.same) : '');
          });
          const r = el.querySelector('.x-exp'); r.hidden = false; r.innerHTML = tx(q.e);
        } else {
          const r = el.querySelector('.x-res'); r.hidden = false;
          r.innerHTML = '<b>' + T.model + '</b><p>' + steps(q.m) + '</p><b>' + T.rub + '</b>' + q.r.map((x, k) => tick(i, k, tx(x))).join('');
        }
      });
      go.hidden = true; total(); save();
    }
    form.addEventListener('input', e => {
      const f = e.target, i = f.dataset.i;
      if (f.dataset.m !== undefined) { const m = st.m[f.dataset.m] || (st.m[f.dataset.m] = {}); if (f.checked) m[f.dataset.r] = 1; else delete m[f.dataset.r]; total(); return save(); }
      if (i === undefined) return;
      if (f.dataset.k !== undefined) (st.a[i] || (st.a[i] = {}))[f.dataset.k] = f.value; else st.a[i] = f.value;
      go.textContent = T.done; go.dataset.armed = ''; save();
    });
    // Enter in a text field must not end the exam by accident
    form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); });
    form.addEventListener('submit', e => {
      e.preventDefault(); if (st.done) return;
      const miss = Q.filter((q, i) => !full(q, st.a[i])).length;
      if (miss && !go.dataset.armed) { go.dataset.armed = '1'; go.textContent = T.sure(miss); return; }
      check(); out.focus({ preventScroll: true }); out.scrollIntoView({ block: 'center' });
    });
    // two presses while there are unchecked answers: the button sits next to "Finish"
    const again = w.querySelector('.x-again');
    again.onclick = () => { if (!st.done && Object.keys(st.a).length && !again.dataset.armed) { again.dataset.armed = '1'; again.textContent = T.wipe; setTimeout(() => { again.dataset.armed = ''; again.textContent = T.again; }, 4000); return; } try { sessionStorage.removeItem(dk); } catch (e) {} paper(w, id, ex); window.scrollTo(0, 0); };
    w.querySelector('.x-print').onclick = () => window.print();
    if (st.done) check();
  }

  window.Exam = {
    nav: T.nav, has: id => ORDER.includes(id),
    init: s => { S = s; },
    async page(id, stale) {
      const w = document.createElement('div'); w.className = 'wrap exam'; w.innerHTML = '<div class="loading">' + T.load + '</div>';
      S.main.innerHTML = ''; S.main.appendChild(w); window.scrollTo(0, 0);
      let D; try { D = await data(); } catch (e) { if (!stale()) w.innerHTML = '<p class="loading">' + T.err + '</p>'; return; }
      if (stale()) return;
      if (!id) w.innerHTML = list(D); else paper(w, id, D[id]);
    },
    // a link from the chapter to its exam
    hook(w, id) { if (!ORDER.includes(id)) return; [w.querySelector('header.top'), w.querySelector('.sum-end')].forEach(at => { if (!at) return; const a = document.createElement('a'); a.className = 'sum-btn x-btn'; a.href = '#exam-' + id; a.textContent = '✎ ' + T.btn; at.appendChild(a); }); },
    // signing out or resetting progress must not leave one student's exams for the next
    clear() { try { localStorage.removeItem(KEY); Object.keys(sessionStorage).filter(k => k.startsWith(DRAFT)).forEach(k => sessionStorage.removeItem(k)); } catch (e) {} }
  };
})();
