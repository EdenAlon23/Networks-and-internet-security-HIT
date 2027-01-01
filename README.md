# Networks & Security Hub · HIT

A study companion for two HIT courses, created by **Eden Alon**:

1. **רשתות תקשורת** (Computer Networks), the prerequisite course
2. **אבטחת רשתות ומרשתת** (Network and Internet Security)

It explains each topic down to the packet level: where each packet goes, which headers it carries and why, the exact steps of every protocol, attack and defense, and every calculation the networks exam asks for. The whole site is available in English and in Hebrew.

**Live site:** https://edenalon23.github.io/Networks-and-internet-security-HIT/

## What's inside

### Course 1 · Computer Networks (prerequisite)

| Subject | Chapters |
|---|---|
| Foundations | N01 The Internet and its layers · N02 Delay, loss and throughput |
| Application layer | N03 HTTP and the web · N04 Email and DNS · N05 P2P, video streaming and sockets |
| Transport layer | N06 Transport and reliable data transfer · N07 TCP |
| Network layer | N08 Data plane (IPv4, subnetting, DHCP, NAT, IPv6, SDN) · N09 Control plane (Dijkstra, distance vector, OSPF, BGP, ICMP) |
| Link layer and exam | N10 Link layer and LANs · N11 Exam toolkit (formula sheet, solved patterns) |
| Hands-on | N12 Network tools lab (Wireshark, tcpdump, ping, traceroute, dig, curl, netcat, ss, iperf3) |

### Course 2 · Network and Internet Security

| Subject | Chapters |
|---|---|
| Foundations | 00 Packet foundations · 01 Intro to cyber security |
| Reconnaissance | 02 OSINT and reconnaissance · 03 Scanning |
| Attacks on the network | 04 Sniffing and poisoning · 05 DoS and DDoS |
| Cryptography | 06 Symmetric cryptography · 07 Public-key cryptography · 08 Email security |
| Defense and practice | 09 Firewalls and access control · 12 Intrusion detection and honeypots · 10 Tools lab · 11 Command reference |

Every security chapter opens with a "Before you start" box linking to the networks sections it builds on.

### Course aids

- **T01 Teaching and exam guide:** how the two courses connect, what to show in each lesson, the misconception to address in each chapter, and a two-week exam plan.
- **T02 Exam tips, Network and Internet Security:** hints from the lectures, how to answer, and points to stress from the slides, each marked by source.

### Features

- **54 step-by-step packet animations.** Play or step through each one; every step shows the actual header fields.
- **Diagrams and header bit-layouts** throughout the topic chapters (SVG, light and dark themes).
- **Worked examples** in exam format for every calculation topic.
- **173 practice questions** with explanations: a quiz at the end of every topic chapter, and a practice page that builds mixed sets per chapter or per course.
- **A summary for every chapter** (English and Hebrew): the big idea, the key points with links to each section, and what to remember for the exam. A "Chapter summary" button opens it from each chapter, and the summaries page shows a whole course at once, ready to print as a revision booklet.
- **Practice exams** (`#exam`). One exam for each of the 13 security chapters and a final exam on the whole course: multiple choice, completion and open questions. The first two are graded automatically; open questions show a model answer and a checklist. All questions are original.
- **Exam tips** (`#ch-t02`). Hints about the exam from the lectures, in our own wording, the question types, and points to stress from the slides. Every item is marked by its source.
- **Course map with personal tracking** (`#map`). The whole security course on one map: 12 stations and 123 topics in order, with prerequisites, common mistakes and self-check questions. Every student ticks topics on their own copy, and chapter ticks and quiz scores show up on it.
- **Personal plan** (`#plan`). Pick topics on the map or in a form, add an exam date and study days, and get a daily schedule. It adds the groundwork each topic builds on, moves missed days, plans spaced reviews, reacts to quiz scores, and exports to a calendar. Saved in the browser. Details and setup: [docs/learning-map.md](docs/learning-map.md).
- **Optional accounts** (`#account`). Students can sign in with Google or e-mail to keep their progress on every device, connect both to one account, and delete it at any time.
- **Study progress tracker.** Mark any chapter as done (button under the title and at the end). Finished chapters get a check in the side menu, and the home page shows a progress bar per course. Progress is stored in your browser's `localStorage`, and in your account if you sign in. It syncs between open tabs, and can be reset from the home page.
- **Instant search** across both courses and all animations (press `/`).
- **English / עברית switch** in the top bar. Technical terms, protocol names and header field names stay in English.
- Responsive layout with light and dark themes.

## Run locally

It's a static site with no build step. Serve the folder with any static server, because chapters are loaded with `fetch` and won't load from `file://`:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Structure

```
index.html     shell: navigation, home page, search, quiz page, chapter router
anim.js        animation player and the security-course scenarios
anim-net.js    networks-course scenarios (English + Hebrew narration)
bidi.js        keeps formulas and units left to right on the Hebrew pages
anim-he.js     Hebrew titles and narration for the security animations
quiz.js        question bank (English + Hebrew) and quiz engine
exam/          practice exams: exam.js (pages, grading, diagrams), data-*.js (questions, loaded on demand)
summaries.js   chapter summaries (English + Hebrew)
plan/          learning map: course map, personal plan, accounts, database rules
ch/*.html      one HTML fragment per chapter (English)
ch/he/*.html   the same chapters in Hebrew
```

## Checks

Every push and pull request runs two checks (`.github/workflows/checks.yml`):

- `node tests/check-content.js` needs no install. It checks every internal link and section id in both languages, that EN and HE chapters have the same sections, the quiz bank (answer index, duplicate options, translations, and that the right answer is never more than 2× longer than the wrong ones), and the summaries.
- `node tests/e2e.js` runs in a headless browser (`npm install --no-save playwright && npx playwright install chromium`). It covers fast chapter switching, search highlighting and Hebrew search, the not-found page, the quiz (shuffled answers, double clicks, reset), and that every page fits a 360px phone screen in both languages.

## Disclaimer

This is an independent study aid written by a student. It is not official course material, and it is not affiliated with or endorsed by HIT or the course staff. The explanations are original summaries of the course topics, and notes marked as additions go beyond the slides. Tools are described for learning and for authorized lab use only.
