/* Hebrew pages: a formula, a value with a unit or a command option is written left to right inside a right-to-left sentence.
   Without a mark the browser orders its pieces from the right: "7·L/R" shows as "L/R·7", and "0.9 × 100 = 90 ms" shows backwards.
   ltr(html) wraps each such run in <bdi dir="ltr">. Text in pre, svg and existing bdi elements is left alone; inline code without Hebrew gets dir="ltr" ("-sS" showed as "sS-"). Plain function, no DOM, so Node can test it. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.ltr = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const UNIT = '(?:[kKMGT]?bps|[kKMGT]i?B|[KMGT]?bits?|ms|µs|μs|ns|s|km|m|[kKMG]?Hz|RTTs?|MSS)(?![A-Za-z])';
  const OP = /[=×≈≤≥⊕∈⌊^]|\S·\S|\s&[lg]t;\s|\s[+−\/]\s|[\d)][−+]\s?[\d(]|\d\s-\s\d/;
  const START = new RegExp('^[(\\[]?(?:[+−~±-]?\\d[\\d.,]*(?:[-–]\\d[\\d.]*)?\\s?' + UNIT + '|--?[A-Za-z]|\\d+-[A-Za-z]|\\/\\d)');
  // runs without Hebrew letters, direction marks, arrows or quotes. A colon belongs to a run only inside it (10.0.0.1:80)
  const RUN = /(?:&(?:[a-z]+|#\d+);|<\/?su[bp]>|:(?=[^\s<])|[^\u0590-\u05FF\u200e\u200f<&"“”„←→↔⇒;:])+/gi;
  const PAIR = { ')': '(', ']': '[', '}': '{' };

  // a comma, a full stop, a dash, a list dot ("SMTP 25 · DNS 53", but not "R · d") or a bracket without its partner ends a formula,
  // unless it is inside a pair of brackets. A series of numbers ("TTL = 1, 2, 3 …") stays in one piece
  function pieces(s) {
    const open = [], inside = [], cut = new Set();
    for (let i = 0; i < s.length; i++) {
      if ('([{'.includes(s[i])) open.push(i);
      else if (PAIR[s[i]]) { if (open.length && s[open[open.length - 1]] === PAIR[s[i]]) inside.push([open.pop(), i]); else cut.add(i); }
    }
    open.forEach(i => cut.add(i));
    for (const m of s.matchAll(/(?<!\d(?=,\s\d[\d.]*(?:,|\s?…|$))),(?=\s|$)|[.?!](?=\s|$)|\s[–—](?=\s)|(?<=[^\s(=][^\s])\s·(?=\s)/g)) if (!inside.some(([a, b]) => a < m.index && m.index < b)) for (let k = 0; k < m[0].length; k++) cut.add(m.index + k);
    const out = []; let cur = '';
    for (let i = 0; i < s.length; i++) { if (cut.has(i)) { out.push(cur, s[i]); cur = ''; } else cur += s[i]; }
    out.push(cur); return out;
  }
  function wrap(p, afterHebrew) {
    const lead = p.match(afterHebrew ? /^-?\s*(?:[=+×·\/≈−-]\s+)*/ : /^\s*(?:[=+×·\/≈−-]\s+)*/)[0], rest = p.slice(lead.length), tail = rest.match(/(?:\s+[=+×·\/≈−-])*\s*$/)[0];
    const core = rest.slice(0, rest.length - tail.length);
    if (!/[A-Za-z0-9]/.test(core.replace(/&[a-z]+;/g, '')) || !(OP.test(core) || START.test(core))) return p;
    if ((core.match(/<su[bp]>/g) || []).length !== (core.match(/<\/su[bp]>/g) || []).length) return p;
    return lead + '<bdi dir="ltr">' + core + '</bdi>' + tail;
  }
  const text = t => t.replace(RUN, (run, at) => { let first = /[\u0590-\u05FF]/.test(t[at - 1] || ''); return pieces(run).map(p => { const r = wrap(p, first); first = false; return r; }).join(''); });
  return html => String(html).replace(/<code>(?=[^\u0590-\u05FF<]*<\/code>)/g, '<code dir="ltr">').replace(/<!--[\s\S]*?-->|<(pre|code|script|style|svg|bdi|textarea)\b[\s\S]*?<\/\1>|<(?!\/?su[bp]>)[^>]*>|((?:[^<]|<\/?su[bp]>)+)/gi, (m, tag, t) => (t ? text(t) : m));
});
