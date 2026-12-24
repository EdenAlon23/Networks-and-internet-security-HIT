// Browser regression tests for the bugs found in the QA audit. Needs Playwright:
//   npm install --no-save playwright && npx playwright install chromium && node tests/e2e.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (err, buf) => { if (err) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); res.end(buf); });
});

const fails = []; let passed = 0;
const check = (name, ok, detail) => { if (ok) { passed++; console.log('  ok   ' + name); } else { fails.push(name); console.log('  FAIL ' + name + (detail ? ' → ' + JSON.stringify(detail) : '')); } };

(async () => {
  await new Promise(r => server.listen(0, r));
  const B = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const open = async (lang = 'en', opts = {}) => {
    const ctx = await browser.newContext(opts);
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('t')) { localStorage.setItem('netsec-lang', l); sessionStorage.setItem('t', 1); } } catch (e) {} }, lang);
    // fonts are not needed for the tests and may be unreachable in CI
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(p.url() + ' ' + e.message));
    return [ctx, p];
  };
  const text = (p, sel) => p.evaluate(s => (document.querySelector(s) || {}).textContent || '', sel);

  // 1. a slow chapter load must not replace the chapter the reader moved to
  {
    const [ctx, p] = await open();
    await p.route('**/ch/n08-network-data.html', async r => { await new Promise(x => setTimeout(x, 1500)); r.continue(); });
    await p.goto(B + '#home'); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#ch-n08'; }); await p.waitForTimeout(100);
    await p.evaluate(() => { location.hash = '#ch-n01'; }); await p.waitForTimeout(2200);
    const h1 = await text(p, '#main h1');
    check('slow chapter load does not overwrite the newer chapter', /Internet/.test(h1) && !/data plane/i.test(h1), h1);
    await p.evaluate(() => { location.hash = '#sum-n08'; }); await p.waitForTimeout(100);
    await p.evaluate(() => { location.hash = '#home'; }); await p.waitForTimeout(2000);
    check('slow summary load does not overwrite the home page', /packet by packet/.test(await text(p, '#main h1')));
    await ctx.close();
  }
  // 2. search highlighting stays valid HTML; Hebrew prefixes; short terms match word starts only
  {
    const [ctx, p] = await open();
    await p.goto(B + '#home'); await p.waitForFunction(() => document.querySelector('#q'));
    await p.waitForTimeout(1500);
    for (const q of ['mark ar', 'amp lt', 'quot']) {
      await p.fill('#q', q); await p.waitForTimeout(100);
      const bad = await p.evaluate(() => [...document.querySelectorAll('#results small')].map(s => s.innerHTML).filter(h => /<[^>]*<mark>|&[a-z]*<mark>|<mark>[^<]*<mark>/.test(h) || /&lt;\/?mark/.test(h)));
      check(`search "${q}": highlighting does not break the markup`, bad.length === 0, bad[0]);
    }
    await ctx.close();
    const [c2, h] = await open('he');
    await h.goto(B + '#home'); await h.waitForTimeout(2000);
    const n = async q => { await h.fill('#q', q); await h.waitForTimeout(100); return h.locator('#results .res').count(); };
    const base = await n('הצפנה'), pref = await n('בהצפנה');
    check('Hebrew search: a prefix letter (בהצפנה) finds as much as the bare word (הצפנה)', pref >= Math.min(base, 5), { base, pref });
    await h.fill('#q', 'חומת אש'); await h.waitForTimeout(100);
    const top = await text(h, '#results .res b');
    check('Hebrew search: "חומת אש" finds the firewall sections', /firewall/i.test(top), top);
    await c2.close();
  }
  // 3. unknown links show a not-found page in both languages
  for (const lang of ['en', 'he']) {
    const [ctx, p] = await open(lang);
    for (const hsh of ['#ch-99', '#ch-n99', '#garbage', '#v-nope']) {
      await p.goto(B + hsh); await p.waitForTimeout(400);
      const h1 = await text(p, '#main h1');
      check(`${lang}: ${hsh} shows "not found"`, lang === 'en' ? /not found/i.test(h1) : /לא נמצא/.test(h1), h1);
    }
    await p.goto(B + '#ch-01'); await p.waitForTimeout(500);
    check(`${lang}: a real chapter still opens`, /cyber|סייבר/i.test(await text(p, '#main h1')));
    await ctx.close();
  }
  // 4. quiz: answers are shuffled, a double click counts once, the reset button works
  {
    const [ctx, p] = await open();
    await p.goto(B + '#quiz-net'); await p.waitForTimeout(500);
    await p.selectOption('#qzN', '40'); await p.waitForTimeout(200);
    const pos = await p.evaluate(async () => {
      const out = [];
      for (const q of document.querySelectorAll('#qzHost .qq')) { q.querySelector('.opt').click(); out.push([...q.querySelectorAll('.opt')].findIndex(b => b.classList.contains('ok'))); }
      return out;
    });
    const share = Math.max(...[0, 1, 2, 3].map(k => pos.filter(x => x === k).length)) / pos.length;
    check('quiz: changing the question count builds a new set of that size', pos.length === 40, pos.length);
    check('quiz: no answer position holds more than 50% of the right answers', share <= 0.5, share);
    await p.goto(B + '#ch-n01'); await p.waitForTimeout(600);
    const first = p.locator('.quiz .qq').first();
    await first.locator('.opt').first().dblclick();
    check('quiz: a double click is counted once', /: \d \/ 1 /.test(await p.locator('.quiz .score').first().textContent()));
    await p.locator('.quiz .quiz-reset').first().click();
    check('quiz: reset clears the score', /: 0 \/ 0 /.test(await p.locator('.quiz .score').first().textContent()));
    await ctx.close();
  }
  // 5. every page loads without errors or sideways scrolling on a phone, in both languages
  {
    const [ctx, p] = await open('en');
    await p.goto(B); const routes = await p.evaluate(() => ['home', 'videos', 'quiz', 'sum', ...[...document.querySelectorAll('#rail a[data-ch]')].map(a => a.getAttribute('href').slice(1))]);
    await ctx.close();
    for (const lang of ['en', 'he']) {
      const [c, q] = await open(lang, { viewport: { width: 360, height: 740 } });
      const wide = [];
      for (const r of routes) { await q.goto(B + '#' + r); await q.waitForTimeout(250); const w = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (w > 1) wide.push(r); }
      check(`${lang}: ${routes.length} pages fit a 360px screen`, wide.length === 0, wide);
      await c.close();
    }
  }
  check('no JavaScript errors on any page', errors.length === 0, errors.slice(0, 3));
  await browser.close(); server.close();
  console.log(`\n${passed} passed, ${fails.length} failed`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
