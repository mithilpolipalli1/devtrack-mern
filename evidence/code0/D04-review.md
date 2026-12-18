# D04 reliability review

Code0 reviewed the code statically. It ran no tests and changed no files. The original D04-response.txt and D04-chat-01.png through D04-chat-09.png are preserved locally.

## Findings and independent evidence

1. Confirmed data loss on edit retry. Chrome submitted Resolved, the API committed it, and a second request saved In Progress before Playwright dropped delivery of the first response. The previous retry and conflict flow saved Resolved over In Progress without an explicit field decision. The server had correctly enforced each revision.
2. Confirmed draft loss on conversion. A local Bug diagnostic and description were edited while a separate API request converted the issue to Task. After conflict recovery the diagnostic input count was zero. Saving persisted the description without the diagnostic.
3. Confirmed stale deletion UI. After the API returned 204 to Playwright, delivery was aborted. MongoDB had no issue, but Chrome still showed one Delete button and one previous update success message.

## Accepted corrections

IssueForm and reconcile.js compare the base, trimmed proposed changes and latest record. Equal values require no write. Divergent concurrent changes require a local or server choice. A remote Task conversion pauses submission and displays the diagnostics until discard or restoration. Restoration uses normal Bug validation. Each subsequent write still checks the current revision.

IssueDetail clears previous feedback through main.jsx and checks uncertain deletes via GET. Absence closes details without asserting who deleted it. Presence requires a fresh confirmation. Failed verification hides mutation controls and offers a read-only retry. Dashboard errors remain separate.

## Independent retest

All 9 Node tests passed. Chrome passed 8 new reliability scenarios and the 5 existing workflow groups. Vite built 21 modules. Final devtrack_test ping returned ok 1 and the issue count was zero. See docs/development.md and tests/reliability.js.

Recovery compares snapshots and cannot infer authorship or intervening changes that return a field to its original value. Drafts are held in the current tab. Fault injection covered selected response losses in Chrome, without a physical database outage.
