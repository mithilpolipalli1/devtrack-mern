# Manual Code0 log

D01 through D05 are complete. The prompts below are the checkpoint instructions. See each DNN-review.md for independent results. Raw private evidence is excluded from Git.

For each DNN save DNN-prompt.txt, DNN-response.txt (full reply), DNN-chat.png (visible Code0 prompt and answer, additional numbered captures if needed) and DNN-review.md (date, files, accepted and rejected advice with reasons, changes, independent commands, expected and actual results, final outcome). Keep raw evidence local and ignored. Review and redact copies before including evidence in a public repository.

## D01 — after scaffold, before backend

> Review docs/design.md, docs/api.md, docs/testing.md, README.md, client/src/main.jsx and server/src/index.js. For this single-user MERN MVP, identify up to three concrete architecture or data-model risks. Check atomic status history, Bug-to-Task conversion and dashboard count consistency. For each finding cite a file, give a failing scenario, suggest the smallest fix and an independent test. Distinguish planned behavior from existing code. Do not implement anything.

Use findings to revise the design if warranted. Independently trace create, simultaneous edits, conversion and filtered dashboard reads against the contract. Record unresolved assumptions for integration tests.

## D02 — review initial writes before completing remaining endpoints

> Review server/src/models/Issue.js, server/src/middleware/validation.js, server/src/middleware/errors.js, server/src/routes/issues.js, server/src/app.js, docs/api.md and tests/issues.test.js. Trace POST and PATCH from JSON parsing through Mongoose save. Can a protected field, malformed revision, partial Bug conversion or concurrent edit bypass validation or corrupt history? Check no-op PATCH and error mappings too. Give up to three reproducible findings with file references, request examples, expected versus inferred behavior, minimal fixes and independent regression tests. Distinguish observed code from assumptions. Do not edit files or implement remaining routes.

Use to refine middleware. Send independent boundary requests and compare stored documents before and after rejection.

## D03 — after React form and fetch helper draft

> Review client/src/main.jsx, client/src/IssueForm.jsx, client/src/IssueList.jsx, client/src/Feedback.jsx, client/src/api.js, client/vite.config.js, docs/api.md and tests/issues.test.js. Trace a Bug submission with invalid fields, a failed save and retry, rapid searches with out-of-order responses, and a successful create while list and global stats requests are pending. Can a duplicate write, stale response, lost input or failed refresh mislead the user? Check accessible validation and X-Issue-Revision handling for future edits and deletes. Give up to three findings with file references, reproduction steps, expected versus observed or inferred behavior, minimal fixes and independent tests. Distinguish existing UI from planned features. Do not edit files.

Use to refine form state. Throttle requests, submit twice, trigger 422 and verify retained input, focus and network request count.

## D04 — after API error handling exists

> Review client/src/main.jsx, IssueForm.jsx, IssueDetail.jsx and api.js in client/src, server/src/controllers/issues.js, server/src/config/db.js, server/src/models/Issue.js, server/src/middleware/errors.js, docs/api.md, docs/development.md, tests/browser.js and tests/issues.test.js. Nine Node tests and a Chrome workflow passed. Trace lost responses during create, edit and delete, simultaneous edits including type conversion, and delayed or failed dashboard refreshes. Where could a retry duplicate work, lose a draft, overwrite newer data or show misleading success? Identify up to three concrete reliability gaps with file references, reproduction steps, expected and actual or inferred results, minimal fixes and independent regression tests. Separate verified behavior from static inference. Do not edit files, start services or access development data.

Use to improve failure handling. Verify nonzero startup exit with an unreachable test endpoint and sanitized runtime 503 using an isolated test connection.

## D05 — after integration tests, before release review

> Perform a read-only final submission review of DevTrack against docs/testing.md and docs/design.md. Inspect README.md, docs/api.md, docs/development.md, .gitignore, .env.example, package manifests and lockfile, client/src (especially reconcile.js, IssueForm.jsx and IssueDetail.jsx), server/src, tests and the D01–D04 review records. Check git status --short -uall and git ls-files for publication hygiene. Do not open secrets, ignored files, raw screenshots or unrelated projects. Assess maintainability, test coverage quality, security and privacy, repository contents, README accuracy and material limitations. Reported verification is 9 passing Node tests, 8 Chrome reliability scenarios, 5 Chrome workflow groups and a passing Vite build. Distinguish reported evidence from your own checks. Identify up to three concrete submission blockers or important defects, with file references, impact, minimal corrections and verification steps. State explicitly if none are found. No speculative enhancements or redesigns. Do not modify files, run services, publish or submit.

Use to close gaps. Run new cases against a controlled failing condition and the corrected implementation, then rerun the suite, build and manual demo.
