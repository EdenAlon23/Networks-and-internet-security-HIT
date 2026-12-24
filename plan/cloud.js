/* Accounts and cloud save. An account is optional: without one, nothing here loads and nothing leaves the browser.
   Firebase Auth says who the student is (its SDK is loaded only when needed). Their state is one Firestore document,
   accounts/{uid}, written over REST with a precondition, so two devices can't overwrite each other unseen.
   phase: out → signed out · verify → waiting for the e-mail link · choose → this browser and the account both have progress · retry → no answer yet · in → saving */
(function () {
  'use strict';
  const cfg = window.PLAN_CLOUD || {}, MARK = 'netsec-account', SDK = new URL('vendor/firebase-auth.js', document.currentScript.src).href;
  const root = (cfg.host || 'https://firestore.googleapis.com') + '/v1/', docs = 'projects/' + cfg.projectId + '/databases/(default)/documents';
  const get = () => { try { const x = JSON.parse(localStorage.getItem(MARK) || 'null'); return x && typeof x.uid === 'string' ? x : null; } catch (e) { return null; } };
  const put = v => { try { v ? localStorage.setItem(MARK, JSON.stringify(v)) : localStorage.removeItem(MARK); } catch (e) {} };
  const fail = code => Object.assign(new Error(code), { code });

  /* x: { local() → prepared local state (async), read(), write(state), clear(), merge(a, b), check(raw) → clean state or null, on() → something changed, lang } */
  function create(x) {
    let A = null, auth = null, loading = null, user = null, link = get(), phase = 'out', status = '', timer = 0, running = null, again = false;
    const set = (p, s) => { phase = p; if (s !== undefined) status = s; x.on(); };
    const say = s => { status = s; x.on(); };

    function sdk() {
      return loading || (loading = import(SDK).then(async m => {
        A = m; const app = A.initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId });
        auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence], popupRedirectResolver: A.browserPopupRedirectResolver });
        if (cfg.authHost) A.connectAuthEmulator(auth, cfg.authHost, { disableWarnings: true });
        auth.languageCode = x.lang;
        await new Promise(first => A.onAuthStateChanged(auth, u => { user = u; (u ? enter() : left()).catch(() => {}).then(first); }));
      }).catch(e => { loading = null; throw e; }));
    }
    async function left() { clearTimeout(timer); link = get(); set('out', link ? 'expired' : status === 'gone' ? 'gone' : ''); }

    // ---------- signing in: what happens to the progress already in this browser ----------
    async function enter() {
      const u = user; link = get();
      if (link && link.uid === u.uid) { set('in'); return sync(); }
      if (!u.emailVerified) return set('verify', '');
      say('busy');
      try {
        const [far, local] = await Promise.all([pull(u), x.local()]); if (user !== u) return;
        // progress that came from another account, or that would mix with what the account already has, is joined only if the student says so
        if (x.check(local) && ((far && x.check(far.data)) || link)) return set('choose', '');
        return adopt(true);
      } catch (e) { if (user === u) set('retry', e.code || 'server'); }
    }
    function adopt(keep) { if (!keep) x.clear(); link = { uid: user.uid }; put(link); set('in'); return sync(); }

    // ---------- the document ----------
    async function call(u, path, body, method) {
      let r; const h = {};
      try { h.Authorization = 'Bearer ' + await u.getIdToken(); } catch (e) { throw fail(e.code === 'auth/network-request-failed' ? 'offline' : 'server'); }
      if (body) h['Content-Type'] = 'application/json';
      try { r = await fetch(root + path, { method: method || (body ? 'POST' : 'GET'), headers: h, body: body && JSON.stringify(body), cache: 'no-store', referrerPolicy: 'no-referrer' }); } catch (e) { throw fail('offline'); }
      if (r.status === 404) return null;
      const j = await r.json().catch(() => ({})); if (r.ok) return j;
      const s = j.error && j.error.status;
      throw fail(s === 'FAILED_PRECONDITION' || s === 'ALREADY_EXISTS' || s === 'ABORTED' ? 'conflict' : r.status === 429 ? 'quota' : 'server');
    }
    async function pull(u) { const j = await call(u, docs + '/accounts/' + u.uid); if (!j) return null; let data = null; try { data = JSON.parse(j.fields.d.stringValue); } catch (e) { /* unreadable: replaced by the next write */ } return { rev: j.updateTime, data }; }
    // the precondition makes a write fail if another device wrote in between; the caller then merges and retries
    const push = (u, obj, rev) => call(u, docs + ':commit', { writes: [{ update: { name: docs + '/accounts/' + u.uid, fields: { d: { stringValue: JSON.stringify(obj) } } }, updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }], currentDocument: rev ? { updateTime: rev } : { exists: false } }] });

    async function round() {
      const u = user, mine = link, live = () => phase === 'in' && link === mine && user === u;
      await x.local();
      for (let i = 0; i < 4; i++) {
        const far = await pull(u); if (!live()) return;
        if (!far && link.seen) { put(null); link = null; status = 'gone'; await A.signOut(auth); return; } // the account was deleted on another device: don't bring its data back
        const other = far && x.check(far.data), local = x.check(x.read()), both = x.merge(local, other);
        if (both && JSON.stringify(both) !== JSON.stringify(local)) x.write(both);
        if (both && (!other || JSON.stringify(both) !== JSON.stringify(other))) { try { await push(u, both, far && far.rev); } catch (e) { if (e.code === 'conflict' && i < 3) continue; throw e; } }
        if (!live()) return;
        if ((far || both) && !link.seen) { link.seen = true; put(link); }
        return say('ok');
      }
    }
    // one round at a time; a change made during a round starts one more after it
    function sync() {
      clearTimeout(timer); if (phase !== 'in') return Promise.resolve();
      if (running) { again = true; return running; }
      say('busy');
      running = round().catch(e => { if (phase === 'in') say(e.code || 'server'); }).finally(() => { running = null; if (again) { again = false; sync(); } });
      return running;
    }
    const idle = async () => { while (running) await running; };

    const provider = id => { if (id === 'google.com') { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; } const p = new A.OAuthProvider(id); p.addScope('email'); return p; };
    const methods = () => user ? user.providerData.map(p => p.providerId) : [];

    if (cfg.projectId) {
      window.addEventListener('online', () => { if (phase === 'retry') enter(); else sync(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
      window.addEventListener('storage', e => { if (e.key === MARK && user && phase !== 'in') { link = get(); if (link && link.uid === user.uid) { set('in'); sync(); } } }); // answered in another tab
    }
    return {
      enabled: !!(cfg.projectId && cfg.apiKey && cfg.authDomain), apple: !!cfg.apple,
      phase: () => phase, status: () => status, email: () => user && user.email, methods, load: sdk,
      active: () => phase === 'in',
      resume() { if (link) sdk().catch(() => say('offline')); }, // only a browser that was signed in loads the SDK by itself
      retry: () => phase === 'retry' ? enter() : sync(),
      later() { if (phase !== 'in') return; clearTimeout(timer); timer = setTimeout(sync, 3000); },
      popup: id => A.signInWithPopup(auth, provider(id)),
      login: (email, pass) => A.signInWithEmailAndPassword(auth, email, pass),
      register: async (email, pass) => { const c = await A.createUserWithEmailAndPassword(auth, email, pass); await A.sendEmailVerification(c.user, { url: location.href.split('#')[0] }); },
      forgot: email => A.sendPasswordResetEmail(auth, email),
      resend: () => A.sendEmailVerification(user, { url: location.href.split('#')[0] }),
      async verified() { await A.reload(user); if (!user.emailVerified) return false; await user.getIdToken(true); await enter(); return true; },
      adopt,
      // a password is added through forgot(): the link in the e-mail proves the address, and linking a password directly can turn a verified address back to unverified
      async connect(id) { await A.linkWithPopup(user, provider(id)); x.on(); },
      async disconnect(id) { if (methods().length > 1 && id !== 'password') { // removing the password makes Firebase forget that the address is verified
        await A.unlink(user, id); x.on(); } },
      // leaving clears this browser, so the next person on a shared computer doesn't get this student's progress. false = not saved yet
      async leave(anyway) {
        if (phase === 'in') { await idle(); await sync(); await idle(); if (status !== 'ok' && !anyway) return false; phase = 'out'; put(null); link = null; x.clear(); }
        status = ''; await A.signOut(auth); return true;
      },
      // the document goes first: if the second step fails, the student can still sign in and finish
      async remove(pass) {
        const u = user, other = methods().find(m => m !== 'password');
        other ? await A.reauthenticateWithPopup(u, provider(other)) : await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, pass));
        const was = phase, mine = link; phase = 'closing'; clearTimeout(timer); await idle();
        try { if (u.emailVerified) await call(u, docs + '/accounts/' + u.uid, null, 'DELETE'); put(null); link = null; await A.deleteUser(u); } catch (e) { if (mine) { link = { uid: u.uid }; put(link); } set(was); throw e; }
      }
    };
  }
  window.PlanCloud = { create };
})();
