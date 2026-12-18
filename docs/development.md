# Development and debugging log

## 2026-12-18 · D01 to D02

- Initial ping refused. Downloaded MongoDB Community 8.0.40 Windows x64 ZIP from fastdl.mongodb.org. Matched official SHA256 and extracted mongod.exe locally. No service. Both devtrack and devtrack_test answered ping with ok 1.
- Implemented create and update with Mongoose revision checks and history. Adapted Code0 risks as documented in D01-review.md. Frontend race handling remains planned.
- Direct startup without configuration produced a sanitized failure and exit 1.
- First integration run failed during teardown. Node ran disconnect before fixture deletion. Combined cleanup and disconnect in order, removed only the two known fixture IDs and verified zero records. Two subsequent npm test runs passed all three tests.
- Verified bounded literal search helper, process health, real HTTP writes, protected fields, malformed JSON and IDs, conversion cleanup, incomplete conversion rejection, stale edits and concurrent writes (one 200 and one 409), stored timestamps and history. Repeated both database pings successfully.
- Pending D02 review, runtime outage testing, restart persistence, remaining endpoints and UI.

## D02 verification and D03 foundation

- Preserved the candidate transcript and seven screenshots. Code0 reported mocked probes. Our first getter-mock harness stalled and was replaced with a scoped property override in an isolated test process.
- Before production changes, controlled error mapping returned 500/500/503 instead of 503/503/500. Valid primitive requests returned 400. Switched to typed connectivity errors and non-strict JSON parsing with object allowlisting. All four regression tests passed afterward.
- Live no-op document comparisons passed before changes. Kept save logic. Switched PATCH and DELETE to canonical X-Issue-Revision and added atomic deletion, list, detail and global stats.
- Seven tests passed including competing writes, conversion, literal search, filters, pagination, stale deletion and reading an identical document after restarting Express. No database process was stopped.
- Added the React dashboard foundation and Vite proxy. Production build passed. Added live API-client test using Node fetch with an absolute loopback origin. Final suite 8/8 passed. devtrack_test ping ok 1, zero issues after fixture cleanup. Browser interactions and an actual database outage were not exercised.


## D03 · Chrome reproduction and implementation

- Preserved transcript and five captures. Code0 analysis was static. Independent pre-fix Chrome probes produced two inserts after one lost response, zero invalid-field indicators and a blank diagnostic after toggling type. A delayed search retained the latest matches.
- Added idempotency, field feedback, controlled drafts, complete detail, edit, delete, filtering and conflict review. The initial Issue.init approach failed on repeated connections with MongoNotConnectedError. Explicit createIndex on the active database before requests fixed the reconnect tests.
- npm.cmd test passed 9/9 including concurrent same-key writes (201 and 200), normalized replay, changed payload rejection, deletion lifetime, revision checks and Express restart. npm.cmd run build passed.
- Playwright Core drove installed Chrome against Vite and real Express on loopback, using devtrack_test. Injected one 422 field response and one 503 stats response, delayed requests and dropped one confirmed 201. Retry created no duplicate. Confirmed focus, retained input, status timeline, actual concurrent revision conflict, diagnostic removal and delete. Initial pagination probe retained Bug filters while seeding Tasks and timed out. Corrected test setup to clear filters. All browser groups passed on rerun including 11 records across two pages and delayed counts. Checked horizontal overflow at 360 and 1280 CSS pixels. Final test database ping ok 1 and zero remaining issues.

## D04 · Lost responses and concurrent edits

Code0 supplied static findings only. Independent pre-fix Chrome probes used devtrack_test and Playwright route.fetch followed by abort. Reproduced all three cases. A retry overwrote In Progress with Resolved, Task conversion hid the diagnostic and a committed deletion left both an action and stale success visible. See evidence/code0/D04-review.md.

Added three-way field comparison, explicit conversion choices and read-only delete reconciliation. No server contract change. The first regression harness run stopped on a leftover else branch from the reproduction script. Removed that branch and checked syntax, then reran the complete browser workflow successfully.

npm.cmd test passed 9/9. npm.cmd run build passed with 21 modules. Chrome passed all 8 D04 scenarios plus 5 existing workflow groups. Observed DELETE → GET → GET for a lost deletion followed by failed verification and a safe retry. The remaining-record case required a new confirmation. Final devtrack_test ping returned ok 1 with zero issues. No live database outage was induced.

## D05 · Submission preparation

Code0 identified the untracked repository and two navigation defects. Before changes, Git showed no tracked paths and 39 untracked candidates. Chrome displayed no detail article after either creation type, retained the old description after an external update and exposed Edit after external deletion.

Changed the dashboard to open the returned saved issue and fetch fresh details on selection. Added cancellation, retry and missing-record handling. The initial script for relocating a browser test interception failed on a PowerShell string conversion. Corrected the test edit before the final run. No application regression failed in the final verification.

npm.cmd run screenshots captured three synthetic examples and completed all 6 navigation checks, 8 reliability scenarios and 5 other workflow groups. npm.cmd test passed 9/9. npm.cmd run build passed with 21 modules. devtrack_test returned ping ok 1 and zero issues after cleanup. Screenshots were visually inspected. Staging, committing, publishing and submitting remain deferred.
