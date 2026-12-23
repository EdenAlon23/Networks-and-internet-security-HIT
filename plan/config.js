/* Accounts and cloud save (optional). Fill in the three values from the Firebase console to turn them on: see docs/learning-map.md.
   They are public by design: they only say which project to talk to. What a visitor may read or write is decided by plan/firestore.rules.
   apple: true shows "Continue with Apple". It works only after Sign in with Apple is set up, which needs a paid Apple membership. */
window.PLAN_CLOUD = { projectId: '', apiKey: '', authDomain: '', apple: false };
