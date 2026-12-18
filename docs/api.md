# REST contract

GET /api/health returns 200 with {"status":"ok","scope":"process"}. All routes below use /api. JSON dates use ISO UTC and IDs are 24 hexadecimal characters. Issue responses contain the design document fields, including read-only revision starting at 0.

| Method and path | Input | Success |
|---|---|---|
| GET /issues/stats | none | 200 {total, open, inProgress, resolved} from one aggregation |
| GET /issues | optional q, status, priority, type, page, limit | 200 {issues: Issue[], total, page, limit} newest updated first, then descending _id |
| POST /issues | Idempotency-Key and editable fields, status optional | 201 new or 200 replay {issue: Issue} |
| GET /issues/:id | ID | 200 {issue: Issue} |
| PATCH /issues/:id | X-Issue-Revision and nonempty subset of editable fields | 200 {issue: Issue} |
| DELETE /issues/:id | ID and X-Issue-Revision | 204 empty |

Register stats before :id. Accept scalar query strings once each. Trim q (0–100), escape regex characters and match case-insensitive literal text in title OR description. Empty q means no search. Combine filters with AND. Enums match design.md exactly.

Example POST /api/issues body with Content-Type application/json and Idempotency-Key 10e772df-713d-43e4-9d3a-e81f27384e28

```json
{"title":"Update setup guide","description":"Document the local port","type":"Task","priority":"Medium","severity":"Minor"}
```

Error shape

```json
{"error":{"code":"VALIDATION_ERROR","message":"Check issue fields","fields":{"title":"Title is required"}}}
```

fields is optional. Use 400 BAD_REQUEST for malformed JSON, ID or query, 404 NOT_FOUND for missing issue or route, 409 CONFLICT for concurrent edit, 413 TOO_LARGE above 128 KiB, 415 UNSUPPORTED_MEDIA_TYPE for non-JSON writes, 422 VALIDATION_ERROR for invalid body fields, 503 DATABASE_UNAVAILABLE for storage outage and 500 INTERNAL_ERROR otherwise. Never expose stack traces, raw database errors or connection strings.


Page defaults to 1 (1–10000), limit to 20 (1–100). Use canonical decimal integers. Total counts filtered matches. Stats ignore filters. Valid JSON primitives and arrays return 422 for writes with otherwise valid headers. Invalid syntax returns 400.

## Revision contract

PATCH sends changed fields only. PATCH and DELETE require X-Issue-Revision: 0 using the last returned revision as an unquoted nonnegative safe decimal integer without leading zeros. DELETE checks ID and revision atomically. Missing or malformed header returns 400. Stale revision or concurrent save returns 409. Reload before trying again. A changed save increments revision once and writes history atomically with the issue. Same-value or trim-equivalent edits preserve revision, updatedAt and history. Never send revision in JSON.

Task conversion explicitly unsets all three diagnostic fields. Including them with a Task returns 422. Bug conversion requires all three in the merged record. The client must discard obsolete list and stats responses independently. Stats always count all issues.



## Create retries

POST /api/issues requires Idempotency-Key with a lowercase UUID, for example 10e772df-713d-43e4-9d3a-e81f27384e28. Missing or malformed keys return 400 for otherwise valid requests. Generate once for the draft and reuse on retry. Only successful inserts retain a key. Use a fresh key for a separate issue.

Before listening, initialize a unique sparse submissionKey index on the active database. Legacy records without keys are allowed. Store the key and SHA-256 of sorted validated fields, including default Open and trimmed text, in the same document. These fields are excluded from API output and rejected in JSON input.

First insert returns 201. Equivalent replay returns 200 and the current issue including any later edits. Changed valid payload with that key returns 409 KEY_CONFLICT. Simultaneous inserts are serialized by the unique index. A replay lookup racing deletion can return 409. Keys last until deletion without TTL. Deleting removes the key and a future POST can create a new record. The client key lives in the open form only. After cancellation, tab closure or reload, check the list before submitting again. Ambiguous failures lock the draft for an unchanged retry. A confirmed validation rejection allows correction.

## D04 client recovery

PATCH and DELETE continue to require X-Issue-Revision. A missing response leaves the outcome uncertain. GET /api/issues/:id is a read-only snapshot. It cannot identify the writer. On PATCH conflict or ambiguous delivery, compare proposed fields with both the edit baseline and latest values. Skip equal values, carry independent edits and require explicit choices on divergent edits. Resolve incompatible diagnostics before submitting. A new PATCH uses the latest revision and can conflict again. Reads never append status history.

On an uncertain DELETE or 409, read the issue. A 404 closes stale details. A 200 supplies the latest revision for a separately confirmed delete. Failed verification leaves the outcome unconfirmed and Retry performs GET only. A failed dashboard refresh does not undo a mutation.


## Detail navigation

The UI opens the issue returned by a successful POST (201 or replay 200). Clicking an issue in the list starts GET /api/issues/:id. The client displays loading until the current request succeeds. It cancels a superseded request, offers retry for transient failures and refreshes the dashboard on 404. No mutation controls are available for failed or missing reads. The detail response is a snapshot. PATCH and DELETE still require its revision.
