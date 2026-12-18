# Verification and employer traceability

See development.md for executed checks. The table tracks full acceptance coverage, including remaining cases.

Use Node test runner and HTTP requests against an isolated server. Require NODE_ENV=test and explicit TEST_MONGODB_URI pointing to loopback database devtrack_test. Refuse missing, remote, production or differently named databases before writes. Verify connected database name. Use unique fixtures, track inserted IDs and remove only those records. Never drop databases or clear collections. Record versions, commands, expected and actual results, failures and retests with sanitized evidence.

| Requirement | Acceptance checks | State |
|---|---|---|
| Practical problem, scope, maintainability | Review README and design against R1–R7 and D01 | Specified |
| MERN frontend and REST backend | npm ci, build, start Express and verify health JSON. Verify Chrome rendering and real API integration | Build and HTTP client passed |
| R1 dashboard | Compare zero and populated totals to MongoDB before and after create, transition, filter and delete | Covered in part, see D03–D05 below |
| R2 creation and validation | POST both types, assert 201, ID, defaults, timestamps and initial history directly in MongoDB. Reject whitespace, null, arrays, invalid enums, missing diagnostics, task diagnostics, length limit +1 and protected fields with 422. Accept boundary lengths | Covered in part, see D03–D05 below |
| R3 search | GET mixed case, description only, literal .* and combined filters. Check order, empty results and clear. Reject repeated, nested and invalid filters | Covered in part, see D03–D05 below |
| R4 detail and edits | GET by ID, PATCH content then resolve, repeat status and reopen. Compare persisted history count, order and UTC times. Exercise both type changes, empty patch, invalid merged state and version conflict. Failed writes leave data unchanged | Covered in part, see D03–D05 below |
| R5 deletion | Cancel then confirm. Assert 204 empty, absent document and 404 on repeated delete, detail and edit | Covered in part, see D03–D05 below |
| R6 React workflows | At 360 and 1280 px complete R1–R5 by keyboard. Check focus, labels, no overflow, validation, retained input, delayed requests, double click, stale search, empty, retry, success and offline states | Chrome workflow passed, keyboard and assistive technology review pending |
| R7 persistence and errors | Restart API and reconnect to real test database, reread issue and history. Test invalid ID, malformed JSON, wrong content type, oversized body, missing config, unreachable DB and simulated runtime failures. Assert API error codes and no leaked internals | Covered in part, see D03–D05 below |
| Genuine Code0 and reflection | Capture D01–D05 prompts, responses, decisions and independent results. Summarize actual outcomes in README | D01–D05 reviewed |
| Public GitHub, demo and limitations | Review tracked files for secrets, add workflow screenshots or demo and final limitations, obtain candidate review before publication. No public writable deployment | Pending |





## D03 scope

Run npm.cmd test, npm.cmd run build and npm.cmd run browser with MongoDB active, port 3000 free and local Chrome installed. The browser harness starts its own test API and Vite. It removes fixtures using a random UUID title. Run suites sequentially. See development.md for executed cases.

R1 global counts and retry, R2 lost create and input validation, R3 filters/search/paging, R4 conflict recovery and status history, R5 confirmed deletion and R6 selected mobile/desktop workflows passed in Chrome. R7 restart persistence passed in Node. Controlled error injection is distinct from a physical outage. Remaining manual checks include keyboard-only navigation, screen-reader announcements, canceling destructive actions, and cross-browser testing.


## D04 acceptance evidence

Run npm.cmd run browser to execute tests/reliability.js via tests/browser.js. The eight sequential scenarios supplement the five original Chrome workflow groups. They use unique issue titles and the guarded test database.

| Requirement | Evidence | Result |
|---|---|---|
| R2, R4 edits and validation | Lost PATCH with competing status, already-applied values, restoring a Bug with required fields, explicit discard, second conflict after choosing local | 5 scenarios passed |
| R5, R6 deletion and feedback | Confirmed absence, failed check and GET retry, latest record with fresh confirmation | 3 scenarios passed |
| R1–R7 existing acceptance coverage | Chrome workflow and 9 Node tests including restart persistence, revision checks, atomic status history, idempotency and dashboard recovery | Passed within documented scope |
| Genuine Code0 activities | D01 through D05 reviewed | Five documented |
| Public release | Synthetic screenshots captured. Candidate review, publication and submission | Pending |

The browser groups are workflow checks within one script. They are counted separately from Node test cases.


## D05 final verification

The acceptance matrix lists desired checks. Only executed checks are reported as passing. npm.cmd run screenshots ran the same browser harness as npm.cmd run browser with an initial synthetic capture. Final results were 9 Node tests, 6 navigation checks, 8 reliability scenarios, 5 workflow groups and a successful production build. Browser group counts are separate from the Node test count.

- R2: tests/navigation.js verifies both creation types open their persisted details. tests/browser.js verifies a dropped successful POST followed by a retry opens the saved record once.
- R4: after loading a list, an independent API request updates or deletes an issue. Selection must show fresh details or a refreshed list without stale controls. A simulated 503 permits retry. A delayed request canceled during loading cannot replace the next selection.
- Evidence: tests/screenshots.js requires an empty test collection, creates six synthetic issues through the API and removes only the inserted IDs. Desktop captures use 1280 × 900 and mobile uses 390 × 844 with full-page capture.

Manual checks still include keyboard-only navigation, screen readers, cancellation of destructive actions, cross-browser behavior and a real database outage. Some validation boundaries listed in the matrix remain outside the automated assertions.
