# D03 · React reliability review

Code0 performed static analysis only and executed no tests. The original D03-response.txt and D03-chat-01.png through D03-chat-05.png remain local and unchanged.

## Independent diagnosis

- Confirmed duplicate creation. In Chrome, Playwright forwarded the POST to Express, waited for completion and aborted delivery. Submitting again left two records with one unique fixture title in devtrack_test. Both were cleaned up.
- Confirmed missing field feedback. Whitespace submission produced zero aria-invalid=true fields. The previous general alert could not identify the invalid input.
- Confirmed draft loss. The actual behavior field was blank after Bug → Task → Bug.
- Stale data was a regression risk. The original delayed search left both matching fixture rows visible. No stale overwrite was established. Retained request keys and AbortController. Added explicit checks for delayed search and pre-create global counts.

## Decisions and results

Accepted a UUID per logical submission, a sparse unique MongoDB index and a fingerprint of validated inputs. See docs/api.md for lifetime. IssueForm keeps the same key and locks an uncertain submission for safe retry. Field errors are associated and focused. Controlled diagnostics survive switching and are omitted for Tasks. Stored removal needs confirmation.

The dashboard, list, detail, form and API client now cover revision-protected editing and deletion. Conflicts reload the latest issue, preserve proposed changes and allow comparison before resubmission.

Independent verification used npm.cmd test (9 passed), npm.cmd run build (passed) and tests/browser.js in Chrome with devtrack_test (passed). Retrying a dropped response left one issue. Browser tests also covered injected server feedback, focus, draft switching, stale responses, refresh retry, conflicts, conversion, history, pagination and deletion. See docs/development.md for failures and retests. No real database outage or assistive technology session was performed.
