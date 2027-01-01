// Browser regression tests for the bugs found in the QA audit. Needs Playwright:
//   npm install --no-save playwright && npx playwright install chromium && node tests/e2e.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };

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
  // practice exams: answers survive a reload, unanswered questions need a second press, a perfect paper scores 100
  for (const lang of ['en', 'he']) {
    const [ctx, p] = await open(lang);
    await p.goto(B + '#exam'); await p.waitForSelector('.cards .card');
    check(`${lang}: the exam list has 13 chapter exams and a final`, await p.locator('.cards .card').count() === 14);
    await p.goto(B + '#exam-08'); await p.waitForSelector('.x-form');
    check(`${lang}: no answers are shown before the exam is finished`, await p.locator('.x-res:visible').count() === 0);
    await p.click('.x-go'); check(`${lang}: an unanswered exam asks before it ends`, await p.locator('.x-form.checked').count() === 0);
    await p.evaluate(() => { // answer everything correctly, from the data
      const set = (f, v) => { f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); };
      EXAM_DATA['08'].q.forEach((q, i) => { const el = document.querySelector('[data-n="' + i + '"]');
        if (q.t === 'mc') el.querySelector('input[value="' + q.a + '"]').click();
        else if (q.t === 'fill') q.parts.forEach((x, k) => set(el.querySelector('[data-k="' + k + '"]'), x.s ? x.a : ' ' + x.a[0] + ' '));
        else set(el.querySelector('textarea'), 'my <b>answer</b>'); });
    });
    await p.reload(); await p.waitForSelector('.x-form');
    check(`${lang}: answers survive a reload`, await p.locator('.x-item input:checked').count() === 4 && await p.locator('textarea').first().inputValue() === 'my <b>answer</b>');
    await p.click('.x-go');
    check(`${lang}: automatic questions are graded`, /70 \/ 100/.test(await text(p, '.x-score')), await text(p, '.x-score'));
    for (const c of await p.locator('.x-tick input').all()) await c.check();
    check(`${lang}: ticking the rubric completes the score`, /100 \/ 100/.test(await text(p, '.x-score')), await text(p, '.x-score'));
    await p.goto(B + '#exam'); await p.waitForSelector('.cards .card'); check(`${lang}: the list shows the last score`, /100/.test(await text(p, '.card[href="#exam-08"] .meta')));
    await p.goto(B + '#exam-99'); await p.waitForTimeout(200); check(`${lang}: an unknown exam shows "not found"`, /not found|לא נמצא/i.test(await text(p, '#main h1')));
    await p.goto(B + '#ch-05'); await p.waitForSelector('.x-btn'); await p.click('.x-btn >> nth=0'); await p.waitForSelector('.x-form');
    check(`${lang}: a chapter links to its exam`, p.url().endsWith('#exam-05'));
    await ctx.close();
  }
  // a wrong number must not pass because its point was dropped, and usual ways to write a right one still pass
  {
    const [ctx, p] = await open();
    const grade = async (id, n, vals) => { await p.goto(B + '#exam-' + id); await p.waitForSelector('.x-form'); await p.evaluate(([n, vals]) => { document.querySelectorAll('[data-n="' + n + '"] [data-k]').forEach((f, k) => { f.value = vals[k]; f.dispatchEvent(new Event('input', { bubbles: true })); }); }, [n, vals]); await p.click('.x-go'); await p.click('.x-go'); const r = await p.$$eval('[data-n="' + n + '"] li', l => l.map(e => e.className).join()); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto(B + '#home'); await p.waitForTimeout(50); return r; };
    const wrong = [await grade('12', 4, ['-9', '99.9', '9']), await grade('09', 5, ['20.3.0.113.5', '6.1000', '198.51.1007', '-61000', '45.00'])];
    check('exam: 99.9 for 999, 9 for 0.9 and a shifted IP address are graded wrong', wrong.every(r => /^bad(,bad)*$/.test(r)), wrong);
    const right = [await grade('12', 4, ['9', ' 1,000 ', '0.9 %']), await grade('09', 5, ['203.0.113.5', '61,000', '198.51.100.7 ', '61000', '4500.'])];
    check('exam: spaces, thousands commas and % do not fail a right number', right.every(r => /^ok(,ok)*$/.test(r)), right);
    // one press on "Start over" must not delete answers
    await p.goto(B + '#exam-07'); await p.waitForSelector('.x-form'); await p.locator('textarea').first().fill('long answer');
    await p.click('.x-again'); check('exam: one press on "Start over" keeps the answers', await p.locator('textarea').first().inputValue() === 'long answer');
    await p.click('.x-again'); check('exam: a second press starts over', await p.locator('textarea').first().inputValue() === '');
    await ctx.close();
  }
  // damaged or blocked storage: the exam still opens, is graded and shows a score
  {
    const before = errors.length, bad = [], ord = Array(8).fill([0, 1, 2, 3]);
    const finish = async (p, name) => { try { await p.goto(B + '#exam-08'); await p.waitForSelector('.x-form', { timeout: 3000 }); if (await p.locator('.x-go').isVisible()) { await p.click('.x-go'); await p.click('.x-go'); } if (!/ \/ 100/.test(await text(p, '.x-score')) || await p.locator('.x-item').count() !== 8) bad.push(name); } catch (e) { bad.push(name); } };
    const cases = [['netsec-exams', '"x"'], ['netsec-exams', '5'], ['draft', { ord }], ['draft', { a: 5, m: null, ord, done: true }], ['draft', { a: { 0: '"]x' }, m: {}, ord }], ['draft', { a: {}, m: {}, ord: Array(8).fill(0) }]];
    for (const [k, v] of cases) { const [ctx, p] = await open(); await ctx.addInitScript(([k, v]) => { k === 'draft' ? sessionStorage.setItem('netsec-exam-draft-08', JSON.stringify(v)) : localStorage.setItem(k, v); }, [k, v]); await finish(p, k + ' ' + JSON.stringify(v).slice(0, 40)); await ctx.close(); }
    const [ctx, p] = await open(); await ctx.addInitScript(() => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
    await finish(p, 'storage blocked');
    check('exam: opens and grades with damaged or blocked storage', !bad.length && errors.length === before, [bad, errors.slice(before, before + 2)]); errors.length = before;
    await p.click('#langBtn'); await p.waitForTimeout(400); check('the language button works when storage is blocked', await p.evaluate(() => window.LANG) === 'he' && p.url().endsWith('#exam-08'));
    await ctx.close();
  }
  // in-page links stay in their chapter, also when a section shares its name with a page
  for (const lang of ['en', 'he']) {
    const [ctx, p] = await open(lang); await p.goto(B); const chs = await p.evaluate(() => [...document.querySelectorAll('#rail a[href^="#ch-"]')].map(a => a.getAttribute('href'))); let n = 0; const left = [];
    for (const c of chs) {
      await p.evaluate(h => { location.hash = h; }, c); await p.waitForFunction(() => document.querySelector('#main nav.toc')); await p.waitForTimeout(60);
      const r = await p.evaluate(async c => { const out = [], as = [...document.querySelectorAll('#main nav.toc a')]; for (const a of as) { a.click(); if (location.hash !== c) { out.push(c + ' ' + a.getAttribute('href')); break; } } return [as.length, out]; }, c); n += r[0]; left.push(...r[1]);
    }
    check(`${lang}: ${n} contents links stay in their chapter`, n > 200 && !left.length, left);
    for (const h of ['#sum-99', '#quiz-zzz', '#map-99']) { await p.goto(B + h); await p.waitForTimeout(400); check(`${lang}: ${h} shows "not found"`, /not found|לא נמצא/i.test(await text(p, '#main h1')), await text(p, '#main h1')); }
    await p.goto(B + '#quiz'); const empty = await p.evaluate(() => [...document.querySelectorAll('#qzSel option')].filter(o => { o.parentElement.parentElement.value = o.value; o.parentElement.parentElement.dispatchEvent(new Event('change')); return !document.querySelector('#qzHost .qq'); }).map(o => o.textContent));
    check(`${lang}: every choice on the practice page has questions`, !empty.length, empty);
    await ctx.close();
  }
  // typing before the index is ready, Hebrew names of terms that the pages keep in English, and scrolling boxes by keyboard
  {
    const [ctx, p] = await open(); await p.route('**/ch/*.html', async r => { await new Promise(x => setTimeout(x, 700)); r.continue(); });
    await p.goto(B); await p.fill('#q', 'honeypot'); await p.waitForTimeout(2500);
    check('search: results appear by themselves when the index is ready', await p.locator('#results .res').count() > 0, await text(p, '#results')); await ctx.close();
    const [c2, h] = await open('he', { viewport: { width: 360, height: 740 } }); await h.goto(B); await h.waitForTimeout(1500);
    for (const [q, re] of [['מלכודת דבש', /honeypot/i], ['פונקציית גיבוב', /hash/i]]) { await h.fill('#q', q); await h.waitForTimeout(100); check(`Hebrew search: "${q}" finds the right section`, re.test(await text(h, '#results .res b')), await text(h, '#results .res b')); }
    await h.goto(B + '#ch-12'); await h.waitForTimeout(700);
    const stuck = await h.evaluate(() => [...document.querySelectorAll('#main pre,#main .tbl,#main .bitwrap,#main figure,#main .ap-stage')].filter(b => b.scrollWidth > b.clientWidth + 1 && b.tabIndex < 0).length);
    check('boxes that scroll sideways can be reached by keyboard', stuck === 0, stuck); await c2.close();
  }
  // ---- audit of 2027-01-01 ----
  // 6. formulas on the Hebrew pages are drawn left to right: the first character is left of the last one
  {
    const [ctx, p] = await open('he');
    const scrambled = (sel, list) => p.evaluate(([sel, list]) => {
      const out = [];
      for (const f of list) {
        let found = false;
        for (const el of document.querySelectorAll(sel)) {
          const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), ns = []; let all = ''; while (w.nextNode()) { ns.push([w.currentNode, all.length]); all += w.currentNode.data; }
          const at = all.indexOf(f); if (at < 0) continue; found = true;
          const box = k => { const [n, s] = ns.filter(x => x[1] <= k).pop(), r = document.createRange(); r.setStart(n, k - s); r.setEnd(n, k - s + 1); return r.getBoundingClientRect(); };
          const a = box(at), b = box(at + f.length - 1); if (Math.abs(a.top - b.top) < 14 && a.left > b.left) out.push(f); break;
        }
        if (!found) out.push('missing: ' + f);
      }
      return out;
    }, [sel, list]);
    await p.goto(B + '#ch-n02'); await p.waitForSelector('.quiz .opt'); let bad = await scrambled('.opt span', ['2 Mbps', '8 ms', '10 ms']);
    check('Hebrew quiz: values and units are in order', bad.length === 0, bad);
    bad = await scrambled('#main li, #main p, #main td', ['R = 2 Mbps', '/ 2.5·108 = 0.08 s']); await p.goto(B + '#ch-03'); await p.waitForSelector('#main table'); bad.push(...await scrambled('#main code', ['-sS', '-sU'])); check('Hebrew chapter: formulas are in order', bad.length === 0, bad);
    await p.goto(B + '#sum-07'); await p.waitForSelector('.sum-pts'); bad = await scrambled('.sum-pts li, .sum-keys li', ['n = p·q', 'z = (p−1)(q−1)', '·d mod z = 1']);
    const comma = await p.evaluate(() => [...document.querySelectorAll('.sum-pts bdi')].filter(b => /[,=]$/.test(b.textContent.trim())).length);
    check('Hebrew summary: formulas are in order and commas stay outside them', bad.length === 0 && comma === 0, [bad, comma]); await ctx.close();
  }
  // 7. a contents link can be opened in a new tab, and its address works
  {
    const [ctx, p] = await open(); await p.goto(B + '#ch-07'); await p.waitForSelector('.toc a, nav a[href*="rsa"]');
    const link = p.locator('#main nav a[href$="rsaatk"]').first(), href = await link.getAttribute('href');
    const [tab] = await Promise.all([ctx.waitForEvent('page', { timeout: 3000 }).catch(() => null), link.click({ modifiers: ['ControlOrMeta'] })]);
    check('contents links: Ctrl+click opens a new tab', !!tab);
    const q = await ctx.newPage(); await q.goto(B + href); await q.waitForTimeout(900);
    check('contents links: a copied address opens the chapter at that section', await q.evaluate(() => { const t = document.querySelector('#rsaatk'); return !!t && Math.abs(t.getBoundingClientRect().top) < 200; }), href); await ctx.close();
  }
  // 8. printing in dark mode uses dark ink
  {
    const [ctx, p] = await open('en', { colorScheme: 'dark' }); const light = [];
    for (const [r, sel] of [['sum-07', '.sum-pts li'], ['exam-07', '#main h1']]) {
      await p.emulateMedia({ media: 'screen' }); await p.goto(B + '#' + r); await p.waitForSelector(sel); await p.emulateMedia({ media: 'print' });
      const c = await p.evaluate(s => getComputedStyle(document.querySelector(s)).color, sel); if (c.match(/\d+/g).slice(0, 3).some(v => +v > 110)) light.push([r, c]);
    }
    check('dark mode: printed text is dark', light.length === 0, light); await ctx.close();
  }
  // 9. Back returns to the place in the chapter; a new address opens at the top
  {
    const [ctx, p] = await open(); await p.goto(B + '#ch-07'); await p.waitForTimeout(900);
    const at = () => p.evaluate(() => { const s = [...document.querySelectorAll('#main section[id]')].filter(x => x.getBoundingClientRect().top <= 1).pop(); return s ? [s.id, Math.round(s.getBoundingClientRect().top)] : ['top', Math.round(scrollY)]; });
    for (let i = 0; i < 14; i++) { await p.mouse.wheel(0, 300); await p.waitForTimeout(40); } await p.waitForTimeout(400);
    const a = await at(); await p.evaluate(() => { location.hash = '#ch-06'; }); await p.waitForTimeout(900); const top = await at();
    await p.goBack(); await p.waitForTimeout(1100); const b = await at();
    check('Back returns to the same place in the chapter', a[0] !== 'top' && a[0] === b[0] && Math.abs(a[1] - b[1]) < 60, [a, b]); check('a new chapter opens at the top', top[0] === 'top' && top[1] === 0, top); await ctx.close();
  }
  // 10. the tab title names the page, in the page's language
  {
    for (const lang of ['en', 'he']) {
      const [ctx, p] = await open(lang), seen = {}; for (const r of ['home', 'ch-07', 'sum-07', 'exam-07', 'quiz', 'map', 'account']) { await p.goto(B + '#' + r); await p.waitForTimeout(500); seen[r] = await p.title(); }
      const v = Object.values(seen); check(`${lang}: every page has its own tab title`, new Set(v).size === v.length && v.every(t => /[\u0590-\u05FF]/.test(t) === (lang === 'he')), seen); await ctx.close();
    }
  }
  // 11. search: other spellings of words that the pages do have
  {
    for (const [lang, list] of [['en', [['bcp38', /BCP 38/i], ['syn-ack', /SYN.ACK/i], ['tls1.3', /TLS 1\.3/i]]],
      ['he', [['אנומליה', /אנומלי/], ['דיוג', /phishing/i], ['יירוט', /interception/i], ['השהייה', /השהי/], ['אזעקת שווא', /התראות|שווא(?![א-ת])/], ['מסגרת', /frame/i], ['הרעלה', /poison/i], ['מתקפה', /תקיפ/], ['התקפת מניעת שירות', /DoS|Denial/i]]]]) {
      const [ctx, p] = await open(lang); await p.goto(B); await p.waitForTimeout(1500); const miss = [];
      for (const [q, re] of list) { await p.fill('#q', q); await p.waitForTimeout(80); const t = await p.$$eval('#results .res', r => r.slice(0, 2).map(x => x.querySelector('b').textContent + ' ' + [...x.querySelectorAll('mark')].map(m => m.textContent).join(' '))); if (t.length < 2 || !t.every(x => re.test(x))) miss.push([q, t]); }
      check(`${lang} search: other spellings find the right sections (${list.length} queries)`, miss.length === 0, miss); await ctx.close();
    }
  }
  // 12. a chapter marked as read in one tab shows on the home page open in another
  {
    const [ctx, a] = await open(); const b = await ctx.newPage(); await a.goto(B + '#home'); await a.waitForSelector('.prog'); await b.goto(B + '#ch-07'); await b.click('.done-btn'); await a.waitForTimeout(400);
    check('home page in another tab updates its progress bar', await a.locator('.prog[aria-valuenow="1"]').count() === 1); await ctx.close();
  }
  // 5. every page loads without errors or sideways scrolling on a phone, in both languages
  {
    const [ctx, p] = await open('en');
    await p.goto(B); const routes = await p.evaluate(() => ['home', 'videos', 'quiz', 'sum', 'exam-07', 'exam-final', ...[...document.querySelectorAll('#rail a[data-ch]')].map(a => a.getAttribute('href').slice(1))]);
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
