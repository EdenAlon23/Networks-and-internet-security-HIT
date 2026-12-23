/* The personal layer: tracking, the plan pages (#plan, #plan-edit), storage and the hooks into the rest of the site.
   Planning rules live in core.js, cloud sync in sync.js and the course map (#map) in course.js. */
(function () {
  'use strict';
  const C = window.PlanCore, KEY = 'netsec-plan', HE = window.LANG === 'he';
  const T = HE ? {
    nav: 'מפת הלמידה', eye: 'מפת הלמידה', tabs: ['מפת הקורס', 'התכנית שלי'], h1: 'התכנית שלי', newH: 'בניית תכנית אישית', editH: 'עריכת התכנית',
    lead: 'בחרו מה ללמוד ומתי יש לכם זמן, והתכנית תסדר את הנושאים לפי הסדר הנכון ותבנה לוח זמנים שמתעדכן לבד.',
    homeH: 'מפת הלמידה', homeP: 'כל קורס אבטחת הרשתות על מפה אחת. מסמנים מה למדתם, ומי שרוצה מקבל גם תכנית יומית לפי הנושאים ותאריך המבחן.', homeMap: 'למפת הקורס', homeGo: 'לבניית תכנית אישית', homeOpen: 'לתכנית שלי', homeToday: (n, m) => 'להיום: ' + n + (n === 1 ? ' משימה' : ' משימות') + ', ' + m + ' דקות.', homeFree: 'אין משימות להיום.',
    goal: 'מה המטרה?', gAll: 'כל קורס ', gBoth: 'שני הקורסים', gNone: 'ניקוי הבחירה',
    topics: 'אילו נושאים?', topicsP: 'סמנו כוכב ליד נושא שקשה לכם. הוא יקבל יותר זמן וחזרה נוספת.', selAll: 'בחירת הכל', selNone: 'ניקוי', star: 'נושא קשה: ', noTopic: 'בחרו לפחות נושא אחד.',
    known: 'כבר למדתי', added: 'נוסף כבסיס', addedP: 'הנושאים שבחרתם נשענים על אלה, לכן הוספתי אותם לפניהם. לחצו על נושא שאתם כבר יודעים כדי להוריד אותו.',
    level: 'מה הרמה שלכם בחומר?', lv: { new: 'חדש לי', mid: 'מכיר חלק', rev: 'חזרה לפני מבחן' },
    when: 'מתי לומדים?', exam: 'תאריך המבחן', examP: 'לא חובה', start: 'מתחילים ב-', mins: 'זמן ביום לימוד', minU: ' דקות', hour: 'שעת לימוד', hourP: 'לתזכורות ביומן', days: 'ימי לימוד', dn: ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'שבת'],
    autoH: 'מה יקרה אוטומטית?', autoP: 'ימים שפספסתם נפרסים מחדש תמיד. את השאר אפשר לכבות.',
    auto: { pre: ['השלמת בסיס', 'מוסיף לפני כל נושא את מה שהוא נשען עליו.'], rev: ['חזרות מרווחות', 'סיכום ובוחן קצר יומיים ושבוע אחרי שסיימתם פרק.'], weak: ['חיזוק לפי הבוחן', 'ציון מתחת ל-70 מוסיף תרגול ליום הלימוד הבא. ציון מעל 90 חוסך חזרה.'], done: ['סימון אוטומטי', 'ציון 70 ומעלה בבוחן הפרק מסמן את הפרק ואת החזרה כהושלמו.'], mock: ['תרגול מסכם', 'שומר את שני ימי הלימוד האחרונים לפני המבחן לשאלות מעורבות.'] },
    quick: 'מסלול מקוצר', quickP: 'סיכום ובוחן במקום הפרק המלא, חוץ מנושאים עם כוכב.',
    save: 'יצירת התכנית', saveE: 'שמירת השינויים', cancel: 'ביטול',
    pv: (n, h, end) => n + ' נושאים, בערך ' + h + ' שעות לימוד. ' + (end ? 'מסיימים ללמוד ב-' + end + '.' : ''), pvNo: 'התכנית לא נכנסת לפני המבחן. אפשר ליצור אותה ולבחור התאמה, או לשנות כאן.', pvPast: 'תאריך המבחן כבר עבר.', pvStart: 'תאריך ההתחלה אחרי המבחן.',
    toExam: 'ימים למבחן', doneT: 'נושאים הושלמו', endT: 'סיום הלימוד', leftT: 'שעות שנשארו',
    today: 'היום', todayNone: 'אין משימות להיום.', todayDone: 'סיימתם את המשימות של היום.', next: 'המפגש הבא: ', allDone: 'סיימתם את כל התכנית.', from: 'התכנית מתחילה ב-',
    missed: n => (n === 1 ? 'יום לימוד אחד עבר' : n + ' ימי לימוד עברו') + ' בלי התקדמות. פרסתי מחדש את מה שנשאר.',
    noFit: (h, n) => 'בקצב הזה יישארו בערך ' + h + ' שעות לימוד (' + (n === 1 ? 'נושא אחד' : n + ' נושאים') + ') בלי מקום לפני המבחן.', fixM: m => 'ללמוד ' + m + ' דקות ביום', fixQ: 'לעבור למסלול מקוצר', fixD: 'ללמוד בכל ימות השבוע', fixE: 'לערוך את הבחירה', noFix: 'אין שינוי יחיד שמספיק. כדאי להוריד נושאים.',
    past: 'תאריך המבחן עבר. עדכנו תאריך כדי להמשיך לתכנן.',
    map: 'הנושאים שלי', mapP: 'קו מחבר נושא למה שנבנה עליו. מתחילים מלמעלה.', key: { done: 'הושלם', now: 'היום', weak: 'דורש חיזוק', base: 'נוסף כבסיס' }, nDone: 'הושלם', nWeak: p => 'ציון ' + p + ', דורש חיזוק', nNow: 'היום', nNo: 'אין מקום לפני המבחן',
    sched: 'לוח הזמנים', more: 'להצגת כל הימים', of: ' מתוך ', part: 'חלק ',
    k: { learn: 'לימוד', quick: 'סיכום ובוחן', review: 'חזרה: סיכום ובוחן', weak: p => 'חיזוק אחרי ציון ' + p, mock: 'תרגול מסכם: ' },
    tools: 'תזכורות, גיבוי וסנכרון', calH: 'תזכורות ביומן', calP: 'קובץ עם כל ימי הלימוד ותזכורת רבע שעה לפני, ל-Google Calendar, Outlook או Apple. אם התכנית משתנה, הורידו קובץ חדש.', cal: 'הורדה ליומן', calT: 'לימוד רשתות ואבטחה',
    bakH: 'גיבוי', bakP: 'התכנית וההתקדמות נשמרות בדפדפן הזה. קובץ גיבוי מעביר אותן למחשב אחר.', bak: 'הורדת גיבוי', res: 'טעינת גיבוי', resBad: 'הקובץ הזה לא גיבוי של התכנית.', resOk: 'הגיבוי נטען.',
    synH: 'סנכרון בין מכשירים', synP: 'בלי הרשמה, בלי שם ובלי מייל. התכנית וההתקדמות מוצפנות בדפדפן לפני שהן נשלחות, ורק מי שמחזיק את הקוד יכול לפתוח אותן.', synOn: 'הפעלת סנכרון', synCode: 'הקוד שלכם. שמרו אותו: אי אפשר לשחזר אותו, וכל מי שמחזיק בו רואה ועורך את התכנית.', copy: 'העתקה', copied: 'הועתק', synOff: 'ניתוק המכשיר הזה', synDel: 'מחיקת העותק בענן',
    join: 'יש לכם כבר קוד?', joinL: 'קוד סנכרון', joinGo: 'טעינה', joinBad: 'הקוד לא תקין. יש בו 20 אותיות וספרות.', joinNone: 'לא נמצאה תכנית עם הקוד הזה.', joinRep: 'התכנית שבענן תחליף את הבחירות במכשיר הזה. הסימונים משני המקומות יישמרו.',
    st: { busy: 'מסנכרן…', ok: 'מסונכרן', offline: 'אין חיבור. נסנכרן כשיחזור.', quota: 'הסנכרון עמוס כרגע. ננסה שוב מאוחר יותר.', server: 'הסנכרון נכשל. הכול שמור במכשיר הזה.', gone: 'העותק בענן נמחק ממכשיר אחר. מה שיש במכשיר הזה נשאר.', conflict: 'הסנכרון נכשל. ננסה שוב.' },
    edit: 'עריכה', print: 'הדפסה', del: 'מחיקת התכנית', sure: 'ללחוץ שוב כדי לאשר', load: 'טוען…', noStore: 'הדפדפן חוסם שמירה, ולכן ההתקדמות תיעלם כשתסגרו את הדף. אפשר להוריד גיבוי מהתכנית.', tick: 'סימון כהושלם: '
  } : {
    nav: 'Learning map', eye: 'Learning map', tabs: ['Course map', 'My plan'], h1: 'My plan', newH: 'Build a personal plan', editH: 'Edit your plan',
    lead: 'Choose what to study and when you have time. The plan puts the topics in the right order and builds a schedule that keeps itself up to date.',
    homeH: 'Learning map', homeP: 'The whole network security course on one map. Tick what you’ve learned and, if you like, get a daily plan from your topics and exam date.', homeMap: 'Course map', homeGo: 'Build a personal plan', homeOpen: 'Open my plan', homeToday: (n, m) => 'Today: ' + n + (n === 1 ? ' task, ' : ' tasks, ') + m + ' minutes.', homeFree: 'Nothing planned for today.',
    goal: 'What is the goal?', gAll: 'All of ', gBoth: 'Both courses', gNone: 'Clear selection',
    topics: 'Which topics?', topicsP: 'Star a topic you find hard. It gets more time and one more review.', selAll: 'Select all', selNone: 'Clear', star: 'Hard topic: ', noTopic: 'Choose at least one topic.',
    known: 'I already took', added: 'Added as groundwork', addedP: 'Your topics build on these, so they come first. Click one you already know to remove it.',
    level: 'How well do you know the material?', lv: { new: 'New to me', mid: 'Know some of it', rev: 'Revising for an exam' },
    when: 'When do you study?', exam: 'Exam date', examP: 'Optional', start: 'Start on', mins: 'Time per study day', minU: ' minutes', hour: 'Study time', hourP: 'For calendar reminders', days: 'Study days', dn: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    autoH: 'What happens automatically?', autoP: 'Missed days are always spread out again. You can turn off the rest.',
    auto: { pre: ['Add the groundwork', 'Puts what a topic builds on before it.'], rev: ['Spaced reviews', 'A summary and a short quiz two days and a week after you finish a chapter.'], weak: ['Extra practice from quizzes', 'A score under 70 adds practice on the next study day. Over 90 saves you a review.'], done: ['Automatic ticks', 'Scoring 70 or more in a chapter quiz marks the chapter and its review as done.'], mock: ['Final practice', 'Keeps the last two study days before the exam for mixed questions.'] },
    quick: 'Short track', quickP: 'Summary and quiz instead of the full chapter, except for starred topics.',
    save: 'Create the plan', saveE: 'Save changes', cancel: 'Cancel',
    pv: (n, h, end) => n + (n === 1 ? ' topic' : ' topics') + ', about ' + h + ' hours of study. ' + (end ? 'Studying ends on ' + end + '.' : ''), pvNo: 'This doesn’t fit before the exam. Create it and pick an adjustment, or change it here.', pvPast: 'The exam date has passed.', pvStart: 'The start date is after the exam.',
    toExam: 'days to the exam', doneT: 'topics done', endT: 'studying ends', leftT: 'hours left',
    today: 'Today', todayNone: 'Nothing planned for today.', todayDone: 'You finished today’s tasks.', next: 'Next session: ', allDone: 'You finished the whole plan.', from: 'The plan starts on ',
    missed: n => (n === 1 ? 'One study day' : n + ' study days') + ' passed without progress. What’s left has been spread out again.',
    noFit: (h, n) => 'At this pace, about ' + h + ' hours of study (' + (n === 1 ? 'one topic' : n + ' topics') + ') won’t fit before the exam.', fixM: m => 'Study ' + m + ' minutes a day', fixQ: 'Switch to the short track', fixD: 'Study every day of the week', fixE: 'Edit my choices', noFix: 'No single change is enough. Consider removing topics.',
    past: 'The exam date has passed. Set a new date to keep planning.',
    map: 'My topics', mapP: 'A line connects a topic to what builds on it. Start at the top.', key: { done: 'Done', now: 'Today', weak: 'Needs practice', base: 'Added as groundwork' }, nDone: 'Done', nWeak: p => 'Scored ' + p + ', needs practice', nNow: 'Today', nNo: 'Doesn’t fit before the exam',
    sched: 'Schedule', more: 'Show every day', of: ' of ', part: 'Part ',
    k: { learn: 'Study', quick: 'Summary and quiz', review: 'Review: summary and quiz', weak: p => 'Extra practice after scoring ' + p, mock: 'Final practice: ' },
    tools: 'Reminders, backup and sync', calH: 'Calendar reminders', calP: 'A file with every study day and a reminder 15 minutes before, for Google Calendar, Outlook or Apple. If the plan changes, download a new file.', cal: 'Download for calendar', calT: 'Study networks and security',
    bakH: 'Backup', bakP: 'Your plan and progress are saved in this browser. A backup file moves them to another computer.', bak: 'Download backup', res: 'Load backup', resBad: 'This file isn’t a plan backup.', resOk: 'Backup loaded.',
    synH: 'Sync between devices', synP: 'No sign-up, name or email. Your plan and progress are encrypted in your browser before they are sent, and only someone with the code can open them.', synOn: 'Turn on sync', synCode: 'Your code. Keep it: it can’t be recovered, and anyone who has it can see and edit the plan.', copy: 'Copy', copied: 'Copied', synOff: 'Disconnect this device', synDel: 'Delete the cloud copy',
    join: 'Already have a code?', joinL: 'Sync code', joinGo: 'Load', joinBad: 'That code isn’t valid. It has 20 letters and digits.', joinNone: 'No plan was found for this code.', joinRep: 'The cloud plan replaces the choices on this device. Ticks from both places are kept.',
    st: { busy: 'Syncing…', ok: 'Synced', offline: 'No connection. It will sync when you’re back online.', quota: 'Sync is busy right now. It will try again later.', server: 'Sync failed. Everything is saved on this device.', gone: 'The cloud copy was deleted from another device. What’s on this device stays.', conflict: 'Sync failed. It will try again.' },
    edit: 'Edit', print: 'Print', del: 'Delete the plan', sure: 'Click again to confirm', load: 'Loading…', noStore: 'This browser blocks storage, so your progress disappears when you close the page. You can download a backup from your plan.', tick: 'Mark as done: '
  };

  let S = null, cat = null, catP = null, st = null, cloud = null, cloudMsg = '', flash = '', stored = true, quiet = false, showAll = false, pre = null;
  const planned = () => !!st && st.cfg.topics.length > 0; // without topics the state is tracking only
  const today = () => C.todayStr();
  const esc = s => S.esc(s);
  const fmt = (d, long) => new Date(d + 'T12:00:00Z').toLocaleDateString(HE ? 'he-IL' : 'en-GB', Object.assign({ timeZone: 'UTC', day: 'numeric', month: long ? 'long' : 'short' }, long ? { weekday: 'long' } : { weekday: 'short' }));
  const hrs = m => { const h = Math.round(m / 30) / 2; return h || 0.5; };
  const title = id => S.cT(S.getCh(id));

  // ---------- storage ----------
  function read() { try { return C.sanitize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return null; } }
  function store() { try { st ? localStorage.setItem(KEY, JSON.stringify(st)) : localStorage.removeItem(KEY); stored = true; } catch (e) { stored = false; } }
  function changed() { store(); if (cloud) cloud.later(); }
  const stamp = prev => Math.max(Date.now(), (prev ? prev.t : 0) + 1); // a slow clock must not lose to the entry it replaces
  function mark(key, on, m) { st.log[key] = { t: stamp(st.log[key]), d: today(), m: on ? m : 0, on }; }

  // ---------- the site's own "done" ticks and the map are one thing: keep both in step ----------
  const L = id => (st && st.log['L:' + id]) || null, isDone = id => !!(L(id) && L(id).on);
  const keysOf = (kind, id) => st ? Object.keys(st.log).filter(k => k.startsWith(kind + ':' + id + ':') && st.log[k].on) : [];
  const topicsOf = id => ((window.COURSE_MAP ? COURSE_MAP.stations : []).find(s => s.id === id) || { t: [] }).t.map(t => t[0]);
  const ticked = (id, sec) => isDone(id) || !!(st && (st.log['T:' + id + ':' + sec] || {}).on);
  const allTicked = id => { const t = topicsOf(id); return t.length > 0 && t.every(x => (st.log['T:' + id + ':' + x] || {}).on); };
  // reopening a chapter: its parts start over, and so do its topics unless only some were ticked
  function reopen(id) { mark('L:' + id, false, 0); keysOf('P', id).forEach(k => mark(k, false, 0)); if (allTicked(id)) keysOf('T', id).forEach(k => mark(k, false, 0)); }
  function fromSite(wipe) {
    if (!st || quiet || !cat) return;
    let any = false;
    if (wipe) Object.keys(st.log).filter(k => k.startsWith('T:') && st.log[k].on).forEach(k => { mark(k, false, 0); any = true; });
    cat.list.forEach(c => {
      const has = S.Progress.has(c.id), e = st.log['L:' + c.id], was = !!(e && e.on);
      if (has && !was) { const p = C.chapterParts(c.id, st.cfg, cat, st.log); mark('L:' + c.id, true, p.size * (p.k - p.from)); any = true; }
      if (!has && was) { reopen(c.id); any = true; }
      if (!has && !e && allTicked(c.id)) { mark('L:' + c.id, true, 0); any = quiet = true; S.Progress.set(c.id, true); quiet = false; } // topics ticked before the chapter was on the site
    });
    if (any) { changed(); refresh(); }
  }
  function toSite() { quiet = true; try { cat.list.forEach(c => { const e = st.log['L:' + c.id], on = !!(e && e.on); if (on !== S.Progress.has(c.id)) S.Progress.set(c.id, on); }); } finally { quiet = false; } }

  // ---------- chapter sizes and prerequisites, read from the chapters themselves ----------
  function catalog() {
    return catP || (catP = Promise.all([courseData(), ...S.COURSES.filter(k => k.key !== 'aid').flatMap(k => k.subj.flatMap(g => g.ch.map(async id => {
      let html = ''; try { html = await S.load(id); } catch (e) { /* offline chapter: plan it with an average size */ }
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return { id, course: k.key, words: html ? (doc.body.textContent.match(/\S+/g) || []).length : 2500, anims: window.Anim ? Anim.byChapter(id).length : 0, quiz: window.Quiz ? Quiz.count(id) : 0,
        secs: [...doc.querySelectorAll('section[id]')].map(s => s.id), pre: [...new Set([...doc.querySelectorAll('.prereq a[href^="#ch-"]')].map(a => a.getAttribute('href').slice(4).split('--')[0]))] };
    })))]).then(([, ...l]) => (cat = C.makeCatalog(l))));
  }
  // the map's text is loaded only when it is needed, in one language
  function courseData() { return new Promise(done => { const s = document.createElement('script'); s.src = 'plan/course-' + (HE ? 'he' : 'en') + '.js'; s.onload = s.onerror = done; document.head.appendChild(s); }); }

  // ---------- quiz results feed the plan ----------
  const sets = new WeakMap();
  function onQuiz(e) {
    const { set, ch, ok, left } = e.detail, home = e.target.closest && e.target.closest('.quiz-mount'), one = home && home.dataset.quiz, id = ch || one; if (!id) return;
    const tally = sets.get(set) || {}; sets.set(set, tally);
    const t = tally[id] = tally[id] || { n: 0, r: 0 }; t.n++; if (ok) t.r++;
    if (left) return;
    catalog().then(() => {
      if (!st) st = fresh(); const plan = C.schedule(st, cat, today()), now = plan.days.length && plan.days[0].d === today() ? plan.days[0].tasks : [];
      Object.keys(tally).forEach(c => {
        const x = tally[c]; if (x.n < (one ? 1 : 2) || !cat.by[c]) return; // one mixed question says little about a chapter
        const p = Math.round(100 * x.r / x.n); st.score[c] = { t: stamp(st.score[c]), d: today(), p };
        if (!planned() || !st.cfg.auto.done || !one || p < C.WEAK) return;
        now.filter(k => k.ch === c && (k.kind === 'review' || k.kind === 'weak')).forEach(k => mark(k.key, true, k.m));
        if (!(st.log['L:' + c] || {}).on && plan.ids.includes(c)) { const q = C.chapterParts(c, st.cfg, cat, st.log); mark('L:' + c, true, q.size * (q.k - q.from)); }
      });
      toSite(); changed(); refresh();
    });
  }

  // ---------- small view helpers ----------
  const tabs = i => '<nav class="pl-tabs pl-noprint" aria-label="' + esc(T.eye) + '">' + ['#map', '#plan'].map((h, j) => '<a href="' + h + '"' + (i === j ? ' aria-current="page"' : '') + '>' + esc(T.tabs[j]) + '</a>').join('') + '</nav>';
  const wrap = (h, lead, inner) => '<header class="top">' + tabs(1) + '<h1>' + esc(h) + '</h1>' + (lead ? '<p class="lead">' + esc(lead) + '</p>' : '') + (inner || '') + '</header>';
  const btn = (act, text, cls) => '<button type="button" class="pl-btn ' + (cls || '') + '" data-act="' + act + '">' + esc(text) + '</button>';
  function mount(html, cls) { S.stopPlayer(); S.setOn('map'); const w = document.createElement('div'); w.className = 'wrap ' + (cls || ''); w.innerHTML = html; S.main.innerHTML = ''; S.main.appendChild(w); return w; }
  // without a map, #plan itself shows the form, so the address may already be right
  const toMap = () => { if (!planned()) location.hash = '#map'; else if (location.hash === '#plan') { view(); window.scrollTo(0, 0); } else location.hash = '#plan'; };
  const here = () => /^#plan(-|$)/.test(location.hash);
  function refresh() { if (/^#map(-|$)/.test(location.hash)) return window.CourseMap.refresh(); if (location.hash === '#plan' && planned()) { const y = window.scrollY, f = document.activeElement, k = f && f.dataset && f.dataset.key; view(); window.scrollTo(0, y); if (k) { const b = S.main.querySelector('[data-key="' + CSS.escape(k) + '"]'); if (b) b.focus({ preventScroll: true }); } } }
  // two clicks instead of confirm(): no blocking dialog, same pattern as the site's progress reset
  function twice(b, run) { if (b.classList.contains('armed')) return run(); const t = b.textContent; b.classList.add('armed'); b.textContent = T.sure; setTimeout(() => { if (b.isConnected) { b.classList.remove('armed'); b.textContent = t; } }, 4000); }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

  // ---------- tasks ----------
  function info(t) {
    if (t.kind === 'mock') { const k = S.COURSES.find(c => c.key === t.course); return { href: '#quiz-' + t.course, name: T.k.mock + S.cT(k), sub: '' }; }
    const name = S.lab(t.ch) + ' · ' + title(t.ch), secs = cat.by[t.ch].secs;
    if (t.kind === 'learn') {
      const sec = t.of > 1 && t.part > 1 && !t.quick ? secs[Math.floor(secs.length * (t.part - 1) / t.of)] : '';
      return { href: t.quick ? '#sum-' + t.ch : '#ch-' + t.ch + (sec ? '--' + sec : ''), name, sub: (t.quick ? T.k.quick : T.k.learn) + (t.of > 1 ? ', ' + T.part + t.part + T.of + t.of : '') };
    }
    return { href: '#sum-' + t.ch, name, sub: t.kind === 'weak' ? T.k.weak(t.score) : T.k.review };
  }
  const row = (t, done) => { const i = info(t); return '<li class="' + (done ? 'done' : t.kind) + '"><input type="checkbox" data-key="' + esc(t.key) + '" data-m="' + t.m + '"' + (done ? ' checked' : '') + ' aria-label="' + esc(T.tick + i.name + (i.sub ? ', ' + i.sub : '')) + '"><a href="' + esc(i.href) + '">' + esc(i.name) + (i.sub ? '<small>' + esc(i.sub) + '</small>' : '') + '</a><span class="m">' + t.m + esc(T.minU) + '</span></li>'; };
  // what was ticked today, rebuilt from the log so it can be shown and unticked
  function doneToday() {
    return Object.keys(st.log).filter(k => st.log[k].on && st.log[k].d === today() && !st.log[k].old).map(key => {
      const [k, ch, a, b] = key.split(':'), m = st.log[key].m;
      if (k === 'T' || (k !== 'M' && !cat.by[ch])) return null;
      if (k === 'L') return { key, kind: 'learn', ch, m, of: 1, part: 1 };
      if (k === 'P') return { key, kind: 'learn', ch, m, of: +a, part: +b + 1 };
      if (k === 'M') { const cs = [...new Set(C.expand(st.cfg, cat).ids.map(i => cat.by[i].course))]; return { key, kind: 'mock', course: cs[ch === '1' ? 0 : cs.length - 1], m }; }
      return { key, kind: k === 'W' ? 'weak' : 'review', ch, m, score: k === 'W' ? (st.score[ch] || {}).p : 0 };
    }).filter(Boolean);
  }
  function toggle(key, on, m) {
    const [k, ch, a] = key.split(':'); mark(key, on, m);
    if (k === 'P') { // the last part finishes the chapter
      const p = C.chapterParts(ch, st.cfg, cat, st.log), parts = Object.keys(st.log).filter(x => x.startsWith('P:' + ch + ':') && st.log[x].on);
      const all = parts.reduce((s, x) => s + st.log[x].m, 0) >= p.size * p.k - 1;
      if (on && (all || parts.filter(x => x.split(':')[2] === a).length >= +a)) mark('L:' + ch, true, 0);
      if (!on && (st.log['L:' + ch] || {}).on) mark('L:' + ch, false, 0);
    }
    if (!on && (k === 'L' || k === 'P') && allTicked(ch)) keysOf('T', ch).forEach(x => mark(x, false, 0));
    if (k === 'L' && !on) reopen(ch);
    toSite(); changed(); refresh();
  }
  // one topic on the course map. The last one finishes the chapter; unticking one reopens it and keeps the others.
  function topic(id, sec, on) {
    if (!st) st = fresh();
    const ts = topicsOf(id), key = x => 'T:' + id + ':' + x, m = cat.by[id] ? Math.round(C.minutes(id, st.cfg, cat) / ts.length) : 0;
    if (!on && isDone(id)) { ts.filter(x => !(st.log[key(x)] || {}).on).forEach(x => { mark(key(x), true, m); st.log[key(x)].d = L(id).d; }); mark('L:' + id, false, 0); }
    mark(key(sec), on, m);
    if (on && cat.by[id] && allTicked(id)) mark('L:' + id, true, 0);
    toSite(); changed(); refresh();
  }

  // ---------- the map page ----------
  function view() {
    const plan = C.schedule(st, cat, today()), cfg = st.cfg, t0 = today(), past = cfg.exam && cfg.exam <= t0;
    const nDone = plan.ids.filter(id => (st.log['L:' + id] || {}).on).length;
    const todo = plan.days.length && plan.days[0].d === t0 ? plan.days[0].tasks : [], did = doneToday().filter(t => !(t.kind === 'learn' && t.m === 0 && t.of === 1)), later = plan.days.filter(x => x.d > t0 && x.tasks.length);
    const left = plan.days.reduce((s, x) => s + x.used, 0) + plan.left, when = {};
    plan.days.forEach(x => x.tasks.forEach(t => { if (t.kind === 'learn' && !when[t.ch]) when[t.ch] = x.d; }));
    const stat = (v, l) => '<div><dt>' + esc(l) + '</dt><dd>' + esc(v) + '</dd></div>';
    let h = wrap(T.h1, '', '<dl class="pl-stats">' + (cfg.exam && !past ? stat(C.diff(t0, cfg.exam), T.toExam) : '') + stat(nDone + ' / ' + plan.ids.length, T.doneT) + (left && !past ? stat(hrs(left), T.leftT) : '') + (plan.end && plan.fits && !past ? stat(fmt(plan.end), T.endT) : '') + '</dl><div class="pl-row pl-noprint" style="margin-top:1rem"><a class="pl-btn" href="#plan-edit">' + esc(T.edit) + '</a>' + btn('print', T.print) + '</div>');
    if (flash) { h += '<div class="pl-msg" role="status">' + esc(flash) + '</div>'; flash = ''; }
    if (!stored) h += '<div class="pl-msg warn">' + esc(T.noStore) + '</div>';
    if (past) h += '<div class="pl-msg warn"><p>' + esc(T.past) + '</p><a class="pl-btn" href="#plan-edit">' + esc(T.edit) + '</a></div>';
    else {
      const miss = C.missed(st, t0); if (miss && left) h += '<div class="pl-msg">' + esc(T.missed(miss)) + '</div>';
      if (!plan.fits) { const s = C.suggest(st, cat, t0) || {}; h += '<div class="pl-msg warn pl-noprint"><p>' + esc(T.noFit(hrs(plan.left), plan.leftCh.length)) + (s.mins || s.quick || s.days ? '' : ' ' + esc(T.noFix)) + '</p><div class="pl-row">' + (s.mins ? '<button type="button" class="pl-btn" data-act="fixM" data-v="' + s.mins + '">' + esc(T.fixM(s.mins)) + '</button>' : '') + (s.quick ? btn('fixQ', T.fixQ) : '') + (s.days ? btn('fixD', T.fixD) : '') + '<a class="pl-btn" href="#plan-edit">' + esc(T.fixE) + '</a></div></div>'; }
      h += '<h2 class="pl-h">' + esc(T.today) + '</h2>';
      if (todo.length || did.length) h += '<ul class="pl-tasks">' + todo.map(t => row(t)).join('') + did.map(t => row(t, true)).join('') + '</ul>';
      if (!todo.length) h += '<p class="pl-note">' + esc(!later.length && plan.fits ? T.allDone : cfg.start > t0 ? T.from + fmt(cfg.start, true) + '.' : (plan.doneToday ? T.todayDone : T.todayNone) + (later.length ? ' ' + T.next + fmt(later[0].d, true) + '.' : '')) + '</p>';
    }
    h += '<h2 class="pl-h">' + esc(T.map) + '</h2><p class="pl-note">' + esc(T.mapP) + '</p>';
    const L = C.layers(plan.ids, cat), kinds = {}, now = new Set(todo.map(t => t.ch));
    const node = id => {
      const done = (st.log['L:' + id] || {}).on, sc = st.score[id], weak = sc && sc.p < C.WEAK, base = plan.added.includes(id), cls = weak ? 'weak' : done ? 'done' : now.has(id) ? 'now' : '';
      if (cls) kinds[cls] = 1; if (base) kinds.base = 1;
      const sub = weak ? T.nWeak(sc.p) : done ? T.nDone : now.has(id) ? T.nNow : when[id] ? fmt(when[id]) : past ? '' : T.nNo;
      return '<li><a class="pl-node ' + cls + (base ? ' base' : '') + '" data-id="' + id + '" href="#ch-' + id + '"><span class="id">' + esc(S.lab(id)) + (cfg.star.includes(id) ? ' ★' : '') + '</span><b>' + esc(title(id)) + '</b><small>' + (done ? '✓ ' : '') + esc(sub) + '</small></a></li>';
    };
    const rows = L.rows.map(r => '<ul class="pl-layer">' + r.map(node).join('') + '</ul>').join('');
    h += '<div class="pl-key">' + ['done', 'now', 'weak', 'base'].filter(k => kinds[k]).map(k => '<span><i class="' + k + '"></i>' + esc(T.key[k]) + '</span>').join('') + '</div><div class="pl-map"><svg aria-hidden="true"></svg>' + rows + '</div>';
    if (later.length && !past) {
      const n = showAll ? later.length : 7;
      h += '<h2 class="pl-h">' + esc(T.sched) + '</h2>' + later.slice(0, n).map(x => '<div class="pl-day">' + esc(fmt(x.d, true)) + '<span>' + x.used + esc(T.minU) + '</span></div><ul class="pl-tasks">' + x.tasks.map(t => row(t)).join('') + '</ul>').join('') + (later.length > n ? '<p class="pl-noprint">' + btn('all', T.more + ' (' + later.length + ')') + '</p>' : '');
    }
    h += '<div class="pl-noprint"><h2 class="pl-h">' + esc(T.tools) + '</h2>'
      + (later.length && !past ? '<div class="pl-box"><h3>' + esc(T.calH) + '</h3><p class="pl-note">' + esc(T.calP) + '</p>' + btn('ics', T.cal) + '</div>' : '')
      + (cloud.enabled ? '<div class="pl-box" id="plSync">' + syncBox() + '</div>' : '')
      + '<div class="pl-box"><h3>' + esc(T.bakH) + '</h3><p class="pl-note">' + esc(T.bakP) + '</p><div class="pl-row">' + btn('bak', T.bak) + btn('res', T.res) + '</div></div>'
      + '<p>' + btn('del', T.del, 'bad') + '</p></div>';
    const w = mount(h); w._plan = plan; drawEdges(w, L.edges);
    w.addEventListener('click', act); w.addEventListener('change', e => { const k = e.target.dataset.key; if (k) toggle(k, e.target.checked, +e.target.dataset.m); });
  }
  const syncState = () => '<span id="plSt" role="status" class="pl-note">' + esc(T.st[cloudMsg] || '') + '</span>';
  function syncBox() {
    const code = cloud.code();
    return '<h3>' + esc(T.synH) + '</h3><p class="pl-note">' + esc(T.synP) + '</p>' + (code
      ? '<p>' + esc(T.synCode) + '</p><div class="pl-row"><span class="pl-secret">' + esc(code) + '</span>' + btn('copy', T.copy) + syncState() + '</div><div class="pl-row" style="margin-top:.7rem">' + btn('synOff', T.synOff) + btn('synDel', T.synDel, 'bad') + '</div>'
      : '<div class="pl-row">' + btn('synOn', T.synOn, 'pri') + syncState() + '</div>' + joinForm(true));
  }
  const joinForm = rep => '<form class="pl-join" style="margin-top:1rem"><label class="pl-f">' + esc(T.join) + (rep ? '<small>' + esc(T.joinRep) + '</small>' : '') + '<span class="pl-row"><input class="pl-code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" aria-label="' + esc(T.joinL) + '" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"><button class="pl-btn">' + esc(T.joinGo) + '</button></span></label><p class="pl-note" role="alert"></p></form>';

  function drawEdges(w, edges) {
    const map = w.querySelector('.pl-map'), svg = map.querySelector('svg'), at = {}; map.querySelectorAll('.pl-node').forEach(n => { at[n.dataset.id] = n; });
    const draw = () => {
      if (!map.isConnected) return ro.disconnect();
      const b = map.getBoundingClientRect();
      svg.innerHTML = edges.map(([p, q]) => { const x = at[p].getBoundingClientRect(), y = at[q].getBoundingClientRect(), x1 = x.left + x.width / 2 - b.left, y1 = x.bottom - b.top, x2 = y.left + y.width / 2 - b.left, y2 = y.top - b.top, c = Math.max(18, (y2 - y1) / 2); return '<path data-a="' + p + '" data-b="' + q + '" class="' + (at[p].classList.contains('done') ? 'done' : '') + '" d="M' + [x1, y1].map(Math.round) + 'C' + [x1, y1 + c, x2, y2 - c, x2, y2].map(Math.round) + '"/>'; }).join('');
    };
    const ro = new ResizeObserver(draw); ro.observe(map);
    const hot = id => svg.querySelectorAll('path').forEach(p => p.classList.toggle('hot', !!id && (p.dataset.a === id || p.dataset.b === id)));
    ['mouseover', 'focusin'].forEach(ev => map.addEventListener(ev, e => { const n = e.target.closest('.pl-node'); hot(n && n.dataset.id); }));
    ['mouseleave', 'focusout'].forEach(ev => map.addEventListener(ev, () => hot(null)));
  }

  function recfg(c) { st.cfg = C.sanitize({ cfg: Object.assign({}, st.cfg, c, { t: stamp(st.cfg) }) }).cfg; changed(); }
  function act(e) {
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, plan = b.closest('.wrap')._plan;
    if (a === 'print') { showAll = true; view(); window.print(); }
    if (a === 'all') { const y = window.scrollY; showAll = true; view(); window.scrollTo(0, y); }
    if (a === 'fixM') { recfg({ mins: +b.dataset.v }); view(); }
    if (a === 'fixQ') { recfg({ quick: true }); view(); }
    if (a === 'fixD') { recfg({ days: [0, 1, 2, 3, 4, 5, 6] }); view(); }
    if (a === 'ics') download('learning-map.ics', C.ics(plan, st.cfg, T.calT, t => { const i = info(t); return i.name + (i.sub ? ' (' + i.sub + ')' : '') + ', ' + t.m + T.minU; }, location.href.split('#')[0] + '#plan', new Date().toISOString().replace(/[-:]|\.\d+/g, '')), 'text/calendar;charset=utf-8');
    if (a === 'bak') download('learning-map-backup.json', JSON.stringify(st), 'application/json');
    if (a === 'res') restore();
    if (a === 'del') twice(b, () => { cloud.stop(); st = C.sanitize({ cfg: {}, log: Object.fromEntries(Object.entries(st.log).filter(([k]) => /^[LT]/.test(k))), score: st.score }); store(); location.hash = '#plan-edit'; });
    if (a === 'synOn') cloud.start().then(refresh);
    if (a === 'synOff') twice(b, () => { cloud.stop(); cloudMsg = ''; refresh(); });
    if (a === 'synDel') twice(b, () => cloud.remove().then(() => { cloudMsg = ''; refresh(); }, () => { cloudStatus('server'); }));
    if (a === 'copy') { const done = () => { b.textContent = T.copied; }; navigator.clipboard && navigator.clipboard.writeText(cloud.code()).then(done, () => {}); }
  }
  function restore() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      let x = null; try { const f = i.files[0]; if (f.size < 5e5) x = C.sanitize(JSON.parse(await f.text())); } catch (e) {}
      if (!x) { flash = T.resBad; return planned() ? view() : form(); }
      await catalog(); x.cfg.t = stamp(st && st.cfg); st = st ? C.merge(st, x) : x; changed(); toSite(); flash = T.resOk; toMap();
    };
    i.click();
  }
  document.addEventListener('submit', async e => {
    const f = e.target.closest('.pl-join'); if (!f) return; e.preventDefault();
    const code = f.code.value, note = f.querySelector('[role=alert]'), b = f.querySelector('button'); if (!cloud.valid(code)) { note.textContent = T.joinBad; return; }
    b.disabled = true; note.textContent = T.st.busy;
    try {
      const far = await cloud.peek(code); if (!far) { note.textContent = T.joinNone; return; }
      await catalog(); if (st) st.cfg.t = 0; // the map behind the code wins over this device's choices
      st = C.merge(st, far); store(); toSite(); await cloud.join(code); toMap();
    } catch (x) { note.textContent = T.st[x.code] || T.st.server; } finally { b.disabled = false; }
  });
  function cloudStatus(s) { cloudMsg = s; const el = document.getElementById('plSt'); if (el) el.textContent = T.st[s] || ''; if (s === 'gone') refresh(); }

  // ---------- the form ----------
  const blank = () => ({ topics: [], star: [], skip: [], known: [], level: 'mid', start: today(), exam: '', days: [0, 1, 2, 3, 4], mins: 45, hour: '18:00', quick: false, auto: {} });
  function form() {
    const old = planned(), c = old ? JSON.parse(JSON.stringify(st.cfg)) : Object.assign(blank(), { auto: { pre: true, rev: true, weak: true, done: true, mock: true } });
    const courses = S.COURSES.filter(k => k.key !== 'aid'), idsOf = k => k.subj.flatMap(g => g.ch), all = courses.flatMap(idsOf);
    c.topics = c.topics.filter(id => all.includes(id)); if (pre && all.includes(pre) && !c.topics.includes(pre)) c.topics.push(pre); pre = null;
    const chk = (n, v, on, label) => '<label class="pl-opt"><input type="checkbox" name="' + n + '" value="' + v + '"' + (on ? ' checked' : '') + '>' + esc(label) + '</label>';
    const fs = (t, note, inner) => '<fieldset><legend class="pl-h">' + esc(t) + '</legend>' + (note ? '<p class="pl-note">' + esc(note) + '</p>' : '') + inner + '</fieldset>';
    let h = wrap(old ? T.editH : T.newH, T.lead) + (flash ? '<div class="pl-msg warn" role="status">' + esc(flash) + '</div>' : ''); flash = '';
    if (!old && cloud.enabled) h += '<div class="pl-box">' + joinForm() + '</div>';
    h += '<form class="pl-form" novalidate>' + fs(T.goal, '', '<div class="pl-row">' + courses.map(k => btn('g-' + k.key, T.gAll + S.cT(k))).join('') + btn('g-all', T.gBoth) + btn('g-none', T.gNone) + '</div>')
      + fs(T.topics, T.topicsP, courses.map(k => '<div class="pl-crs"><div><h4>' + esc(S.cT(k)) + '</h4><button type="button" class="pl-link" data-act="t-' + k.key + '"></button></div>' + k.subj.map(g => '<div class="pl-sub">' + esc(HE ? g.ht : g.t) + '</div>' + g.ch.map(id => '<div class="pl-top"><label><input type="checkbox" name="topic" value="' + id + '"><span class="id">' + esc(S.lab(id)) + '</span><span>' + esc(title(id)) + '</span></label><button type="button" class="pl-star" data-star="' + id + '" aria-label="' + esc(T.star + title(id)) + '">★</button></div>').join('')).join('') + '</div>').join('')
        + '<div class="pl-row" style="margin-top:.8rem">' + courses.map(k => chk('known', k.key, c.known.includes(k.key), T.known + ' ' + S.cT(k))).join('') + '</div><div id="plAdded"></div>')
      + fs(T.level, '', '<div class="pl-row">' + Object.keys(T.lv).map(v => '<label class="pl-opt"><input type="radio" name="level" value="' + v + '"' + (c.level === v ? ' checked' : '') + '>' + esc(T.lv[v]) + '</label>').join('') + '</div>')
      + fs(T.when, '', '<div class="pl-grid"><label class="pl-f">' + esc(T.exam) + '<input type="date" name="exam" min="' + C.addDays(today(), 1) + '" value="' + c.exam + '"><small>' + esc(T.examP) + '</small></label><label class="pl-f">' + esc(T.start) + '<input type="date" name="start" value="' + (c.start < today() ? today() : c.start) + '" min="' + today() + '"></label><label class="pl-f">' + esc(T.mins) + '<select name="mins">' + [...new Set([20, 30, 45, 60, 90, 120, 180, c.mins])].sort((a, b) => a - b).map(m => '<option value="' + m + '"' + (m === c.mins ? ' selected' : '') + '>' + m + esc(T.minU) + '</option>').join('') + '</select></label><label class="pl-f">' + esc(T.hour) + '<input type="time" name="hour" value="' + c.hour + '"><small>' + esc(T.hourP) + '</small></label></div><div class="pl-row" role="group" aria-label="' + esc(T.days) + '">' + T.dn.map((d, i) => chk('days', i, c.days.includes(i), d)).join('') + '</div>')
      + fs(T.autoH, T.autoP, '<div class="pl-auto">' + Object.keys(T.auto).map(k => '<label><input type="checkbox" name="auto" value="' + k + '"' + (c.auto[k] ? ' checked' : '') + '><b>' + esc(T.auto[k][0]) + '</b><small>' + esc(T.auto[k][1]) + '</small></label>').join('') + '<label><input type="checkbox" name="quick"' + (c.quick ? ' checked' : '') + '><b>' + esc(T.quick) + '</b><small>' + esc(T.quickP) + '</small></label></div>')
      + '<div class="pl-sum"><p id="plPv" role="status"></p><div class="pl-row">' + (old ? '<a class="pl-btn" href="#plan">' + esc(T.cancel) + '</a>' : '') + '<button class="pl-btn pri">' + esc(old ? T.saveE : T.save) + '</button></div></div></form>'
      + (old ? '' : '<p class="pl-note" style="margin-top:1rem">' + esc(T.bakP) + ' <button type="button" class="pl-link" data-act="res">' + esc(T.res) + '</button></p>');
    const w = mount(h), f = w.querySelector('.pl-form'), draft = () => ({ v: 1, cfg: c, log: st ? st.log : seedLog(), score: st ? st.score : {} });
    const paint = () => {
      f.querySelectorAll('[name=topic]').forEach(i => { i.checked = c.topics.includes(i.value); });
      f.querySelectorAll('.pl-star').forEach(b => { b.disabled = !c.topics.includes(b.dataset.star); b.setAttribute('aria-pressed', c.star.includes(b.dataset.star)); });
      courses.forEach(k => { f.querySelector('[data-act="t-' + k.key + '"]').textContent = idsOf(k).every(id => c.topics.includes(id)) ? T.selNone : T.selAll; });
      const adds = c.topics.length ? C.expand(Object.assign({}, c, { skip: [] }), cat).added : [], live = C.expand(c, cat).added, box = w.querySelector('#plAdded');
      box.innerHTML = adds.length ? '<h3>' + esc(T.added) + '</h3><p class="pl-note">' + esc(T.addedP) + '</p><div class="pl-chips">' + adds.sort((a, b) => cat.by[a].i - cat.by[b].i).filter(id => live.includes(id) || c.skip.includes(id)).map(id => '<button type="button" data-skip="' + id + '" aria-pressed="' + !c.skip.includes(id) + '">' + esc(S.lab(id) + ' · ' + title(id)) + '</button>').join('') + '</div>' : '';
      const pv = w.querySelector('#plPv'); pv.className = '';
      if (!c.topics.length) { pv.textContent = T.noTopic; return; }
      const say = t => { pv.className = 'warn'; pv.textContent = t; };
      if (c.exam && c.exam <= today()) return say(T.pvPast); if (c.exam && c.start >= c.exam) return say(T.pvStart);
      const p = C.schedule(draft(), cat, today()), m = p.days.reduce((s, x) => s + x.used, 0) + p.left, base = T.pv(p.ids.length, hrs(m), p.fits && p.end ? fmt(p.end) : '');
      p.fits ? (pv.textContent = base) : say(base + T.pvNo);
    };
    const pick = (ids, on) => { c.topics = on ? all.filter(id => c.topics.includes(id) || ids.includes(id)) : c.topics.filter(id => !ids.includes(id)); c.star = c.star.filter(id => c.topics.includes(id)); };
    w.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act || '';
      if (a === 'res') return restore();
      const k = courses.find(x => a.slice(2) === x.key);
      if (a === 'g-all') pick(all, true); else if (a === 'g-none') pick(all, false); else if (a.startsWith('g-') && k) { pick(all, false); pick(idsOf(k), true); }
      else if (a.startsWith('t-')) pick(idsOf(k), !idsOf(k).every(id => c.topics.includes(id)));
      else if (b.dataset.star) c.star = c.star.includes(b.dataset.star) ? c.star.filter(x => x !== b.dataset.star) : [...c.star, b.dataset.star];
      else if (b.dataset.skip) { const id = b.dataset.skip; c.skip = c.skip.includes(id) ? c.skip.filter(x => x !== id) : [...c.skip, id]; paint(); const n = w.querySelector('[data-skip="' + id + '"]'); if (n) n.focus(); return; }
      else return;
      paint();
    });
    f.addEventListener('change', e => {
      const i = e.target, vals = n => [...f.querySelectorAll('[name=' + n + ']:checked')].map(x => x.value);
      if (i.name === 'topic') pick([i.value], i.checked);
      if (i.name === 'known') c.known = vals('known');
      if (i.name === 'level') c.level = i.value;
      if (i.name === 'days') { if (!vals('days').length) i.checked = true; c.days = vals('days').map(Number); }
      if (i.name === 'auto') c.auto[i.value] = i.checked;
      if (i.name === 'quick') c.quick = i.checked;
      if (i.name === 'mins') c.mins = +i.value;
      if (i.name === 'exam') c.exam = C.isDate(i.value) ? i.value : '';
      if (i.name === 'start') { c.start = C.isDate(i.value) && i.value >= today() ? i.value : today(); i.value = c.start; }
      if (i.name === 'hour') c.hour = i.value || '18:00';
      paint();
    });
    f.addEventListener('submit', e => {
      e.preventDefault(); if (!c.topics.length || (c.exam && (c.exam <= today() || c.start >= c.exam))) { paint(); w.querySelector('#plPv').className = 'warn'; return; }
      const d = draft(); d.cfg.t = stamp(st && st.cfg); st = C.sanitize(d); changed(); showAll = false; toMap();
    });
    paint();
  }
  // chapters finished before the map existed count as done, with one refresher each
  function seedLog() { const log = {}; cat.list.forEach(c => { if (S.Progress.has(c.id)) log['L:' + c.id] = { t: 1, d: today(), m: 0, on: true, old: true }; }); return log; }
  const fresh = () => { const x = C.sanitize({ cfg: { topics: ['00'] } }); x.cfg.topics = []; x.log = seedLog(); return x; };

  // ---------- entry points used by index.html ----------
  async function page(sub) {
    if (!planned() && sub !== 'edit') sub = 'edit';
    if (!cat) { mount('<p class="loading">' + esc(T.load) + '</p>'); await catalog(); if (!here()) return; sub = location.hash === '#plan' && planned() ? '' : 'edit'; }
    if (st) fromSite();
    sub === 'edit' ? form() : view(); window.scrollTo(0, 0);
  }
  function home(main) {
    const at = main.querySelector('.course'); if (!at || main.querySelector('.pl-home')) return;
    const d = document.createElement('section'); d.className = 'pl-home'; d.innerHTML = '<div><h2>' + esc(T.homeH) + '</h2><p>' + esc(T.homeP) + '</p></div><a class="pl-btn pri" href="#map">' + esc(T.homeMap) + '</a><a class="pl-btn" href="#plan">' + esc(planned() ? T.homeOpen : T.homeGo) + '</a>'; at.before(d);
    if (planned()) catalog().then(() => { if (!d.isConnected || !planned()) return; const p = C.schedule(st, cat, today()), x = p.days[0], n = x && x.d === today() ? x.tasks.length : 0; d.querySelector('p').textContent = n ? T.homeToday(n, x.used) : T.homeFree; });
  }
  function init(site) {
    S = site; st = read();
    ['set', 'clear'].forEach(k => { const run = S.Progress[k]; S.Progress[k] = (...a) => { run(...a); fromSite(k === 'clear'); }; });
    cloud = window.PlanSync.create({ read: () => st, merge: C.merge, check: C.sanitize, status: cloudStatus, write: x => { st = x; store(); toSite(); refresh(); } });
    window.CourseMap.init({ S, HE, esc, fmt, tabs, mount, catalog, twice, today, ticked, topic, act, sync: () => cloud.enabled ? '<div class="pl-box pl-noprint" id="plSync">' + syncBox() + '</div>' : '',
      cat: () => cat, stored: () => stored, isDone, score: id => (st && st.score[id]) || null,
      plan: () => planned() ? { cfg: st.cfg, p: C.schedule(st, cat, today()) } : null,
      add(id) { if (!planned()) { pre = id; location.hash = '#plan-edit'; return; } recfg({ topics: [...st.cfg.topics, id], skip: st.cfg.skip.filter(x => x !== id) }); refresh(); },
      drop(id) { recfg({ topics: st.cfg.topics.filter(x => x !== id), star: st.cfg.star.filter(x => x !== id) }); refresh(); } });
    window.addEventListener('quiz-answer', onQuiz);
    window.addEventListener('storage', e => { if (e.key === KEY) { st = read(); if (cat) location.hash === '#plan' && !planned() ? page() : refresh(); } });
    if (st) catalog().then(() => { fromSite(); if (cloud.enabled) cloud.sync(); });
    if (cloud.enabled) { window.addEventListener('online', () => cloud.sync()); document.addEventListener('visibilitychange', () => { if (st && cat) cloud.sync(); }); }
  }
  window.Plan = { init, page, home, course: id => window.CourseMap.page(id), nav: T.nav };
})();
