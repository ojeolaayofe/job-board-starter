## Saved jobs

### What was built
- **UI:** Added a **Save** button per job card (which switches to a disabled **Saved** state when already saved), a **Saved jobs** section on the main page, and a **Remove** button on each saved item.
- **API:** Added `GET /api/saved`, `POST /api/saved` (`{ "jobId": "..." }`), and `DELETE /api/saved/:jobId`.
- **Validation & edge cases:** Deduplicated repeated saves of the same job, returned `400`/`404` JSON errors for missing or unknown `jobId` values without crashing, and handled malformed JSON cleanly.
- **Persistence:** Saved job IDs to `data/saved-jobs.json` so selections survive page reloads and server restarts.

### How to run and test
- **Run (Node 20+):** `npm start`, then open `http://localhost:3000`.
- **Test:** `npm test` (runs both job search and saved-jobs tests via Node's built-in test runner).

### Key decision and why
- **Storing job IDs instead of full job copies:** `data/saved-jobs.json` stores only saved job IDs and resolves full job details against `jobs.json` when serving `/api/saved`. This avoids duplicating job data, keeps saved entries in sync with `jobs.json` updates, and requires zero external dependencies.

### What I would do next
- **Concurrency safety:** Add write serialization and atomic file updates (write to a temp file and rename) to avoid race conditions or partial writes under concurrent requests.
- **End-to-end UI tests:** Add browser tests covering save/remove clicks, search filtering alongside saved state, and full page reloads.