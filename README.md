# DevTrack

**Polipalli Mithil · B.Tech · Frigga Cloud Labs Software Developer Internship**

DevTrack is a local issue tracker for developers and QA engineers. A short task list often leaves out the steps that reproduced a defect or when its status changed. DevTrack keeps that evidence with the issue from initial report through resolution.

## Application screenshots

The screenshots show six synthetic issues saved through the real API. Filtering the list leaves the global counts unchanged.

![Desktop dashboard with six issues across three statuses](docs/screenshots/dashboard.png)

[Bug details and status history](docs/screenshots/issue.png) · [Mobile dashboard filtered to Bugs](docs/screenshots/mobile.png)

## Core workflows

1. Choose **New issue**. Set type, priority, severity and status. Bugs require reproduction steps, expected behavior and actual behavior. Saving opens the stored record.
2. Search titles and descriptions, combine status, priority and type filters, and page through results. Selecting a row fetches the current issue.
3. Edit an issue to start work, resolve it or reopen it. Review timestamped transitions and choose between conflicting edits when another window has changed the same field.
4. Confirm deletion from the detail view. If delivery is uncertain, the client checks whether the issue still exists before offering further actions.

## Architecture

The npm workspace contains a React 19 client built with Vite 8 and a Node.js API using Express 5 and Mongoose 9. MongoDB stores each issue and its history in one document.

- `client/src` contains the dashboard, list, detail, form, fetch client and conflict comparison. Vite proxies `/api` to loopback Express.
- `server/src` separates routes, validation, controllers, model, connection setup and error handling. The server checks MongoDB and initializes the unique submission index before listening.
- `tests` exercises HTTP, persistence, failure handling and browser workflows. See the [design](docs/design.md), [REST contract](docs/api.md) and [development log](docs/development.md).

## Run locally on Windows

Tested with Node.js 26, npm 11 and MongoDB Community 8.0 on Windows 11 x64. Install Node.js with npm and open PowerShell in the repository root. Install the locked dependencies once.

```powershell
npm.cmd ci
```

Use a local MongoDB server on 127.0.0.1 port 27017. If one is running, skip the next block. For a portable installation, download the [MongoDB Community Windows x64 ZIP](https://www.mongodb.com/try/download/community), verify its official checksum and extract it. Create the folders below and place the extracted `bin\mongod.exe` in `.local` before running the last line. Leave this terminal open.

```powershell
New-Item -ItemType Directory -Force .local,data/db
.\.local\mongod.exe --dbpath data/db --bind_ip 127.0.0.1 --port 27017 --logpath data/mongo.log --logappend
```

Run each command in a separate terminal from the repository root.

```powershell
npm.cmd run server
```

```powershell
npm.cmd run client
```

Open [DevTrack](http://127.0.0.1:5173) or the URL Vite prints. The [health endpoint](http://127.0.0.1:3000/api/health) reports process liveness. The root scripts load safe defaults from `.env.example`. No secrets or account are required. The server accepts only the dedicated loopback URLs for `devtrack` and `devtrack_test`.

## Verification

Keep MongoDB running, stop the development API to free port 3000 and install Google Chrome for browser automation. Run sequentially from the root. Browser tests start their own local API and Vite instance.

```powershell
npm.cmd test
npm.cmd run browser
npm.cmd run build
```

The final run passed all 9 Node tests and the Chrome workflow with 6 navigation checks, 8 reliability scenarios and 5 other workflow groups. Vite built 21 modules. The tests use real MongoDB persistence with controlled fault injection for selected failures. See [coverage and remaining manual checks](docs/testing.md).

To regenerate the three screenshots, run `npm.cmd run screenshots` instead of the browser command with an empty `devtrack_test.issues` collection. This overwrites the demonstration PNGs, removes its synthetic fixtures and runs the browser suite. It refuses capture if the collection is populated.

## Code0 development reflection

I used Code0 at five checkpoints and checked its suggestions against the implementation. Codex assisted with implementation, documentation and independent testing. The linked records summarize decisions and verification. Raw conversations and private captures stay local.

| Review | Finding, independent check and outcome |
|---|---|
| [D01 · Architecture](evidence/code0/D01-review.md) | Code0 flagged stale edits, diagnostic cleanup and response ordering. Competing writes produced one winner and one conflict. Database reads and delayed browser requests verified cleanup and refresh behavior. |
| [D02 · API validation](evidence/code0/D02-review.md) | Error probes reproduced incorrect outage and primitive JSON statuses. Typed errors and body validation corrected them. Live comparisons showed no-op saves already preserved history and revision, so only tests changed for that case. |
| [D03 · React integration](evidence/code0/D03-review.md) | Dropping a successful create response reproduced duplicate records. A unique key reduced the retry to one issue. Chrome also verified error focus and diagnostic draft retention. |
| [D04 · Reliability](evidence/code0/D04-review.md) | Competing edits and interrupted deletes reproduced lost input and stale controls. Chrome verified explicit conflict choices and read-only deletion checks. |
| [D05 · Submission review](evidence/code0/D05-review.md) | Chrome confirmed both navigation gaps. Creation now opens details and dashboard selections fetch current records. Git inspection identified the need for a reviewed initial commit before publication. |

## Limitations

- Single user on a trusted workstation. There is no authentication or team access. Keep the application on loopback.
- Drafts and retry keys in the browser last only while the form remains open. Deletion releases the corresponding database key. Check the list after an interrupted session.
- Details refresh on selection. Concurrent changes after loading are detected on writes. Snapshot comparisons cannot establish authorship.
- Literal scans, offset pagination and embedded history suit modest datasets. Physical database outages, other browsers and a full keyboard and screen-reader audit remain unverified.
