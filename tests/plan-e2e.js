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
    const q = await open('he'); await q.goto(B + '#plan'); await q.waitForSelector('.pl-form'); const [c] = await Promise.all([q.waitForEvent('filechooser'), q.click('[data-act=res]')]); await c.setFiles(bak); await q.waitForSelector('.pl-map'); ok('a backup opens in another browser, in Hebrew', /המפה שלי/.test(await q.textContent('h1')) && await q.isVisible('.pl-node.done[data-id="n06"]'));
    await p.click('[data-act=del]'); ok('delete needs a second click', !!(await state(p))); await p.click('[data-act=del]'); await p.waitForSelector('.pl-form'); ok('delete removes the map and keeps the progress ticks', !(await state(p)) && (await p.evaluate(() => localStorage.getItem('netsec-done'))).includes('n06'));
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
    const p = await open(lang, { viewport: { width: 360, height: 740 }, colorScheme: scheme }); await p.goto(B + '#plan'); await p.waitForSelector('.pl-form'); ok(`${lang} ${scheme}: form fits 360px`, await wide(p) <= 1, await wide(p)); await shot(p, `form-${lang}-${scheme}-m`);
    await build(p, ['03', '05', '07']); ok(`${lang} ${scheme}: map fits 360px`, await wide(p) <= 1, await wide(p)); await shot(p, `map-${lang}-${scheme}-m`, true);
    await p.setViewportSize({ width: 1200, height: 900 }); await p.waitForTimeout(150); await shot(p, `map-${lang}-${scheme}`, true); await p.goto(B + '#home'); await p.waitForTimeout(200); await shot(p, `home-${lang}-${scheme}`);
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
    // delete in the cloud
    await a.click('[data-act=synDel]'); await a.click('[data-act=synDel]'); await a.waitForSelector('[data-act=synOn]'); await b.reload(); await b.waitForSelector('[data-act=synOn]', { timeout: 8000 }); ok('deleting the cloud copy disconnects both devices and keeps their maps', !!(await state(a)) && !!(await state(b)));
  }
  ok('no JavaScript errors', !errors.length, errors.slice(0, 3));
  await browser.close(); server.close(); console.log(`\n${n - fails.length} passed, ${fails.length} failed`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
