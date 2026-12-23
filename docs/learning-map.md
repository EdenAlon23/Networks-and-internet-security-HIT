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
| `plan/sync.js` | Encryption and sync between devices. |
| `plan/config.js` | The Firebase project id. Empty means sync is hidden. |
| `plan/firestore.rules` | Who may read and write in the database. |

## Why it works this way

- **The schedule is not stored.** It is computed from the student's choices, what they ticked, and today's date. A missed day or a changed exam date needs no repair code.
- **Chapters are read, not listed.** The topics come from `COURSES` in `index.html`. The time estimate comes from each chapter's length, animations and quiz. Links from security to networks come from each chapter's "Before you start" box. A new chapter joins by itself. The order inside each course is `BASE_PRE` in `core.js`.
- **One progress, not three.** Ticking the last topic of a station marks its chapter done on the site, and marking a chapter done fills its station. Topic time also counts toward the plan. Tracking works without a plan: it is the same state with no chosen topics.
- **Topic ids are permanent.** Ticks are saved as `T:station:topic`, where the station is the chapter number and the topic is the section id in the chapter. Renaming an id loses students' ticks.
- **A station can come before its chapter.** Station 12 shows slide numbers until chapter 12 is on the site, then links to it by itself.
- **No accounts.** The feature needs a way to find one map again, not to know who owns it. A random 100-bit code does that. The browser derives the document id and an AES-256-GCM key from it (HKDF-SHA256), so the database holds only an id and ciphertext.
- **Two devices offline.** Each entry carries its time and the latest one wins, so ticks from both devices are kept. Writes carry a precondition, so one device can't overwrite another's change unseen.

## Turn on sync (free, about 5 minutes)

Firestore on the Firebase Spark plan includes 50,000 reads and 20,000 writes a day without payment details. Past that, sync stops until the quota resets and nothing is charged. Maps keep working in the browser.

1. Open [console.firebase.google.com](https://console.firebase.google.com), create a project, and turn Google Analytics off. Stay on the Spark plan.
2. Build → Firestore Database → Create database. Keep the `(default)` name, pick a European location, and choose production mode.
3. In the Rules tab, replace everything with the contents of `plan/firestore.rules` and publish.
4. In Project settings, copy the **Project ID** into `plan/config.js`.

The project id is public by design. The rules are the access control.

**Known limit:** anyone can write junk under random ids and use up the daily quota. That would pause sync, not expose or change a map. If it happens, add Firebase App Check.

## Tests

```bash
node --test tests/plan-core.test.js          # planning rules
node tests/plan-e2e.js                       # browser, without sync
npx firebase-tools emulators:exec --project demo-plan --only firestore "node tests/plan-e2e.js"   # with sync and database rules (Java 25)
```
