# D01 architecture review · 18 December 2026

Source: candidate's summary of genuine Code0 review and four local chat captures. This is a decision record, not a transcript.

| Code0 risk reported by candidate | Approved DevTrack response | Independent check |
|---|---|---|
| Stale edits can overwrite newer status and corrupt history | Accept. Send only changed fields. Compare the client's last seen revision and use optimistic concurrency on a single document save including history. Return 409 on a stale write. | Race two edits at one revision. Expect one winner and one history addition. |
| Bug conversion can retain diagnostics or invalidate the merged record | Accept. Reject diagnostics submitted for Tasks, explicitly unset stored diagnostics on conversion and require all three for Bugs. | Read raw MongoDB record after conversion. Attempt incomplete reverse conversion. |
| Late dashboard responses can overwrite fresh data | Accept. Keep global counts independent of filters. Track latest requests separately for list and stats. Invalidate both on mutation. | Pending UI. Delay first responses, refresh after a mutation and release older responses last. Check filters leave totals unchanged. |

Implementation choice: use a quoted revision in If-Match outside the PATCH body and Mongoose's revision version key. See docs/development.md for actual verification.
