/* Accounts and cloud save (optional). The three values come from the Firebase console; empty values turn accounts off. See docs/learning-map.md.
   They are public by design: they only say which project to talk to. What a visitor may read or write is decided by plan/firestore.rules.
   apple: true shows "Continue with Apple". It works only after Sign in with Apple is set up, which needs a paid Apple membership. */
window.PLAN_CLOUD = { projectId: 'networks-security-hub', apiKey: 'AIzaSyCnz_-m3K9QgCp1BvXt4jS5GKRmKcuLc-Q', authDomain: 'networks-security-hub.firebaseapp.com', apple: false };
