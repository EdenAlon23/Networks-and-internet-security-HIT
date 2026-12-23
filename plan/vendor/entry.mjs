// The parts of the Firebase Auth SDK the site uses, bundled into firebase-auth.js. How to rebuild it: docs/learning-map.md
export { initializeApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, onAuthStateChanged, signOut,
  signInWithPopup, linkWithPopup, reauthenticateWithPopup, signInWithCredential, linkWithCredential, reauthenticateWithCredential, unlink, reload,
  GoogleAuthProvider, OAuthProvider, EmailAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, deleteUser } from 'firebase/auth';
