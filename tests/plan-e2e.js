// Learning map in a real browser: node tests/plan-e2e.js (needs Playwright, like e2e.js)
// Accounts and access rules run against the Firebase emulators (FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST); see docs/learning-map.md.
// Google's own sign-in window can't run in a test: the popup calls are replaced by the emulator's fake Google credential.
// SHOTS=dir also saves screenshots.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST, EMU = AUTH && process.env.FIRESTORE_EMULATOR_HOST, SHOTS = process.env.SHOTS;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const POPUP = `import * as F from './firebase-auth.js?real'; export * from './firebase-auth.js?real'; const c = () => F.GoogleAuthProvider.credential(window.__google);
export const signInWithPopup = a => F.signInWithCredential(a, c()), linkWithPopup = u => F.linkWithCredential(u, c()), reauthenticateWithPopup = u => F.reauthenticateWithCredential(u, c());`;
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('plan/config.js')) { r.writeHead(200, { 'Content-Type': TYPES['.js'] }); return r.end(EMU ? `window.PLAN_CLOUD={projectId:'demo-plan',apiKey:'x',authDomain:'localhost',host:'http://${EMU}',authHost:'http://${AUTH}'}` : "window.PLAN_CLOUD={}"); }
  if (EMU && p.endsWith('firebase-auth.js') && !q.url.includes('real')) { r.writeHead(200, { 'Content-Type': TYPES['.js'] }); return r.end(POPUP); }
  fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(e ? '' : b); });
});
const fails = []; let n = 0;
const ok = (name, v, d) => { n++; console.log((v ? '  ok   ' : '  FAIL ') + name + (v || d === undefined ? '' : ' → ' + JSON.stringify(d))); if (!v) fails.push(name); };
const NOW = new Date('2027-01-03T09:00:00');
(async () => {
  await new Promise(r => server.listen(0, r)); const B = `http://localhost:${server.address().port}/`, browser = await chromium.launch(), errors = [];
  const open = async (lang, o = {}) => {
    const x = await browser.newContext(Object.assign({ timezoneId: 'Asia/Jerusalem', acceptDownloads: true, viewport: { width: 1200, height: 900 } }, o));
    await x.addInitScript(l => { if (!localStorage.getItem('netsec-lang')) localStorage.setItem('netsec-lang', l); }, lang);
    await x.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const p = await x.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); await p.clock.setFixedTime(NOW); return p;
  };
  const shot = async (p, f, full) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, f + '.png'), fullPage: !!full }); };
  const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('netsec-plan')));
  const build = async (p, topics, exam = '2027-02-10') => { await p.goto(B + '#plan'); await p.waitForSelector('.pl-form'); for (const t of topics) await p.check(`[name=topic][value="${t}"]`); if (exam) await p.fill('[name=exam]', exam); await p.click('.pl-form button.pri'); await p.waitForSelector('.pl-map'); };
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  { // build, tick, reload
    const p = await open('en'); await p.goto(B + '#home'); ok('home offers the map', await p.isVisible('.pl-home'));
    await p.goto(B + '#plan'); await p.waitForSelector('.pl-form'); await p.click('.pl-form button.pri'); ok('no topics: nothing is created', !(await state(p)));
    await p.check('[name=topic][value="03"]'); const chips = await p.locator('[data-skip]').evaluateAll(l => l.map(x => x.dataset.skip));
    ok('groundwork comes from the chapter itself (N07 before Scanning)', chips.includes('n07') && chips.includes('00'), chips);
    await p.click('[data-skip="n09"]'); ok('a removed groundwork topic stays visible so it can return', await p.getAttribute('[data-skip="n09"]', 'aria-pressed') === 'false');
    await p.click('[data-star="03"]'); await p.fill('[name=exam]', '2027-02-10'); await shot(p, 'form-en', true); await p.click('.pl-form button.pri'); await p.waitForSelector('.pl-map');
    const s = await state(p); ok('choices are saved', s.cfg.star[0] === '03' && s.cfg.skip[0] === 'n09' && s.cfg.exam === '2027-02-10');
    ok('map shows chosen and added topics, without the removed one', await p.isVisible('.pl-node[data-id="03"]') && !(await p.$('.pl-node[data-id="n09"]')));
    ok('lines are drawn between topics', await p.locator('.pl-map path').count() > 3);
    const nT = await p.locator('.pl-tasks').first().locator('input').count(); for (let i = 0; i < nT; i++) await p.locator('.pl-tasks').first().locator('input:not(:checked)').first().click();
    ok('ticking all of today does not pull more work into today', await p.locator('.pl-tasks').first().locator('input:not(:checked)').count() === 0);
    await p.reload(); await p.waitForSelector('.pl-map'); ok('ticks survive a reload', await p.locator('.pl-tasks').first().locator('input:checked').count() === nT);
    await p.locator('.pl-tasks').first().locator('input:checked').first().click(); ok('a tick can be undone', await p.locator('.pl-tasks').first().locator('input:not(:checked)').count() >= 1);
    // site's own done button ↔ map
    await p.goto(B + '#ch-n06'); await p.click('.done-btn'); await p.goto(B + '#plan'); await p.waitForSelector('.pl-map'); ok('"Mark as done" in a chapter updates the map', await p.isVisible('.pl-node.done[data-id="n06"]'));
    // a missed week
    await p.clock.setFixedTime(new Date('2027-01-12T09:00:00')); await p.reload(); await p.waitForSelector('.pl-map'); ok('missed days are reported and moved', /passed without progress/.test(await p.textContent('#main')) && await p.locator('.pl-tasks').first().locator('input').count() > 0);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=ics]')]); const ics = fs.readFileSync(await d.path(), 'utf8'); ok('calendar file has events and reminders', /BEGIN:VEVENT/.test(ics) && /TRIGGER:-PT15M/.test(ics));
    const [k] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=bak]')]); const bak = await k.path();
    const q = await open('he'); await q.goto(B + '#plan'); await q.waitForSelector('.pl-form'); const [c] = await Promise.all([q.waitForEvent('filechooser'), q.click('[data-act=res]')]); await c.setFiles(bak); await q.waitForSelector('.pl-map'); ok('a backup opens in another browser, in Hebrew', /התכנית שלי/.test(await q.textContent('h1')) && await q.isVisible('.pl-node.done[data-id="n06"]'));
    await p.click('[data-act=del]'); ok('delete needs a second click', !!(await state(p))); await p.click('[data-act=del]'); await p.waitForSelector('.pl-form'); ok('delete removes the plan and keeps the progress ticks', !(await state(p)).cfg.topics.length && (await p.evaluate(() => localStorage.getItem('netsec-done'))).includes('n06'));
  }
  { // course map with personal tracking, no plan needed
    const p = await open('en'), nodes = id => p.locator(`.cm-node[data-st="${id}"]`), row = i => p.locator('.cm-topics input').nth(i); await p.goto(B + '#map'); await p.waitForSelector('.cm-node[aria-current]');
    ok('the course map opens for everyone with 12 stations', await p.locator('.cm-node').count() === 12 && !(await state(p))); await shot(p, 'course-en', true);
    await nodes('08').click(); await p.waitForFunction(() => /E-mail security/.test(document.querySelector('.cm-st h2').textContent)); ok('a station has its own address', p.url().endsWith('#map-08'));
    ok('topics link to their section in the chapter', await p.getAttribute('.cm-topics a >> nth=1', 'href') === '#ch-08--spoof');
    const all = await p.locator('.cm-topics input').count(); await row(0).click(); await row(1).click(); ok('ticks are counted on the station', /2 of 9/.test(await nodes('08').textContent()));
    await p.reload(); await p.waitForSelector('.cm-node[aria-current]'); ok('topic ticks survive a reload', await p.locator('.cm-topics input:checked').count() === 2);
    const done = () => p.evaluate(() => (localStorage.getItem('netsec-done') || '').includes('08')); for (let i = 2; i < all; i++) await row(i).click(); ok('the last topic marks the chapter done on the site', await done() && await p.isVisible('.cm-node.done[data-st="08"]'));
    await row(3).click(); ok('unticking one topic reopens the chapter and keeps the others', !(await done()) && await p.locator('.cm-topics input:checked').count() === all - 1);
    await p.goto(B + '#ch-08'); await p.click('.done-btn'); await p.goto(B + '#map-08'); await p.waitForSelector('.cm-node.done[data-st="08"]'); ok('"Mark as done" in a chapter fills the station', await p.locator('.cm-topics input:checked').count() === all);
    await p.goto(B + '#map-03'); await p.waitForFunction(() => /Network scanning/.test(document.querySelector('.cm-st h2').textContent)); await p.click('[data-plan=add]'); await p.waitForSelector('.pl-form'); ok('"Add to my plan" opens the form with the topic chosen', await p.isChecked('[name=topic][value="03"]'));
    await p.fill('[name=exam]', '2027-02-10'); await p.click('.pl-form button.pri'); await p.waitForSelector('.pl-map'); ok('topics ticked before the plan stay ticked', Object.keys((await state(p)).log).some(k => k.startsWith('T:08:')));
    await p.goto(B + '#map-05'); await p.waitForFunction(() => /DoS/.test(document.querySelector('.cm-st h2').textContent)); await p.click('[data-plan=add]'); await p.waitForSelector('[data-plan=drop]'); ok('with a plan, a topic is added on the map itself', (await state(p)).cfg.topics.join() === '03,05' && /In your plan/.test(await p.textContent('.cm-plan')) && await p.isVisible('.cm-node.mine[data-st="05"]')); await shot(p, 'course-plan-en', true);
    await p.click('[data-plan=drop]'); await p.waitForSelector('[data-plan=add]'); ok('and removed there', (await state(p)).cfg.topics.join() === '03');
    await p.goto(B + '#plan'); await p.waitForSelector('.pl-map'); await p.click('[data-act=del]'); await p.click('[data-act=del]'); await p.waitForSelector('.pl-form'); await p.goto(B + '#map-08'); await p.waitForSelector('.cm-node.done[data-st="08"]'); ok('deleting the plan keeps the tracking', true);
    await p.goto(B + '#home'); await p.click('.prog-reset'); await p.click('.prog-reset'); await p.goto(B + '#map-08'); await p.waitForSelector('.cm-topics'); ok('the progress reset clears topics too', await p.locator('.cm-topics input:checked').count() === 0);
  }
  { // quiz results
    const p = await open('en'); await build(p, ['n01']); const run = async good => { await p.goto(B + '#ch-n01'); await p.waitForSelector('.quiz .opt');
      await p.evaluate(g => { const D = window.QUIZ_DATA.n01, strip = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; }; document.querySelectorAll('.quiz .qq').forEach((q, i) => { const o = [...q.querySelectorAll('.opt')], right = strip(D[i].o[D[i].a][0]), hit = o.find(b => b.querySelector('span').textContent === right); (g ? hit : o.find(b => b !== hit)).click(); }); }, good); await p.goto(B + '#plan'); await p.waitForSelector('.pl-map'); await p.waitForTimeout(150); };
    await run(false); ok('a failed quiz marks the topic and plans practice', await p.isVisible('.pl-node.weak[data-id="n01"]') && await p.locator('.pl-tasks .weak').count() === 1);
    await p.goto(B + '#home'); await run(true); ok('a passed quiz marks the chapter done and clears the practice', await p.isVisible('.pl-node.done[data-id="n01"]') && await p.locator('.pl-tasks .weak').count() === 0 && (await p.evaluate(() => localStorage.getItem('netsec-done'))).includes('n01'));
  }
  { // overload
    const p = await open('en'); await p.goto(B + '#plan'); await p.waitForSelector('.pl-form'); await p.click('[data-act=g-all]'); await p.fill('[name=exam]', '2027-01-17'); ok('the form warns before saving', await p.locator('#plPv.warn').count() === 1);
    await p.click('.pl-form button.pri'); await p.waitForSelector('.pl-msg.warn'); ok('an overloaded plan says so', true); await shot(p, 'overload-en');
    const fix = p.locator('[data-act^=fix]').first(); if (await fix.count()) { await fix.click(); } else ok('no single fix: says so', /No single change/.test(await p.textContent('.pl-msg.warn')));
  }
  for (const lang of ['en', 'he']) for (const scheme of ['light', 'dark']) { // layout
    const p = await open(lang, { viewport: { width: 360, height: 740 }, colorScheme: scheme }); await p.goto(B + '#map-09'); await p.waitForSelector('.cm-node[aria-current]'); ok(`${lang} ${scheme}: course map fits 360px`, await wide(p) <= 1, await wide(p)); await shot(p, `course-${lang}-${scheme}-m`, true); await p.goto(B + '#plan'); await p.waitForSelector('.pl-form'); ok(`${lang} ${scheme}: form fits 360px`, await wide(p) <= 1, await wide(p)); await shot(p, `form-${lang}-${scheme}-m`);
    await build(p, ['03', '05', '07']); ok(`${lang} ${scheme}: map fits 360px`, await wide(p) <= 1, await wide(p)); await shot(p, `map-${lang}-${scheme}-m`, true);
    await p.setViewportSize({ width: 1200, height: 900 }); await p.waitForTimeout(150); await shot(p, `map-${lang}-${scheme}`, true);
    await p.goto(B + '#map-03'); await p.waitForSelector('.cm-node.mine'); for (const w of [768, 1000, 1200, 1440]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(80); const hit = await p.evaluate(() => { const l = [...document.querySelectorAll('.cm-node')].map(e => [e.dataset.st, e.getBoundingClientRect()]), x = []; l.forEach(([a, r], i) => l.slice(i + 1).forEach(([b, q]) => { if (r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) x.push(a + ' ' + b); })); return x; }); ok(`${lang} ${scheme}: stations don't overlap at ${w}px`, !hit.length && await wide(p) <= 1, hit); }
    await shot(p, `course-${lang}-${scheme}`, true); await p.goto(B + '#home'); await p.waitForTimeout(200); await shot(p, `home-${lang}-${scheme}`);
  }
  if (!EMU) console.log('  skip accounts and access rules: the Firebase emulators are not running');
  else {
    const R = `http://${EMU}/v1/projects/demo-plan/databases/(default)/documents`, IDT = `http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts`, OOB = `http://${AUTH}/emulator/v1/projects/demo-plan/oobCodes`;
    await fetch(`http://${AUTH}/emulator/v1/projects/demo-plan/accounts`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } }); await fetch(`http://${EMU}/emulator/v1/projects/demo-plan/databases/(default)/documents`, { method: 'DELETE' }); // start empty
    const google = (p, email) => p.evaluate(e => { window.__google = JSON.stringify({ sub: 'g-' + e, email: e, email_verified: true, name: 'Test Student' }); }, email);
    const account = async p => { await p.goto(B + '#account'); await p.waitForSelector('.ac [data-do], .ac form'); }, msg = p => p.textContent('.ac .pl-msg'), says = (p, re) => p.waitForFunction(r => new RegExp(r).test((document.querySelector('.ac .pl-msg') || {}).textContent), re.source);
    const mailForm = async (p, email, pass, reg) => { await account(p); if (reg && !(await p.$('.ac [autocomplete=new-password]'))) await p.click('[data-do=mode]'); await p.fill('.ac [name=email]', email); await p.fill('.ac [name=pass]', pass); await p.click('[data-f=mail] button'); };
    const saved = p => p.waitForFunction(() => /saved to your account|שמור בחשבון/.test((document.querySelector('#plAcc, .ac') || {}).textContent) && !!document.querySelector('#acBtn.on'));
    const openLink = async (email, more = '') => { const l = (await (await fetch(OOB)).json()).oobCodes.filter(c => c.email === email).pop(); await fetch(l.oobLink + more); return l; };

    // e-mail and password; the progress already in the browser moves into the account
    const a = await open('en'), out = []; a.on('request', r => { if (!r.url().startsWith(B)) out.push(r.url()); });
    await build(a, ['n01', 'n06']); await a.goto(B + '#map'); await a.waitForSelector('#plAcc'); ok('signed out: nothing is sent anywhere and the sign-in code is not loaded', !out.filter(u => !/fonts\./.test(u)).length && !(await a.evaluate(() => performance.getEntriesByType('resource').some(r => /firebase-auth/.test(r.name)))), out);
    await account(a); await shot(a, 'account-out-en', true); ok('Apple is hidden until it is set up', !(await a.$('[data-v="apple.com"]')));
    await mailForm(a, 'dana@example.com', 'short', true); ok('a short password is refused', /8 characters/.test(await msg(a)));
    await a.fill('.ac [name=pass]', 'correct horse 1'); await a.click('[data-f=mail] button'); await a.waitForSelector('[data-do=verified]'); await shot(a, 'account-verify-en', true);
    await a.click('[data-do=verified]'); await says(a, /isn’t confirmed/); ok('nothing is saved before the e-mail is confirmed', !(await a.$('#acBtn.on')) && !out.some(u => u.includes(EMU)));
    ok('the confirmation message was sent', (await openLink('dana@example.com')).requestType === 'VERIFY_EMAIL');
    await a.click('[data-do=verified]'); await saved(a); await shot(a, 'account-in-en', true); ok('the existing plan is attached to the account', (await state(a)).cfg.topics.join() === 'n01,n06');

    // second device: clean browser gets everything without a question
    const b = await open('he'); await mailForm(b, 'dana@example.com', 'wrong password'); await says(b, /לא נכונים/); ok('a wrong password is refused', true);
    await b.fill('.ac [name=pass]', 'correct horse 1'); await b.click('[data-f=mail] button'); await saved(b); ok('a second device gets the plan', (await state(b)).cfg.topics.join() === 'n01,n06');
    await a.goto(B + '#plan'); await a.waitForSelector('.pl-tasks'); await a.context().setOffline(true); await a.locator('.pl-tasks input').first().click(); const ka = Object.keys((await state(a)).log);
    await a.waitForFunction(() => /No connection/.test(document.querySelector('#plAcc').textContent)); ok('offline is reported and the tick is kept', ka.length > 0);
    await b.goto(B + '#ch-n06'); await b.click('.done-btn'); await b.waitForTimeout(3800); await a.context().setOffline(false); await a.waitForSelector('.pl-node.done[data-id="n06"]'); await a.waitForTimeout(300); await b.reload(); await b.waitForFunction(k => { const s = JSON.parse(localStorage.getItem('netsec-plan')); return k.every(x => s.log[x] && s.log[x].on); }, ka);
    ok('ticks from both devices end up on both, also after a reload', (await state(a)).log['L:n06'].on);

    // several ways into one account
    await google(b, 'dana@example.com'); await account(b); await b.click('[data-do=link][data-v="google.com"]'); await b.waitForSelector('[data-do=unlink][data-v="google.com"]'); await shot(b, 'account-in-he', true);
    const g = await open('en'); await account(g); await google(g, 'dana@example.com'); await g.click('[data-do=popup]'); await saved(g); ok('Google opens the same account after linking', (await state(g)).cfg.topics.join() === 'n01,n06');
    await account(g); await g.click('[data-do=unlink][data-v="google.com"]'); await g.waitForSelector('[data-do=link]'); ok('the last way to sign in cannot be removed', !(await g.$('[data-do=unlink]')));

    // someone else on a browser that has progress
    const c = await open('en'); await c.goto(B + '#map-02'); await c.waitForSelector('.cm-topics'); await c.locator('.cm-topics input').first().click(); const t0 = Object.keys((await state(c)).log)[0];
    await account(c); await google(c, 'dana@example.com'); await c.click('[data-do=popup]'); await c.waitForSelector('[data-do=drop]'); await shot(c, 'account-choose-en', true); ok('progress on both sides: the student is asked first', !(await c.$('#acBtn.on')));
    await c.click('[data-do=drop]'); await saved(c); let s = await state(c); ok('"only the account" drops this browser’s progress', !s.log[t0] && s.cfg.topics.join() === 'n01,n06');
    await account(c); await c.click('[data-do=leave]'); await c.waitForSelector('[data-f=mail]'); ok('signing out clears this browser', !(await state(c)) && !(await c.evaluate(() => localStorage.getItem('netsec-account') || (localStorage.getItem('netsec-done') || '').replace(/[[\]{}]/g, ''))));
    await google(c, 'noa@example.com'); await c.click('[data-do=popup]'); await saved(c); s = await state(c); ok('the next student does not get the previous one’s progress', !s || (!s.cfg.topics.length && !Object.keys(s.log).length), s);
    await c.goto(B + '#ch-01'); await c.click('.done-btn'); await c.goto(B + '#map'); await c.waitForSelector('#plAcc'); await c.waitForTimeout(3500); await saved(c); ok('a chapter tick alone is saved to the account', (await state(c)).log['L:01'].on);
    const d = await open('en'); await d.goto(B + '#map-02'); await d.waitForSelector('.cm-topics'); await d.locator('.cm-topics input').first().click(); await account(d); await google(d, 'noa@example.com'); await d.click('[data-do=popup]'); await d.click('[data-do=keep]'); await saved(d); s = await state(d); ok('"add to my account" keeps both', s.log[t0].on && s.log['L:01'].on);

    await account(d); await d.click('[data-do=setpass]'); await says(d, /set a password/); await openLink('noa@example.com', '&newPassword=battery%20staple%202');
    const h = await open('en'); await mailForm(h, 'noa@example.com', 'battery staple 2'); await saved(h); await account(h); ok('a password can be added to a Google account', !(await h.$('[data-do=setpass]')) && (await state(h)).log['L:01'].on);
    await h.click('[data-do=leave]'); await h.waitForSelector('[data-f=mail]'); await google(h, 'noa@example.com'); await h.click('[data-do=popup]'); await saved(h); ok('and Google still opens the same account', (await state(h)).log['L:01'].on);

    // deleting the plan must not come back from the account
    await b.goto(B + '#plan'); await b.waitForSelector('[data-act=del]'); await b.click('[data-act=del]'); await b.click('[data-act=del]'); await b.waitForSelector('.pl-form'); await b.waitForTimeout(3800); await g.reload(); await g.waitForFunction(() => JSON.parse(localStorage.getItem('netsec-plan')).cfg.topics.length === 0); ok('a deleted plan is deleted on the other devices, and chapter ticks stay', (await state(g)).log['L:n06'].on);

    // password reset doesn't reveal who has an account
    const e = await open('en'); await account(e); await e.click('[data-do=forgot]'); await says(e, /Enter your e-mail/); await e.fill('.ac [name=email]', 'nobody@example.com'); await e.click('[data-do=forgot]'); await says(e, /If there is an account/); const m1 = await msg(e); await e.fill('.ac [name=email]', 'dana@example.com'); await e.click('[data-do=forgot]'); await says(e, /If there is an account/); ok('password reset says the same with and without an account', m1 === await msg(e));

    // rules, with real tokens
    const token = async (email, verified) => { const j = await (await fetch(IDT + ':signUp?key=x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'long enough 3', returnSecureToken: true }) })).json(); if (!verified) return j; await fetch(IDT + ':sendOobCode?key=x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestType: 'VERIFY_EMAIL', idToken: j.idToken }) }); await openLink(email); return Object.assign(j, await (await fetch(IDT + ':signInWithPassword?key=x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'long enough 3', returnSecureToken: true }) })).json()); };
    const u = await token('u@example.com', true), v = await token('v@example.com', false), x = { stringValue: 'x' }, H = k => k ? { Authorization: 'Bearer ' + k.idToken } : {};
    const put = (k, id, fields, t = true) => fetch(R + ':commit', { method: 'POST', headers: H(k), body: JSON.stringify({ writes: [{ update: { name: 'projects/demo-plan/databases/(default)/documents/accounts/' + id, fields }, ...(t ? { updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] } : {}) }] }) }).then(r => r.status);
    const read = (k, p) => fetch(R + p, { headers: H(k) }).then(r => r.status), query = k => fetch(R + ':runQuery', { method: 'POST', headers: H(k), body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'accounts' }] } }) }).then(r => r.status);
    ok('rules: a student writes and reads their own document', await put(u, u.localId, { d: x }) === 200 && await read(u, '/accounts/' + u.localId) === 200);
    ok('rules: another student can’t read, write or delete it', await read(await token('w@example.com', true), '/accounts/' + u.localId) === 403 && await put(u, v.localId, { d: x }) === 403 && (await fetch(R + '/accounts/' + u.localId, { method: 'DELETE', headers: H(v) })).status === 403);
    ok('rules: signed out is denied', await read(null, '/accounts/' + u.localId) === 403 && await put(null, u.localId, { d: x }) === 403); ok('rules: an unconfirmed e-mail is denied', await put(v, v.localId, { d: x }) === 403);
    ok('rules: listing and queries are denied', await read(u, '/accounts') === 403 && await query(u) === 403); ok('rules: other collections are denied', await read(u, '/users/' + u.localId) === 403);
    ok('rules: extra fields, oversized data and client-made times are denied', await put(u, u.localId, { d: x, x }) === 403 && await put(u, u.localId, { d: { stringValue: 'x'.repeat(150001) } }) === 403 && await put(u, u.localId, { d: x, t: { timestampValue: '2030-01-01T00:00:00Z' } }, false) === 403);

    // deleting the account
    await google(g, 'dana@example.com'); await account(g); await g.click('[data-f=del] button'); await says(g, /was deleted/); ok('deleting the account keeps the progress in this browser', (await state(g)).log['L:n06'].on && !(await g.$('#acBtn.on')));
    await b.goto(B + '#account'); await b.reload(); await b.waitForSelector('[data-f=mail]'); await b.waitForTimeout(600); ok('the other device is signed out and keeps its progress', !(await b.$('#acBtn.on')) && (await state(b)).log['L:n06'].on);
    await mailForm(e, 'dana@example.com', 'battery staple 2'); await says(e, /is wrong/); ok('a deleted account can’t be opened', true);
    await mailForm(e, 'solo@example.com', 'long enough 4', true); await e.waitForSelector('[data-do=verified]'); await e.fill('[data-f=del] [name=pass]', 'long enough 4'); await e.click('[data-f=del] button'); await says(e, /was deleted/); ok('an unconfirmed account can be deleted with its password', true);
    for (const w of [320, 390]) for (const lang of ['en', 'he']) { const p = await open(lang, { viewport: { width: w, height: 760 }, hasTouch: true, isMobile: true }); await account(p); ok(`${lang}: the account page fits ${w}px`, await wide(p) <= 1, await wide(p)); await shot(p, `account-${lang}-${w}`, true); }
  }
  if (EMU) { // the confirmation e-mail goes out after the next form is open: a password typed meanwhile must stay
    const p = await open('en'); await p.route('**/accounts:sendOobCode**', async r => { await new Promise(x => setTimeout(x, 1500)); r.continue(); });
    await p.goto(B + '#account'); await p.waitForSelector('.ac form'); await p.click('[data-do=mode]'); await p.fill('.ac [name=email]', 'slow@example.com'); await p.fill('.ac [name=pass]', 'long enough 5'); await p.click('[data-f=mail] button');
    await p.waitForSelector('[data-do=verified]'); await p.fill('[data-f=del] [name=pass]', 'long enough 5'); await p.waitForTimeout(2500); const v = await p.inputValue('[data-f=del] [name=pass]');
    ok('a password typed while the e-mail is being sent is not wiped', v === 'long enough 5', v);
  }
  ok('no JavaScript errors', !errors.length, errors.slice(0, 3));
  await browser.close(); server.close(); console.log(`\n${n - fails.length} passed, ${fails.length} failed`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
