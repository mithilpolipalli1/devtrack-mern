# D02 backend review

Original evidence preserved locally in D02-response.txt and D02-chat-01.png through D02-chat-07.png. Code0 used mocked database operations and did not run the live suite.

## Independent verification and decisions

1. Code0 reported two connectivity errors returning 500 and an unrelated TypeError returning 503. Before changes, controlled middleware tests with real exception classes and simulated connection state reproduced 500, 500, 503 respectively. Accepted. server/src/middleware/errors.js checks Mongoose and driver exception types, without a connection-state fallback. Retests returned sanitized 503, 503, 500.
2. Code0 reported valid primitive JSON reaching the syntax error handler. HTTP probes independently reproduced 400 for 42, null, true and a string. Accepted strict false in server/src/app.js because the allowlist still requires a nonempty object of strings. Retests returned 422 for each primitive and 400 for invalid syntax. The 128 KiB limit still returns 413.
3. Code0 identified missing no-op assertions. Live devtrack_test checks already passed before production edits. Accepted test changes only. tests/issues.test.js compares the entire persisted document after same-status and trimmed-title updates and a stale 409, including revision, updatedAt and complete history.

The candidate requested the separate revision contract change. server/src/middleware/validation.js, routes/issues.js, controllers/issues.js, client/src/api.js and docs/api.md now use only X-Issue-Revision. Added tests/errors.test.js and expanded tests/scaffold.test.js and tests/issues.test.js.

Final npm test result was 8 passed, 0 failed, including live competing writes and Express restart. Vite build passed. Fault injection does not establish behavior during an actual MongoDB outage.
