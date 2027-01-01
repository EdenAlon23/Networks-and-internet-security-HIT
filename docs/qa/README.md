# QA audit reports

A QA and edge-case audit of the site runs every week. Each run adds a report here, named `YYYY-MM-DD-edge-case-audit.md`. When the run finds problems, it opens a pull request with the fixes and the report.

Each report lists what was tested, with counts, the findings by severity, and what was not tested. Every fixed finding also gets a check in `tests/`, so CI catches it if it comes back.

| Date | Findings | Fixed in |
|---|---|---|
| 2026-12-19 | 3 main, 4 minor | [PR 1](https://github.com/EdenAlon23/Networks-and-internet-security-HIT/pull/1) |
| 2026-12-25 | 1 high, 3 medium, 4 lower | [PR 8](https://github.com/EdenAlon23/Networks-and-internet-security-HIT/pull/8) |
| 2027-01-01 | 1 high, 3 medium, 4 lower | [PR 10](https://github.com/EdenAlon23/Networks-and-internet-security-HIT/pull/10) |
