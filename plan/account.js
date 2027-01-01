/* The account page (#account) and the account button in the top bar. Everything here is hidden until plan/config.js is filled in.
   What signing in does to the student's data is decided in cloud.js; this file only shows it. */
(function () {
  'use strict';
  const HE = window.LANG === 'he';
  const T = HE ? {
    nav: 'חשבון', h1: 'החשבון שלי', out: 'שמירת ההתקדמות בחשבון', lead: 'עם חשבון, הסימונים, הציונים והתכנית שלכם מופיעים בכל מכשיר שתתחברו בו. אפשר להמשיך להשתמש באתר גם בלי חשבון.',
    google: 'המשך עם Google', apple: 'המשך עם Apple', or: 'או עם מייל', email: 'מייל', pass: 'סיסמה', passNew: 'לפחות 8 תווים', login: 'התחברות', reg: 'יצירת חשבון', toReg: 'אין לכם חשבון? ליצירת חשבון', toLogin: 'יש לכם חשבון? להתחברות', forgot: 'שכחתי סיסמה',
    sent: 'אם יש חשבון עם המייל הזה, נשלח אליו קישור לאיפוס הסיסמה.', needMail: 'כתבו את המייל למעלה ונסו שוב.', short: 'הסיסמה קצרה מדי. צריך לפחות 8 תווים.',
    verH: 'נשאר לאמת את המייל', ver: m => 'שלחנו קישור אל ' + m + '. לחצו עליו וחזרו לכאן. אם הוא לא הגיע, בדקו בספאם. עד אז ההתקדמות נשמרת רק בדפדפן הזה.', verOk: 'אימתתי, להמשיך', verNo: 'המייל עוד לא אומת. לחצו על הקישור שנשלח אליכם ונסו שוב.', again: 'שליחה חוזרת', againOk: 'נשלח שוב.',
    chH: 'יש התקדמות גם בדפדפן הזה', ch: 'לצרף אותה לחשבון? אם מישהו אחר השתמש במחשב הזה, בחרו רק במה ששמור בחשבון.', chKeep: 'לצרף לחשבון', chDrop: 'רק מה ששמור בחשבון', chNote: 'הבחירה השנייה מוחקת את ההתקדמות מהדפדפן הזה.',
    as: 'מחוברים בתור ', st: { busy: 'שומר…', ok: 'הכול שמור בחשבון.', offline: 'אין חיבור. נשמור כשיחזור.', quota: 'השמירה עמוסה כרגע. ננסה שוב מאוחר יותר.', server: 'השמירה בחשבון נכשלה. הכול שמור בדפדפן הזה.', conflict: 'השמירה בחשבון נכשלה. ננסה שוב.', expired: 'החיבור לחשבון פג. התחברו שוב כדי להמשיך לשמור בו.', gone: 'החשבון נמחק ממכשיר אחר. ההתקדמות נשארה בדפדפן הזה.' }, retry: 'ניסיון נוסף',
    how: 'דרכי התחברות', howP: 'אפשר לחבר כמה דרכים לאותו חשבון ולהיכנס בכל אחת מהן.', on: 'מחובר', link: 'חיבור', unlink: 'ניתוק', linkPass: 'הגדרת סיסמה', passSent: 'שלחנו לכם מייל עם קישור להגדרת סיסמה. אחרי שתגדירו אותה, ייתכן שתתבקשו להתחבר שוב.', names: { 'google.com': 'Google', 'apple.com': 'Apple', password: 'מייל וסיסמה' },
    leave: 'יציאה מהחשבון', leaveP: 'היציאה מנקה את ההתקדמות מהדפדפן הזה. היא נשארת בחשבון.', leaveNo: 'חלק מההתקדמות עוד לא נשמר בחשבון. לחצו שוב כדי לצאת ולאבד אותו.', quit: 'יציאה',
    del: 'מחיקת החשבון', delP: 'מוחקת את החשבון ואת כל מה ששמור בו. ההתקדמות נשארת בדפדפן הזה. צריך להתחבר שוב כדי לאשר.', delGo: 'מחיקה לצמיתות', deleted: 'החשבון נמחק.',
    priH: 'מה נשמר על מי שנרשם', pri: ['המייל שלכם, ואם נכנסתם עם Google או Apple, גם השם והתמונה שהם מעבירים.', 'הנושאים שסימנתם, ציוני הבחנים והתכנית.', 'המידע נשמר ב-Firebase של Google. מי שמנהל את האתר יכול לראות אותו, ותלמידים אחרים לא.', 'אפשר למחוק את החשבון וכל מה ששמור בו מהעמוד הזה, בכל רגע.'],
    load: 'טוען…', noLoad: 'ההתחברות לא נטענה. בדקו את החיבור ונסו שוב.', boxOut: 'רוצים להמשיך ממכשיר אחר? שמרו את ההתקדמות בחשבון.', boxGo: 'להתחברות', boxIn: 'לחשבון',
    err: { cred: 'המייל או הסיסמה לא נכונים.', used: 'יש כבר חשבון עם המייל הזה. התחברו אליו, ואם נרשמתם עם Google, היכנסו עם Google.', mail: 'כתובת המייל לא תקינה.', weak: 'הסיסמה חלשה מדי.', many: 'יותר מדי ניסיונות. נסו שוב מאוחר יותר.', popup: 'הדפדפן חסם את חלון ההתחברות. אפשרו חלונות קופצים לאתר ונסו שוב.', net: 'אין חיבור לאינטרנט.', other: 'המייל הזה כבר רשום בדרך אחרת. היכנסו בדרך הקודמת, ואז חברו את הדרך החדשה בעמוד החשבון.', taken: 'הדרך הזו כבר שייכת לחשבון אחר.', recent: 'מטעמי אבטחה צריך לצאת, להתחבר שוב ולנסות מיד.', wrong: 'זה לא החשבון שמחובר כאן.', any: 'זה לא הצליח. נסו שוב.' }
  } : {
    nav: 'Account', h1: 'My account', out: 'Save your progress to an account', lead: 'With an account, your ticks, scores and plan appear on every device you sign in on. You can keep using the site without one.',
    google: 'Continue with Google', apple: 'Continue with Apple', or: 'Or with e-mail', email: 'E-mail', pass: 'Password', passNew: 'At least 8 characters', login: 'Sign in', reg: 'Create account', toReg: 'No account? Create one', toLogin: 'Have an account? Sign in', forgot: 'Forgot password',
    sent: 'If there is an account with this e-mail, a reset link is on its way.', needMail: 'Enter your e-mail above and try again.', short: 'That password is too short. Use at least 8 characters.',
    verH: 'Confirm your e-mail', ver: m => 'We sent a link to ' + m + '. Click it and come back here. If it didn’t arrive, check your spam folder. Until then your progress is saved only in this browser.', verOk: 'I confirmed it, continue', verNo: 'Your e-mail isn’t confirmed yet. Click the link we sent and try again.', again: 'Send again', againOk: 'Sent again.',
    chH: 'This browser has progress too', ch: 'Add it to your account? If someone else used this computer, choose only what’s in the account.', chKeep: 'Add to my account', chDrop: 'Only what’s in the account', chNote: 'The second choice deletes the progress from this browser.',
    as: 'Signed in as ', st: { busy: 'Saving…', ok: 'Everything is saved to your account.', offline: 'No connection. It will save when you’re back online.', quota: 'Saving is busy right now. It will try again later.', server: 'Saving to your account failed. Everything is saved in this browser.', conflict: 'Saving to your account failed. It will try again.', expired: 'You were signed out. Sign in again to keep saving to your account.', gone: 'The account was deleted from another device. Your progress is still in this browser.' }, retry: 'Try again',
    how: 'Ways to sign in', howP: 'You can connect several to the same account and use any of them.', on: 'Connected', link: 'Connect', unlink: 'Disconnect', linkPass: 'Set password', passSent: 'We e-mailed you a link to set a password. After you set it, you may be asked to sign in again.', names: { 'google.com': 'Google', 'apple.com': 'Apple', password: 'E-mail and password' },
    leave: 'Sign out', leaveP: 'Signing out clears your progress from this browser. It stays in your account.', leaveNo: 'Some progress isn’t saved to your account yet. Click again to sign out and lose it.', quit: 'Sign out',
    del: 'Delete account', delP: 'Deletes the account and everything saved in it. Your progress stays in this browser. You need to sign in again to confirm.', delGo: 'Delete permanently', deleted: 'The account was deleted.',
    priH: 'What is saved about you', pri: ['Your e-mail and, if you used Google or Apple, the name and picture they pass on.', 'The topics you ticked, your quiz scores and your plan.', 'It is stored in Google’s Firebase. Whoever runs the site can see it; other students can’t.', 'You can delete the account and everything in it from this page at any time.'],
    load: 'Loading…', noLoad: 'Sign-in didn’t load. Check your connection and try again.', boxOut: 'Want to continue on another device? Save your progress to an account.', boxGo: 'Sign in', boxIn: 'Account',
    err: { cred: 'The e-mail or password is wrong.', used: 'There is already an account with this e-mail. Sign in to it, and if you signed up with Google, continue with Google.', mail: 'That e-mail address isn’t valid.', weak: 'That password is too weak.', many: 'Too many attempts. Try again later.', popup: 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.', net: 'No internet connection.', other: 'This e-mail is already registered another way. Sign in that way, then connect the new one on the account page.', taken: 'That sign-in already belongs to another account.', recent: 'For security, sign out, sign in again and retry right away.', wrong: 'That isn’t the account signed in here.', any: 'That didn’t work. Try again.' }
  };
  const CODES = { 'invalid-credential': 'cred', 'invalid-login-credentials': 'cred', 'wrong-password': 'cred', 'user-not-found': 'cred', 'email-already-in-use': 'used', 'invalid-email': 'mail', 'weak-password': 'weak', 'password-does-not-meet-requirements': 'weak', 'too-many-requests': 'many', 'quota-exceeded': 'many', 'popup-blocked': 'popup', 'network-request-failed': 'net', 'account-exists-with-different-credential': 'other', 'credential-already-in-use': 'taken', 'requires-recent-login': 'recent', 'user-mismatch': 'wrong' };
  const SILENT = ['popup-closed-by-user', 'cancelled-popup-request', 'user-cancelled'];
  const G = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-5 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
  let X = null, C = null, root = null, reg = false, note = '', bad = false, mail = '', asked = false, sure = false, noLoad = false;
  const btn = (a, t, cls, v) => '<button type="button" class="pl-btn ' + (cls || '') + '" data-do="' + a + '"' + (v ? ' data-v="' + v + '"' : '') + '>' + X.esc(t) + '</button>';
  const say = (t, b) => { note = t; bad = !!b; };
  const oops = e => { const c = String(e && e.code || '').replace('auth/', ''); if (!SILENT.includes(c)) say(T.err[CODES[c] || (c === 'offline' ? 'net' : 'any')], true); else say(''); };

  const privacy = () => '<div class="pl-box"><h3>' + T.priH + '</h3><ul>' + T.pri.map(x => '<li>' + X.esc(x) + '</li>').join('') + '</ul></div>';
  const field = (n, type, label, ac, hint, v) => '<label class="pl-f">' + label + '<input name="' + n + '" type="' + type + '" dir="ltr" required autocomplete="' + ac + '" value="' + X.esc(v || '') + '">' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
  const providers = () => ['google.com'].concat(C.apple ? ['apple.com'] : []);
  function signIn() {
    return '<div class="ac-in">' + providers().map(p => '<button type="button" class="pl-btn ac-p" data-do="popup" data-v="' + p + '">' + (p === 'google.com' ? G + T.google : '<span aria-hidden="true"></span>' + T.apple) + '</button>').join('')
      + '<p class="ac-or">' + T.or + '</p><form data-f="mail">' + field('email', 'email', T.email, 'email', '', mail) + field('pass', 'password', T.pass, reg ? 'new-password' : 'current-password', reg ? T.passNew : '')
      + '<button class="pl-btn pri">' + (reg ? T.reg : T.login) + '</button></form><div class="pl-row"><button type="button" class="pl-link" data-do="mode">' + (reg ? T.toLogin : T.toReg) + '</button>' + (reg ? '' : '<button type="button" class="pl-link" data-do="forgot">' + T.forgot + '</button>') + '</div></div>';
  }
  function account() {
    const m = C.methods(), all = [...providers(), 'password'], st = C.status();
    return '<div class="pl-box"><p>' + T.as + '<b><bdi>' + X.esc(C.email()) + '</bdi></b></p><p class="pl-note">' + X.esc(T.st[st] || '') + '</p>' + (['ok', 'busy', ''].includes(st) ? '' : btn('retry', T.retry)) + '</div>'
      + '<h2 class="pl-h">' + T.how + '</h2><p class="pl-note">' + T.howP + '</p><ul class="ac-ways">' + all.filter(p => p !== 'apple.com' || C.apple || m.includes(p)).map(p => '<li><b>' + T.names[p] + '</b>' + (m.includes(p) ? '<span>' + T.on + '</span>' + (m.length > 1 && p !== 'password' ? btn('unlink', T.unlink, '', p) : '') : p === 'password' ? btn('setpass', T.linkPass) : btn('link', T.link, '', p)) + '</li>').join('') + '</ul>'
      + '<h2 class="pl-h">' + T.leave + '</h2><p class="pl-note">' + T.leaveP + '</p>' + btn('leave', T.leave) + '<h2 class="pl-h">' + T.del + '</h2>' + remove();
  }
  const remove = () => { const onlyPass = C.methods().every(m => m === 'password'); return '<p class="pl-note">' + T.delP + '</p><form data-f="del">' + (onlyPass ? field('pass', 'password', T.pass, 'current-password') : '') + '<button class="pl-btn bad">' + T.delGo + '</button></form>'; };

  function draw(force) {
    if (!root || !root.isConnected) return;
    const p = C.phase(), st = C.status(), f = document.activeElement, keep = f && root.contains(f) && f.name;
    if (keep && f.matches('input') && root.dataset.p === p && !force) return; // a background save must not wipe a half-typed password
    root.dataset.p = p; const ask = p === 'choose' ? T.chH : p === 'verify' ? T.verH : p === 'in' ? T.h1 : T.out;
    const msg = note || (p === 'out' && T.st[st]) || '';
    root.innerHTML = '<header class="top">' + X.tabs(2) + '<h1>' + ask + '</h1>' + (p === 'out' ? '<p class="lead">' + T.lead + '</p>' : '') + '</header><div class="pl-msg' + (bad ? ' warn' : '') + '" role="status" tabindex="-1"' + (msg ? '' : ' hidden') + '>' + X.esc(msg) + '</div>'
      + (noLoad ? '<p>' + T.noLoad + '</p>' + btn('load', T.retry)
        : p === 'verify' ? '<p>' + X.esc(T.ver(C.email())) + '</p><div class="pl-row">' + btn('verified', T.verOk, 'pri') + btn('resend', T.again) + btn('leave', T.quit) + '</div><h2 class="pl-h">' + T.del + '</h2>' + remove()
        : p === 'choose' ? '<p>' + T.ch + '</p><div class="pl-row">' + btn('keep', T.chKeep, 'pri') + btn('drop', T.chDrop) + btn('leave', T.quit) + '</div><p class="pl-note">' + T.chNote + '</p>'
        : p === 'retry' ? '<p>' + X.esc(T.st[st] || T.st.server) + '</p><div class="pl-row">' + btn('retry', T.retry, 'pri') + btn('leave', T.quit) + '</div>'
        : p === 'in' ? account() : st === 'busy' || p === 'closing' ? '<p class="loading">' + T.load + '</p>' : signIn())
      + privacy();
  }
  function bar() { const b = document.getElementById('acBtn'); if (b) { b.classList.toggle('on', C.active()); b.setAttribute('aria-label', T.nav + (C.email() ? ': ' + C.email() : '')); } }
  // while a question is open anywhere on the site, bring the student to it once
  function update() { bar(); if (C.phase() === 'choose' && !asked) { asked = true; if (location.hash !== '#account') { location.hash = '#account'; return; } } draw(); X.after(); }

  async function run(b, job) {
    if (b) b.disabled = true; say(''); if (!b || b.dataset.do !== 'leave') sure = false;
    try { await job(); } catch (e) { oops(e); } finally {
      if (b && b.isConnected) b.disabled = false;
      // the page moved on while the job ran (registering sends its e-mail after the next form is already open): don't wipe what the student types there
      const f = document.activeElement; if (!note && b && !b.isConnected && root.contains(f) && f.matches('input') && f.value) return;
      draw(true); if (note && root.isConnected) root.querySelector('.pl-msg').focus(); }
  }
  const DO = {
    popup: v => C.popup(v), retry: () => C.retry(), setpass: () => C.forgot(C.email()).then(() => say(T.passSent)), link: v => C.connect(v), unlink: v => C.disconnect(v), keep: () => C.adopt(true), drop: () => C.adopt(false),
    resend: () => C.resend().then(() => say(T.againOk)), verified: () => C.verified().then(v => { if (!v) say(T.verNo, true); }),
    load: () => load(),
    leave: async () => { if (!(await C.leave(sure))) { sure = true; return say(T.leaveNo, true); } asked = false; },
    forgot: async () => { mail = root.querySelector('[name=email]').value.trim(); if (!mail) return say(T.needMail, true); try { await C.forgot(mail); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; } say(T.sent); }
  };
  const FORM = {
    mail: f => { mail = f.email.value.trim(); const p = f.pass.value; if (reg && p.length < 8) return say(T.short, true); return reg ? C.register(mail, p) : C.login(mail, p); },
    del: f => C.remove(f.pass && f.pass.value).then(() => { asked = false; say(T.deleted); })
  };
  async function load() { noLoad = false; try { await C.load(); } catch (e) { noLoad = true; } }

  async function page() {
    if (!C.enabled) { location.hash = '#map'; return; }
    say(''); sure = false; root = X.mount('<p class="loading">' + T.load + '</p>', 'ac'); window.scrollTo(0, 0);
    root.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; if (b.dataset.do === 'mode') { mail = root.querySelector('[name=email]').value; reg = !reg; say(''); draw(true); return root.querySelector('[name=email]').focus(); } run(b, () => DO[b.dataset.do](b.dataset.v)); });
    root.addEventListener('submit', e => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); run(f.querySelector('button'), () => FORM[f.dataset.f](f)); });
    const mine = root; await load(); // before any click: browsers block a sign-in window that opens after a wait
    if (root === mine) draw();
  }
  function box() {
    if (!C.enabled) return '';
    const p = C.phase(), inn = p === 'in';
    return '<div class="pl-box pl-noprint" id="plAcc"><h3>' + T.nav + '</h3><p class="pl-note" role="status">' + X.esc(inn ? T.as + C.email() + '. ' + (T.st[C.status()] || '') : T.st[C.status()] && p === 'out' ? T.st[C.status()] : T.boxOut) + '</p><a class="pl-btn" href="#account">' + (inn ? T.boxIn : T.boxGo) + '</a></div>';
  }
  function init(x, cloud) {
    X = x; C = cloud; if (!C.enabled) return;
    const l = document.getElementById('langBtn'), a = document.createElement('a'); a.id = 'acBtn'; a.className = 'ac-btn'; a.href = '#account'; a.title = T.nav;
    a.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></svg>'; l.before(a); bar();
  }
  window.Account = { init, page, update, box, tab: T.nav };
})();
