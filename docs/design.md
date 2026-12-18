# DevTrack requirements and architecture

Local MVP for one developer or QA engineer on a trusted workstation. Success means a reported defect can be reproduced from its record, found during triage and tracked through resolution after restarting the application. No sign-in, shared workspace, assignments or deployment.

## Acceptance criteria

- R1 Open dashboard. Show total and three status counts across all persisted issues, including zero. Refresh counts and current list after each successful mutation.
- R2 Create a task or bug, validate on both sides, retain input after failure and open saved details on success. Bugs require all three diagnostic fields. Tasks omit them.
- R3 Search title or description and combine exact status, priority and type filters with AND. Clear restores the list. Distinguish no issues from no matches.
- R4 Open details by ID, inspect all fields and chronological history, edit classifications or content, resolve and reopen. Allow any valid status transition. Only actual changes append history. Switching to Task warns before removing bug details on save.
- R5 Confirm permanent deletion or cancel. Successful deletion returns to list. Unconfirmed deletion triggers a read-only check. Absence closes details and unresolved outcomes hide mutation controls.
- R6 Use labelled keyboard controls, visible focus, inline errors and announced feedback. Disable duplicate submits. Provide loading, retry, empty and success states. Use neutral surfaces, dark text, one restrained accent, consistent spacing and text status labels. Stack controls and rows on phones.
- R7 Persist through MongoDB and handle unavailable storage safely. See API and testing documents.

## Application structure

React dashboard owns filters, counts and list state. IssueForm handles create/edit. IssueDetail shows history and deletion confirmation. The fetch helper exposes field errors. Independent keyed requests cancel obsolete list and statistics reads. Successful creation opens the POST result. Row selection fetches the latest record by ID and cancels obsolete reads. Missing issues return to a refreshed list. Transient errors offer retry without edit controls. Vite proxies /api to loopback Express in development.

server/src/config connects with Mongoose before listening, using MONGODB_URI with a bounded timeout. Missing configuration or failed connection logs a sanitized message and exits nonzero. Disable buffering and return 503 on runtime loss. Bind locally and avoid permissive CORS.

Under server/src, routes map methods to middleware for JSON size, field and ID checks, then controllers call models. Central error middleware translates failures. Keep validation authoritative on server. No extra service layer needed.

## Issue document

MongoDB issues collection. Required trimmed plain strings measured in JS string length. Reject null, coercion and unknown keys.

| Field | Rule |
|---|---|
| revision | Server integer starting at zero, incremented on changed saves |
| _id | Generated ObjectId |
| title | 1–120 |
| description | 1–5000 |
| type | Bug or Task |
| priority | Low, Medium, High, Urgent (scheduling) |
| severity | Minor, Moderate, Major, Critical (impact), required for both types |
| status | Open (creation default), In Progress, Resolved |
| reproductionSteps, expectedBehavior, actualBehavior | Each 1–2000 for Bug, absent for Task |
| createdAt, updatedAt | Server UTC dates |
| submissionKey, submissionHash | Private creation metadata. A unique sparse UUID index prevents duplicate retries for the life of the record. The hash identifies equivalent original inputs. |
| statusHistory | Embedded ordered array of {from, to, changedAt}, status values and UTC date. Initial from is null |

Validate the merged PATCH document. Clear old diagnostics on Bug to Task. Use one Mongoose save with optimistic concurrency for edits and history together. Never accept timestamps, versions or history from clients. Sort by updatedAt and _id descending. Literal substring scans, offset pagination and growing history are acceptable for small local datasets. Revisit before scaling.
