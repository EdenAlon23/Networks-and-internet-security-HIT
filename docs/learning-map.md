# Learning map

One map of the security course (`#map`), the same for everyone, with each student's own layer on top: ticked topics, quiz scores and, for those who want one, a personal plan (`#plan`). Nothing needs an account, and it works fully without a database.

The course map covers the security course. The plan covers both courses, because security topics build on networks chapters.

## Files

| File | Job |
|---|---|
| `plan/core.js` | The planning rules. Pure functions, no page and no storage, tested in Node. |
| `plan/course-he.js`, `plan/course-en.js` | The content of the course map. Same ids in the same order in both; a test checks this. Loaded only when needed, in one language. |
| `plan/course.js`, `plan/course.css` | Drawing the course map and the station panel. |
| `plan/map.js`, `plan/map.css` | The student's state, the plan form and page, and the links to the progress ticks and quizzes. |
| `plan/cloud.js` | Accounts and saving to the cloud: who is signed in, what happens to existing progress, merging devices. |
| `plan/account.js` | The account page (`#account`) and the button in the top bar. |
| `plan/vendor/firebase-auth.js` | The parts of the Firebase Auth SDK the site uses, bundled from `entry.mjs`. |
| `plan/config.js` | The Firebase values. Empty means accounts are hidden. |
| `plan/firestore.rules` | Who may read and write in the database. |

## Why it works this way

- **The schedule is not stored.** It is computed from the student's choices, what they ticked, and today's date. A missed day or a changed exam date needs no repair code.
- **Chapters are read, not listed.** The topics come from `COURSES` in `index.html`. The time estimate comes from each chapter's length, animations and quiz. Links from security to networks come from each chapter's "Before you start" box. A new chapter joins by itself. The order inside each course is `BASE_PRE` in `core.js`.
- **One progress, not three.** Ticking the last topic of a station marks its chapter done on the site, and marking a chapter done fills its station. Topic time also counts toward the plan. Tracking works without a plan: it is the same state with no chosen topics.
- **Topic ids are permanent.** Ticks are saved as `T:station:topic`, where the station is the chapter number and the topic is the section id in the chapter. Renaming an id loses students' ticks.
- **A station can come before its chapter.** Station 12 shows slide numbers until chapter 12 is on the site, then links to it by itself.
- **An account is optional.** Everything works without one, in the browser. The SDK loads only on the account page or in a browser that is already signed in, so other visitors never contact Firebase.
- **Existing progress joins the account.** On the first sign-in it moves in by itself. If the account already has progress too, or the progress here belongs to another account, the student is asked first.
- **Signing out clears the browser.** Students use shared computers. Unsaved changes are saved first; if that fails, the student has to confirm. Deleting the account keeps the progress in the browser.
- **The e-mail must be confirmed before anything is saved.** Otherwise someone could open an account on another person's address. A password for a Google account is set through an e-mailed link for the same reason.
- **Data is readable by the project owner.** The rules keep students apart, but whoever owns the Firebase project can open it in the console. The account page says so.
- **Two devices offline.** Each entry carries its time and the latest one wins, so ticks from both devices are kept. Writes carry a precondition, so one device can't overwrite another's change unseen.

## Turn on accounts (free, about 10 minutes)

The Firebase Spark plan needs no payment details. It includes 50,000 reads and 20,000 writes a day, 1,000 confirmation e-mails and 150 password e-mails a day. Past that, saving stops until the quota resets and nothing is charged. Progress keeps working in the browser.

1. Open [console.firebase.google.com](https://console.firebase.google.com) and create a project. Students see its name when they sign in. Turn Google Analytics off and stay on the Spark plan.
2. Firestore Database → Create database. Keep the `(default)` name, pick a European location, and choose production mode.
3. In its Rules tab, replace everything with the contents of `plan/firestore.rules` and publish.
4. Authentication → Get started → Sign-in method. Enable **Google** (choose a support e-mail) and **Email/Password** (leave "Email link" off).
5. Authentication → Settings → Authorized domains. Add `edenalon23.github.io`.
6. Project settings → Your apps → Web (`</>`). Register an app, and copy `projectId`, `apiKey` and `authDomain` into `plan/config.js`.

These values are public by design. The rules are the access control.

**Apple.** Sign in with Apple needs a paid Apple Developer Program membership. With one, set it up in Authentication → Sign-in method → Apple and set `apple: true` in `plan/config.js`. The button is then shown. This path has not been tested.

**Known limit:** anyone can open accounts and use up the daily quota. That would pause saving, not expose or change anyone's progress. If it happens, add Firebase App Check.

## Rebuild the SDK bundle

In an empty folder, with `plan/vendor/entry.mjs` copied into it:

```bash
npm install firebase@12.19.0 esbuild
npx esbuild entry.mjs --bundle --minify --format=esm --legal-comments=inline --outfile=firebase-auth.js
```

Keep the license comment at the top of the file.

## Tests

```bash
node --test tests/plan-core.test.js          # planning rules
node tests/plan-e2e.js                       # browser, without accounts
npx firebase-tools emulators:exec --project demo-plan --only firestore,auth "node tests/plan-e2e.js"   # with accounts and database rules (Java 25)
```

Google's sign-in window can't run in a test, so the tests use the emulator's fake Google credential instead of the popup.
