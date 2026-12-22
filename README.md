# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
  Saved jobs: `GET /api/saved` lists saved jobs, `POST /api/saved` saves one,
  `DELETE /api/saved/:jobId` removes one.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `lib/saved.js`: saved-job list helpers (pure) plus reading/writing the
  `saved.json` file.
- `jobs.json`: the jobs.
- `saved.json`: the saved job ids, in saved order. Starts empty.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

## What I built

Saved jobs, end to end:

- Each job in the list has a **Save** button. Once saved it becomes "Saved ✓"
  and is disabled, so the same job cannot be saved twice from the page.
- A **Saved jobs** section on the same page lists the saved jobs, each with a
  **Remove** button. The list is fetched from the server on every load, so it
  is still there after a page reload or a server restart.
- API: `POST /api/saved` with `{ "jobId": "..." }` saves a job and returns the
  saved list; `GET /api/saved` returns the saved jobs as full job objects, in
  saved order; `DELETE /api/saved/:jobId` removes one and returns the list.
- Saving the same job twice keeps a single copy. An unknown `jobId` returns a
  clear `404` error (`Unknown jobId: "..."`) instead of crashing, and a
  missing or invalid `jobId` returns `400`.
- Tests in `test/saved.test.js` cover the list helpers, the JSON round-trip,
  and the API: save, duplicate save, unknown id, bad input, remove, removing
  again, and persistence across a fresh server. Run them with `npm test`.

One decision: saved jobs are stored as a list of job ids in `saved.json` on
the server, rather than in the browser's local storage. That keeps one shared
saved list that survives a reload on any browser, and it needs no database —
a file is enough for a board this size, as the brief suggests.

Next steps: let the saved list be searched the same way the main list is, and
show a count of saved jobs in the page heading.

Note: this code was written with the help of an AI coding assistant (Muse).
No personal data is included, and the jobs and companies are the made-up ones
from the starter.

The API:

| Method | Path | What it does |
| ------ | ---- | ------------ |
| `POST` | `/api/saved` | Save a job: body `{ "jobId": "..." }`, returns the saved list |
| `GET` | `/api/saved` | List the saved jobs as full job objects, in saved order |
| `DELETE` | `/api/saved/:jobId` | Remove one job, returns the saved list |
