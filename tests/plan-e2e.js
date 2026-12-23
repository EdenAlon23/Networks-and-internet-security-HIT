// Learning map in a real browser: node tests/plan-e2e.js (needs Playwright, like e2e.js)
// Sync and access rules run against the Firestore emulator when FIRESTORE_EMULATOR_HOST is set; see docs/learning-map.md.
// SHOTS=dir also saves screenshots.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), EMU = process.env.FIRESTORE_EMULATOR_HOST, SHOTS = process.env.SHOTS;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('plan/config.js')) { r.writeHead(200, { 'Content-Type': TYPES['.js'] }); return r.end(EMU ? `window.PLAN_SYNC={projectId:'demo-plan',host:'http://${EMU}'}` : "window.PLAN_SYNC={projectId:''}"); }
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
  if (!EMU) console.log('  skip sync and access rules: FIRESTORE_EMULATOR_HOST is not set');
  else {
    const R = `http://${EMU}/v1/projects/demo-plan/databases/(default)/documents`, a = await open('en'); await build(a, ['n01', 'n06']);
    let sent = ''; a.on('request', r => { sent += r.url() + (r.postData() || ''); });
    await a.click('[data-act=synOn]'); await a.waitForSelector('.pl-secret'); await a.waitForFunction(() => /Synced/.test((document.querySelector('#plSt') || {}).textContent)); const code = await a.textContent('.pl-secret'); await shot(a, 'sync-en', true);
    ok('neither the code nor the plan leaves the browser readable', !sent.includes(code) && !sent.includes(code.replace(/-/g, '')) && !/topics|2027-02-10/.test(sent) && /commit/.test(sent));
    const b = await open('he'); await b.goto(B + '#plan'); await b.waitForSelector('.pl-join'); await b.fill('[name=code]', 'abc'); await b.click('.pl-join button'); ok('a bad code is refused', /לא תקין/.test(await b.textContent('.pl-join [role=alert]')));
    await b.fill('[name=code]', 'AAAA-AAAA-AAAA-AAAA-AAAA'); await b.click('.pl-join button'); await b.waitForFunction(() => /לא נמצאה/.test(document.querySelector('.pl-join [role=alert]').textContent)); ok('an unknown code finds nothing', true);
    await b.fill('[name=code]', code.toLowerCase().replace(/-/g, ' ')); await b.click('.pl-join button'); await b.waitForSelector('.pl-map'); ok('the code opens the map on a second device', (await state(b)).cfg.topics.join() === 'n01,n06');
    // both devices change something while apart
    await a.context().setOffline(true); await a.locator('.pl-tasks input').first().click(); const ka = Object.keys((await state(a)).log); await a.waitForFunction(() => /No connection/.test(document.querySelector('#plSt').textContent), null, { timeout: 8000 }); ok('offline is reported and the tick is kept', ka.length > 0);
    await b.goto(B + '#ch-n06'); await b.click('.done-btn'); await b.waitForTimeout(3600); await a.context().setOffline(false); await a.waitForSelector('.pl-node.done[data-id="n06"]', { timeout: 8000 }); await a.waitForTimeout(300); await b.goto(B + '#home'); await b.goto(B + '#plan'); await b.reload(); await b.waitForTimeout(1200);
    const sa = await state(a), sb = await state(b); ok('ticks from both devices end up on both', ka.every(k => sb.log[k] && sb.log[k].on) && sa.log['L:n06'].on, [Object.keys(sa.log), Object.keys(sb.log)]);
    // rules
    const id = 'a'.repeat(64), name = 'projects/demo-plan/databases/(default)/documents/plans/', put = (i, fields, t = true) => fetch(R + ':commit', { method: 'POST', body: JSON.stringify({ writes: [{ update: { name: name + i, fields }, ...(t ? { updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] } : {}) }] }) }).then(r => r.status), d = { stringValue: 'x' };
    ok('rules: a valid write passes', await put(id, { d }) === 200); ok('rules: listing is denied', (await fetch(R + '/plans')).status === 403);
    ok('rules: queries are denied', (await fetch(R + ':runQuery', { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'plans' }] } }) })).status === 403);
    ok('rules: short ids are denied', await put('abc', { d }) === 403); ok('rules: extra fields are denied', await put(id, { d, x: d }) === 403); ok('rules: oversized data is denied', await put(id, { d: { stringValue: 'x'.repeat(150001) } }) === 403); ok('rules: a client-made time is denied', await put(id, { d, t: { timestampValue: '2030-01-01T00:00:00Z' } }, false) === 403);
    ok('rules: other collections are denied', (await fetch(R + '/users/' + id)).status === 403);
    // tracking without a plan syncs too
    const c = await open('en'); await c.goto(B + '#map-02'); await c.waitForSelector('.cm-topics'); await c.locator('.cm-topics input').first().click(); await c.click('[data-act=synOn]'); await c.waitForFunction(() => /Synced/.test((document.querySelector('#plSt') || {}).textContent));
    const e = await open('he'); await e.goto(B + '#plan'); await e.waitForSelector('.pl-join'); await e.fill('[name=code]', await c.textContent('.pl-secret')); await e.click('.pl-join button'); await e.waitForSelector('.cm-node[aria-current]'); await e.goto(B + '#map-02'); await e.waitForFunction(() => /OSINT/.test(document.querySelector('.cm-st h2').textContent)); ok('tracking without a plan opens on a second device', await e.locator('.cm-topics input:checked').count() === 1);
    // delete in the cloud
    await a.click('[data-act=synDel]'); await a.click('[data-act=synDel]'); await a.waitForSelector('[data-act=synOn]'); await b.reload(); await b.waitForSelector('[data-act=synOn]', { timeout: 8000 }); ok('deleting the cloud copy disconnects both devices and keeps their maps', !!(await state(a)) && !!(await state(b)));
  }
  ok('no JavaScript errors', !errors.length, errors.slice(0, 3));
  await browser.close(); server.close(); console.log(`\n${n - fails.length} passed, ${fails.length} failed`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
