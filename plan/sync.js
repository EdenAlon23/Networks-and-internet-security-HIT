/* Sync between a student's devices, without an account.
   A random sync code is the only secret. From it the browser derives (HKDF-SHA256) two independent values:
   the document id and an AES-256-GCM key. The server sees a random-looking id and ciphertext: no name, no e-mail, no plan.
   Losing the code means losing the cloud copy, which is why the page tells the student to keep it. */
(function () {
  'use strict';
  const CKEY = 'netsec-sync', ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', LEN = 20; // Crockford base32: no I, L, O, U
  const cfg = window.PLAN_SYNC || {};
  const root = (cfg.host || 'https://firestore.googleapis.com') + '/v1/';
  const docs = 'projects/' + cfg.projectId + '/databases/(default)/documents';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  function newCode() { return pretty([...crypto.getRandomValues(new Uint8Array(LEN))].map(b => ABC[b & 31]).join('')); }
  function clean(s) { s = String(s).toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); return s.length === LEN && [...s].every(c => ABC.includes(c)) ? s : null; }
  function pretty(s) { return s.replace(/(.{4})(?=.)/g, '$1-'); }
  async function derive(code) {
    const base = await crypto.subtle.importKey('raw', enc.encode(clean(code)), 'HKDF', false, ['deriveBits', 'deriveKey']);
    const h = info => ({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('networks-security-hub/learning-map/v1'), info: enc.encode(info) });
    const id = new Uint8Array(await crypto.subtle.deriveBits(h('document id'), base, 256));
    return { id: [...id].map(b => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.deriveKey(h('encryption key'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
  }
  // the id is authenticated too, so a ciphertext can't be moved to another document
  async function seal(k, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(k.id) }, k.key, enc.encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64(out);
  }
  async function open(k, s) { const u = unb64(s); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: enc.encode(k.id) }, k.key, u.subarray(12)))); }

  const fail = (code) => Object.assign(new Error(code), { code });
  async function call(path, body, method) {
    let r; try { r = await fetch(root + path, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body && JSON.stringify(body), cache: 'no-store', referrerPolicy: 'no-referrer' }); } catch (e) { throw fail('offline'); }
    if (r.status === 404) return null;
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    const s = j.error && j.error.status;
    throw fail(s === 'FAILED_PRECONDITION' || s === 'ALREADY_EXISTS' || s === 'ABORTED' ? 'conflict' : r.status === 429 ? 'quota' : 'server');
  }
  async function pull(k) { const j = await call(docs + '/plans/' + k.id); return j && { rev: j.updateTime, data: await open(k, j.fields.d.stringValue).catch(() => { throw fail('server'); }) }; }
  // the precondition makes a write fail if another device wrote in between; the caller then merges and retries
  const push = async (k, obj, rev) => call(docs + ':commit', { writes: [{ update: { name: docs + '/plans/' + k.id, fields: { d: { stringValue: await seal(k, obj) } } }, updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }], currentDocument: rev ? { updateTime: rev } : { exists: false } }] });

  const get = () => { try { return JSON.parse(localStorage.getItem(CKEY) || 'null'); } catch (e) { return null; } };
  const put = v => { try { v ? localStorage.setItem(CKEY, JSON.stringify(v)) : localStorage.removeItem(CKEY); } catch (e) {} };

  /* read() → local state, write(state) → store it, merge(a, b), check(raw) → clean state or null, status(name) */
  function create({ read, write, merge, check, status }) {
    let link = get(), keys = null, timer = 0, running = null, again = false;
    if (!link || !clean(link.code || '')) link = null;
    const k = async () => keys || (keys = await derive(link.code));
    async function round() {
      const mine = link, key = await k();
      for (let i = 0; i < 4; i++) {
        const far = await pull(key); if (link !== mine) return;
        if (!far && link.seen) { stop(); status('gone'); return; } // deleted from another device: keep the local map, stop syncing
        const other = far && check(far.data), local = read(), both = merge(local, other);
        if (!both) return;
        if (JSON.stringify(both) !== JSON.stringify(local)) write(both);
        if (!other || JSON.stringify(both) !== JSON.stringify(other)) { try { await push(key, both, far && far.rev); } catch (e) { if (e.code === 'conflict' && i < 3) continue; throw e; } }
        if (link === mine && !link.seen) { link.seen = true; put(link); }
        return status('ok');
      }
    }
    // one round at a time; a change made during a round starts one more after it
    function sync() {
      clearTimeout(timer); if (!link) return Promise.resolve();
      if (running) { again = true; return running; }
      status('busy');
      running = round().catch(e => { if (link) status(e.code || 'server'); }).finally(() => { running = null; if (again) { again = false; sync(); } });
      return running;
    }
    function stop() { clearTimeout(timer); link = null; keys = null; again = false; put(null); }
    return {
      enabled: !!cfg.projectId && !!(window.crypto && crypto.subtle), code: () => link && pretty(clean(link.code)), sync, stop,
      later() { if (!link) return; clearTimeout(timer); timer = setTimeout(sync, 3000); },
      start() { stop(); link = { code: newCode() }; put(link); return sync(); },
      // returns the map behind a code, or null when there is none; join() links only after that
      async peek(code) { const c = clean(code); if (!c) return null; const f = await pull(await derive(c)); return f && check(f.data); },
      join(code) { stop(); link = { code: pretty(clean(code)), seen: true }; put(link); return sync(); },
      valid: c => !!clean(c),
      async remove() { if (!link) return; const key = await k(); if (running) await running; await call(docs + '/plans/' + key.id, null, 'DELETE'); stop(); }
    };
  }
  window.PlanSync = { create };
})();
