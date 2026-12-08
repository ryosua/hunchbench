# Design: Hunchbench as a desktop app

Status: Draft for review
Issue: [#168](https://github.com/ryosua/hunch-bench/issues/168)

## Summary

Ship Hunchbench as an installable desktop app. Someone downloads a file from GitHub Releases (or
builds it themselves), double clicks it, and the UI opens. No Docker, no Postgres, no terminal, no
`.env` file.

The plan in one paragraph: wrap the existing React app and the existing Express + Apollo server in
**Electron**. Replace Postgres with **SQLite**, stored as one file in the user's app data folder.
The server runs on `127.0.0.1` inside the app and serves both the UI and the GraphQL API. The **MCP
server** for Claude Desktop is launched from the installed app's own binary and reads and writes the
same SQLite file directly, so Claude works even when the Hunchbench window is closed. The app has a
"Connect to Claude Desktop" button that sets this up.

The frontend keeps talking only GraphQL and the server keeps all business logic, so a hosted (SaaS)
version later is still a matter of adding auth, tenancy and a hosted database. None of that is
built now.

## Background: what exists today

- **Frontend** (repo root): Vite + React + MUI + Apollo Client. It reads the API from
  `VITE_API_URL`, defaulting to `http://localhost:4000/` (`src/main.tsx`,
  `src/components/ClaudeMcp/ClaudeMcpDrawer.tsx`).
- **Server** (`server/`): Express 5 + Apollo Server, Apollo mounted at `/` on port 4000. Prisma 7
  with the `prisma-client-js` generator and the `@prisma/adapter-pg` driver adapter
  (`server/src/db.ts`). 17 Postgres migrations in `server/prisma/migrations`.
- **Database**: Postgres 15 in Docker Compose. Set up with `yarn db:setup`, which needs Docker, a
  `.env` with `DB_PASSWORD` and `DATABASE_URL`, then migrate and seed. Backups use `pg_dump` in the
  container.
- **MCP server** (`server/src/mcp`): a stdio server that Claude Desktop starts with
  `node /absolute/path/to/server/dist/mcp/index.js`. Every tool calls the GraphQL API over HTTP
  through `createHttpExecutor(GRAPHQL_URL)`, so the API must be running.
- **Secrets and credentials**: `CREDENTIALS_ENCRYPTION_KEY` (env var) encrypts Sender.net tokens at
  rest. Google providers use `GOOGLE_SERVICE_ACCOUNT_JSON` (env var) or Application Default
  Credentials.
- No user accounts. One person, one database.

So to run Hunchbench today you need Node, Yarn, Docker, two `yarn` installs, a `.env`, two running
processes and a hand-edited Claude Desktop config with an absolute path. That is the gap.

## Goals

1. Download one file per platform, install, double click, use. No other software required.
2. Data lives in one local file the user owns and can back up by copying.
3. Claude Desktop can use the MCP tools with a one-click setup from inside the app.
4. Testing changes locally works the way it does today (two `yarn dev` terminals, branch review,
   Claude Desktop against a dev build), and now without Docker. See "Local development and testing
   changes".
5. Built and attached to GitHub Releases by CI on a version tag. Building locally is one command.
6. Do not close the door on a hosted SaaS version later.

## Non-goals

- Accounts, sync between devices, collaboration.
- Building the SaaS version, or keeping a Postgres deployment working in parallel.
- Mobile.
- Auto-update in the first release (see Decision 10).

## Architecture

```
 Hunchbench.app
 ├── Electron main process
 │     opens the window, owns the menu, the "Connect to Claude Desktop" action,
 │     backups, and starts ↓
 ├── Server (Electron utilityProcess, plain Node)
 │     Express on 127.0.0.1:<free port>
 │       /          → built React app (static files)
 │       /graphql   → Apollo Server → Prisma → SQLite
 └── Window (renderer) loads http://127.0.0.1:<port>/

 ~/Library/Application Support/Hunchbench/        (per-OS app data folder)
 ├── hunchbench.db        ← the SQLite database (WAL mode)
 ├── settings.json        ← non-secret settings
 ├── secret.key           ← encryption key for saved API tokens (0600)
 └── backups/

 Claude Desktop
   starts: <Hunchbench binary> with ELECTRON_RUN_AS_NODE=1 <resources>/server/mcp.js
   env HUNCHBENCH_DB=<app data>/hunchbench.db
   MCP server → same resolvers, executed in process → Prisma → same hunchbench.db
```

### Desktop shell: Electron

Electron runs Node natively, and the whole server is Node (Express, Apollo, Prisma, the Google and
Sender clients, the MCP SDK). Electron lets that code run unchanged. Tauri would make a smaller
download (roughly 10 MB against roughly 100 MB), but it needs the Node server packaged as a separate
"sidecar" binary per platform (with `pkg` or Node's single executable apps), plus Rust in the build.
That is more moving parts for a small open source project, and the download size doesn't matter
much here.

- The server runs in an Electron **utilityProcess**, not the main process. A slow query or a big
  analytics fetch then can't freeze the window. It is the same entry point as `node dist/index.js`
  in development, given a database path and a port.
- The server listens on `127.0.0.1` only, on a free port chosen at startup.
- The window loads the UI from that same server, so the UI and the API share one origin. No CORS,
  and no API URL baked in at build time. The API moves from `/` to `/graphql`, and the frontend's
  default `VITE_API_URL` becomes `/graphql`. The dev server proxies `/graphql` to port 4000, so
  `yarn dev` keeps working.
- Packaging with **electron-builder**: `.dmg` for macOS, NSIS `.exe` for Windows, `.AppImage` for
  Linux. It also handles native modules and publishing to GitHub Releases.
- A new `desktop/` package holds the Electron main process, the preload script and the
  electron-builder config. The frontend and server stay where they are.

### Database: SQLite

Postgres is what forces Docker on people. SQLite is a file, needs no server, and is plenty for one
person's ideas, canvases and test cards.

**Driver.** Prisma 7 uses driver adapters. Use **`@prisma/adapter-libsql`** with a local `file:` URL.
libSQL's Node bindings are built on N-API, which is stable across Node and Electron versions, so the
same prebuilt binary works in development, in the Electron app and in the MCP process without an
`electron-rebuild` step. The same adapter can also talk to a hosted libSQL database (Turso), which
is one route to a SaaS later (see "Keeping the SaaS option open"). `@prisma/adapter-better-sqlite3`
is the fallback if libSQL causes trouble in packaging. It is faster and more widely used, but it
needs rebuilding for Electron's Node version. The packaging check at the start of the work (step 1 of the Plan) settles this.

**Generator.** Switch from `prisma-client-js` to Prisma 7's `prisma-client` generator. With a driver
adapter it ships no Rust query engine, so there is no per-platform engine binary to package, and the
generated client is plain TypeScript that bundles like the rest of the server.

**Schema changes.** The schema is already almost portable. What has to change:

| Today (Postgres)                                                        | SQLite                                   | Why                                                                                                                                                               |
| ----------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `provider = "postgresql"`                                               | `provider = "sqlite"`                    |                                                                                                                                                                   |
| `Fact.sources String[] @default([])`                                    | `Fact.sources Json @default("[]")`       | Prisma has no scalar lists on SQLite. The resolver reads and writes it as `string[]` already, so only types and a cast change. The GraphQL type stays `[String!]` |
| `@db.Date` on `TestCard.dueDate`, `AnalyticsEvidence.startDate/endDate` | plain `DateTime`, stored as midnight UTC | SQLite has no native types. Date-only handling stays in the resolvers and `analytics/dates.ts`, which already treat these as dates                                |
| `Json` fields (`answers`, `query`, `options`, `config`, `rule`)         | unchanged                                | Prisma supports `Json` on SQLite. No code filters inside JSON                                                                                                     |
| `createMany`, interactive `$transaction`                                | unchanged                                | Both work on SQLite                                                                                                                                               |

There is no raw SQL and no `mode: 'insensitive'` in the server today, which is what usually makes a
move off Postgres painful. One small difference to watch: SQLite sorts strings by byte value, not by
locale, which only matters for `orderBy` on text columns (`status`, which is lowercase ASCII).

**Migrations.** Prisma migration history is tied to one provider, so the 17 Postgres migrations
can't run on SQLite. Start a new history with one baseline migration generated from the converted
schema, and keep the old Postgres folder in git history only.

The installed app must migrate the database on startup, after an update, without the Prisma CLI
(which brings a large schema engine binary). The app gets a small migration runner: on startup it
applies, in order and each in a transaction, any SQL files from `prisma/migrations` that aren't yet
recorded in the `_prisma_migrations` table, writing the same rows the CLI writes. In development
`prisma migrate dev` and `prisma migrate deploy` keep working against the same table. Before
applying migrations to an existing database the app copies the file to `backups/` first. If the database has a migration the app doesn't know (it was
migrated by a newer version or by a branch in development), the app refuses to open it and says to
restore a backup or update the app.

**Seeding.** On first start (an empty database) the app runs the existing seed logic so the user
lands on a default idea with an empty canvas, not a blank screen.

**Connection settings.** Turn on WAL mode and a `busy_timeout` (for example 5 seconds). The app and
the MCP process both open the file, and WAL lets one write while others read. Writes from two
processes queue on the busy timeout, which is plenty for one person's clicks plus Claude's tool
calls.

**Backups.** "File → Back up database…" writes a consistent copy with `VACUUM INTO`, and "Restore
from backup…" swaps the file while the server is stopped. `yarn db:backup` and `yarn db:restore`
become the same operations for developers, with no Docker involved.

### MCP server for Claude Desktop

Claude Desktop starts MCP servers as child processes from a command in
`claude_desktop_config.json`. Two things need to change so this works from an installed app.

**1. Where the command comes from.** The app's binary can run as plain Node when started with
`ELECTRON_RUN_AS_NODE=1`. The MCP entry point ships inside the app's resources, so the config
points at the installed app and needs no separate Node install:

```json
{
  "mcpServers": {
    "hunchbench": {
      "command": "/Applications/Hunchbench.app/Contents/MacOS/Hunchbench",
      "args": ["/Applications/Hunchbench.app/Contents/Resources/server/mcp.js"],
      "env": {
        "ELECTRON_RUN_AS_NODE": "1",
        "HUNCHBENCH_DB": "/Users/<you>/Library/Application Support/Hunchbench/hunchbench.db"
      }
    }
  }
}
```

**2. How tools reach the data.** Today every tool sends GraphQL over HTTP to the API. In the
desktop app that would mean Claude's tools fail whenever the Hunchbench window is closed, and the
MCP process would have to find the app's random port. Instead, add an **in-process executor** next
to `createHttpExecutor`: `createLocalExecutor(schema)` runs the query with `graphql`'s `execute`
against the same type definitions and resolvers, backed by its own Prisma client on the same SQLite
file. The `GraphQLExecutor` type already exists, so the tool catalog doesn't change, and the
resolvers stay the single source of truth. The MCP process picks the executor from its environment:
`HUNCHBENCH_DB` means local, `GRAPHQL_URL` means HTTP. HTTP stays for development and for a hosted
version.

The MCP process runs the same migration check on startup. If the database is newer than the MCP
code (the app was updated but Claude is still running the old path), it says so in the tool error
instead of writing to a schema it doesn't know.

Changes Claude makes don't appear in an open window until the page refetches, which is how it
behaves today too. Refetching on window focus is a small follow-up if it bothers you.

**3. Setup from the app.** The existing "Use with Claude (MCP)" drawer gets a **Connect to Claude
Desktop** button. It finds `claude_desktop_config.json` for the OS, shows what it will add, makes a
`.bak` copy, merges in the `hunchbench` entry (keeping other servers), and asks the user to restart
Claude Desktop. The button is the only setup path in the app: there is no "Copy config" option, and
the drawer's current hand-edit instructions are replaced by it. Anyone using another MCP client can
follow the config example in the README. If the app is moved (for example out of Downloads into Applications), the
app notices on startup that the `hunchbench` entry doesn't point at it (a stale path, or a
development build left in place) and offers to fix it.

An MCP Bundle (`.mcpb`, Claude Desktop's one-click extension format) was considered. It runs under
Claude Desktop's own Node, which means shipping a second copy of the server and native SQLite
bindings built for a Node version Hunchbench doesn't control. Writing the config is simpler, and the
same command works with any MCP client that can start one.

### Settings and credentials

Environment variables don't exist for someone who double clicks an app. They move into the app:

- **Encryption key** (`CREDENTIALS_ENCRYPTION_KEY`): generated on first start (32 random bytes) and
  stored in `secret.key` in the app data folder with owner-only permissions. The MCP process needs
  it too (Sender.net analytics tools) and can read the file. The env var still overrides it in
  development and for a hosted version.
- **Google service account** (`GOOGLE_SERVICE_ACCOUNT_JSON`): a Settings screen with a box to paste
  or pick the key file. It is saved encrypted in a new `Setting` table (key, value). The Add data
  source dialog already shows the service account email and links to it. Application Default
  Credentials still work when nothing is saved, for developers.
- **Port and database path**: chosen by the app. `DATABASE_URL` and `PORT` still override them in
  development.

### Security notes

- The server binds to `127.0.0.1`, so other machines can't reach it.
- Other web pages open in the user's browser could try to send requests to the local port. Apollo
  Server's CSRF prevention (on by default) blocks simple cross-site requests, and the server should
  only allow CORS from its own origin. A per-launch random token required on `/graphql` (passed to
  the window and to nothing else) closes the remaining gap. It is cheap, so it is in the plan.
- The renderer runs with `contextIsolation` on, `nodeIntegration` off and a preload that exposes
  only the few actions the UI needs (connect Claude, back up, restore, open settings).

### Distribution

- **CI**: a GitHub Actions workflow on `v*` tags builds on macOS, Windows and Linux runners and
  attaches the installers to a draft GitHub Release. The existing checks workflow stays as it is.
- **Tested platforms**: only macOS is tested by hand. The README's download section says so, and
  says the Windows and Linux builds are provided as is, with bug reports welcome. The release notes
  repeat the note.
- **Local build**: `yarn desktop:build` builds the frontend, the server and the installer for the
  current OS into `desktop/dist/`.
- **Signing**: unsigned in the first release. macOS will say the app "can't be opened because Apple
  cannot check it", and Windows SmartScreen shows a warning. The README and release notes explain
  how to open it (right click → Open on macOS, "More info → Run anyway" on Windows). See Decision 9.
- **Version**: the root `package.json` version becomes the app version, shown in an About dialog.

## Local development and testing changes

The way changes are tried today stays almost the same: check out a branch, install, migrate, start
the API and the web app in two terminals, click around, point Claude at it, switch back. The
differences are that Docker goes away and the database is a file.

### Day to day

```bash
yarn && (cd server && yarn)
cd server && yarn dev        # API on http://localhost:4000/graphql, hot reload
yarn dev                     # in the root: Vite on http://localhost:5173, proxies /graphql to :4000
```

- There is **one database**: development uses the same `hunchbench.db` in the app data folder as
  the installed app. `DATABASE_URL` defaults to that file, so a fresh clone needs no `.env` and no
  Docker. If the file doesn't exist yet (no app installed), the first `yarn dev` in `server/`
  creates it, runs migrations and seeds it.
- A `.env` is still read if present, for `CREDENTIALS_ENCRYPTION_KEY`, Google credentials or a
  different `DATABASE_URL`.
- Because a branch works on real data, **run `yarn db:backup` before testing any branch**. It
  writes a copy to the app data folder's `backups/`, the same place the app's own backups go.
- Hot reload works exactly as now. Electron isn't involved in day-to-day feature work at all,
  because the desktop app runs the same server and the same built UI.

### Reviewing a pull request

The "How to test" steps in `.github/pull_request_template.md` become:

```bash
review <branch-name>
yarn && (cd server && yarn)
cd server
yarn db:backup               # always: copies hunchbench.db to backups/ (was pg_dump in Docker)
yarn db:migrate              # only if the PR has a migration
yarn dev                     # API
# second terminal, repo root:
yarn dev                     # web app, open http://localhost:5173
```

Quit the installed Hunchbench before testing a branch with a migration. Switching back to `main`
after one: `yarn db:restore <backup file>` puts the pre-migration copy back, and only then reopen the
installed app. If you forget, the installed app sees a database newer than its code and refuses to
open it, with a message saying to restore a backup, rather than writing to a schema it doesn't
know. This is simpler and more reliable than undoing a Postgres migration,
because it is just a file copy. The template's text is updated as part of this work.

### Testing MCP changes with Claude Desktop

There is **one MCP server entry**, `hunchbench`, the one the Connect to Claude Desktop button
writes. Testing a branch's MCP changes points that same entry at the branch's build for a while,
then back:

```bash
cd server
yarn build                   # builds dist/mcp/index.js from the branch
yarn mcp:use-dev             # points the hunchbench entry at it, then restart Claude Desktop
# ...try the tools in Claude...
yarn mcp:use-app             # points it back at the installed app, then restart Claude Desktop
```

`yarn mcp:use-dev` rewrites the entry (after a `.bak` copy) to run the branch build with the
system Node:

```json
{
  "mcpServers": {
    "hunchbench": {
      "command": "node",
      "args": ["/absolute/path/to/hunch-bench/server/dist/mcp/index.js"],
      "env": { "HUNCHBENCH_DB": "/absolute/path/to/app data/Hunchbench/hunchbench.db" }
    }
  }
}
```

- It uses the same database as everything else, so the backup before testing a branch covers
  Claude's changes too.
- If you forget `yarn mcp:use-app`, opening the installed app notices the entry isn't pointing at
  it and offers to switch it back (the same check that handles a moved app).
- The API doesn't need to be running for the tools to work, though running it lets you watch the
  changes in the UI.
- Setting `GRAPHQL_URL` instead of `HUNCHBENCH_DB` keeps the old behavior (tools go through the
  running API over HTTP), which is handy for debugging resolvers with server logs.
- `yarn mcp:dev` still runs the MCP server from source in a terminal.

### Testing the desktop app itself

Only needed when changing the Electron shell, packaging or the "Connect to Claude Desktop" flow:

- `yarn desktop:dev` opens the Electron window against the Vite dev server and the API from source,
  using the same database. Hot reload works for the UI; the main process restarts on change.
- `yarn desktop:build` builds a real installer for your OS into `desktop/dist/`. There is only one
  Hunchbench app: installing your build replaces the installed one, and it opens the same database,
  so back up first. To go back, reinstall the latest release from GitHub Releases.
- To try an upgrade (migrations on an existing database), install the last release, add some data,
  then install your build over it.

### What goes away

`docker-compose.yml`, `docker-compose.override.yml`, the `pg_dump` backup and restore scripts and
the Postgres parts of `server/README.md`. The `Dockerfile` is removed too; a hosted version would get
a new one.

## Moving existing data

Anyone running the current Postgres version has real data that must come across. A one-off script, `yarn migrate:pg-to-sqlite --from <postgres url> --to <file>`,
reads every table through a Postgres Prisma client generated from the last Postgres schema (kept for
the script only) and writes it through the SQLite client in dependency order, keeping IDs and
timestamps. It converts `Fact.sources` to JSON and dates to midnight UTC, then prints row counts per
table for both sides so they can be compared. The output file goes into the app data folder (or is
opened with "Restore from backup…"). The script and the old schema stay for a few releases so
existing installs have time to move, then are deleted.

Encrypted Sender.net tokens keep working if the same `CREDENTIALS_ENCRYPTION_KEY` is written to
`secret.key`; the script offers to do that.

## Keeping the SaaS option open

What keeps a hosted version cheap later:

1. **The boundary stays GraphQL.** The UI only talks to `/graphql`. The Electron shell adds no
   business logic, and the few desktop actions (connect Claude, backups) sit behind the preload,
   hidden in a browser.
2. **The server is a plain Node app.** It reads its database URL, port and secrets from config,
   with env vars winning, and runs the same with `node dist/index.js` outside Electron.
3. **The schema stays portable.** No raw SQL, no provider-only types. A short note in
   `docs/styleguide.md` keeps it that way.
4. **Two realistic database routes**, chosen when there is a SaaS to build:
   - **Hosted libSQL (Turso)**: the same adapter, schema and migrations. A database per customer
     fits a one-person-per-database app naturally and makes "import my desktop file" trivial.
   - **Back to Postgres**: change the provider, generate a new baseline migration, and reuse the
     data copy script in the other direction. A day or two of work given point 3.
5. **What a SaaS still needs** (not built now): accounts and auth, an `ownerId` on `Idea` (or a
   database per customer), MCP over HTTP with OAuth (the HTTP executor already exists),
   per-customer Google credentials, and hosting.

## Plan

All of this ships in **one pull request**. Half of it on `main` would be worse than either the old
setup or the new one (for example, SQLite without the desktop app means developers lose Docker but
users gain nothing), so it lands together.

To keep that pull request reviewable, it is built as a series of commits in the order below. Each
commit passes `yarn check-all`, so the history can be read and bisected one step at a time, and the
pull request description walks through them in the same order.

1. **Packaging check first**: the `desktop/` package with a bare Electron window, the server in a
   utilityProcess, Prisma with the libSQL adapter, packaged with electron-builder on macOS, and the
   MCP entry run with `ELECTRON_RUN_AS_NODE`. This settles the driver choice and the packaging of
   native bindings before the rest is built on top. If libSQL fails here, switch to better-sqlite3
   before going further.
2. **SQLite**: schema changes, `prisma-client` generator, new baseline migration, the startup
   migration runner, seeding on an empty database, WAL settings, file-based backup and restore
   scripts, `yarn mcp:use-dev` and `yarn mcp:use-app`, the Postgres → SQLite copy script, and removal of Docker.
   Updates `server/README.md` and the PR template's "How to test" text.
3. **Server as a library**: move Apollo to `/graphql`, serve the built frontend, settings and secret
   key from the app data folder with env var overrides, the `Setting` table and the Settings screen
   for the Google key, and the per-launch token. Frontend tests cover the Settings screen.
4. **MCP local executor**: `createLocalExecutor`, executor choice from the environment, schema
   version check.
5. **Desktop shell**: window, menu, backups, Connect to Claude Desktop (with tests for the drawer
   button and a unit test of the config merge), About dialog.
6. **Release pipeline**: the tag-triggered workflow, and README download and "opening an unsigned
   app" instructions, including the note that only macOS is tested.

After the pull request merges, copy existing Postgres data across with the copy script, then tag
`v0.1.0` to publish the first release.

## Risks

- **Native SQLite bindings in packaging**: the most likely place to lose time. Step 1 of the Plan
  hits it first. Fallback is better-sqlite3 with `electron-builder install-app-deps`.
- **Unsigned app friction**: some people will give up at the macOS warning. Acceptable for a
  small open source project, and fixable later with an Apple Developer account.
- **Data move**: a mistake in the copy script could lose data. The Postgres database stays as it is
  until the counts match and the app has been used for a while, and a `pg_dump` is taken first.
- **One large pull request**: a lot to review at once. Ordered commits that each pass the checks,
  and a description that follows them, keep it manageable.
- **Testing branches on real data**: development shares the app's database (Decision 17), so a
  bad migration on a branch hits real data. Mitigated by always running `yarn db:backup` first and
  by the app refusing to open a database newer than its code.
- **Two processes writing**: the app and Claude writing at the same moment. WAL plus a busy timeout
  handles this for one person; it is the reason not to put the database in a synced folder like
  Dropbox or iCloud Drive, which the docs will say.
- **App moved after connecting Claude**: the config points at the old path. The startup check fixes
  it, but only once the app is opened.

## Decisions for you

One row per decision, most important first. Fill in "Your reply" and hand the PR back, and the doc
will be updated to match.

| #   | Decision                                 | What was chosen, and why                                                                                                                                                                                                                                                                                                                                                                                                                   | Your reply |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| 1   | Desktop shell                            | **Electron.** The server is all Node and runs unchanged inside it. Tauri gives a ~10× smaller download but needs the server compiled into a sidecar binary per platform and Rust in the build. A "run a local web server and open your browser" launcher was rejected: no real app window or menu.                                                                                                                                         |            |
| 2   | Replace Postgres with SQLite outright    | **Yes, SQLite only.** Supporting both at once means two schemas and two migration histories forever. The schema is already nearly portable, so going back to Postgres later is a small job (see "Keeping the SaaS option open").                                                                                                                                                                                                           |            |
| 3   | SQLite driver                            | **libSQL adapter** (`@prisma/adapter-libsql`). N-API bindings need no rebuild for Electron, and the same adapter can use hosted Turso for a SaaS. better-sqlite3 is the fallback if the packaging check (step 1 of the Plan) finds problems.                                                                                                                                                                                               |            |
| 4   | How MCP tools reach the data             | **Directly, through an in-process GraphQL executor on the same SQLite file.** Claude's tools then work with the app closed, and the resolvers stay the single source of truth. The alternative, keeping HTTP to the running app, breaks whenever the window is closed.                                                                                                                                                                     |            |
| 5   | How Claude Desktop starts the MCP server | **The installed app's own binary with `ELECTRON_RUN_AS_NODE=1`**, so users need no Node install. A `.mcpb` Claude Desktop extension was rejected: it runs under Claude's Node, so it would need a second copy of the server and separately built SQLite bindings.                                                                                                                                                                          |            |
| 6   | Connect to Claude Desktop button         | **The app edits `claude_desktop_config.json` for you**, after showing the change and making a `.bak` copy; the button is the only setup path in the app, with no "Copy config" option. Other MCP clients use the config example in the README. Copy-and-paste is safer but is the setup step people get wrong today (absolute paths).                                                                                                      |            |
| 7   | Existing Postgres data                   | **One-off copy script** (`yarn migrate:pg-to-sqlite`) that keeps IDs and prints row counts for both sides, kept for a few releases, then deleted. Alternative: start fresh and re-create ideas by hand or through Claude, which loses notes and history.                                                                                                                                                                                   |            |
| 8   | Platforms for the first release          | **macOS, Windows and Linux built by CI**, with macOS the only one tested by hand at first. The README says only macOS is tested and the Windows and Linux builds are provided as is. Building all three costs little with electron-builder and GitHub's runners. Alternative: macOS only until someone asks.                                                                                                                               |            |
| 9   | Code signing                             | **Unsigned for now**, with instructions for getting past the macOS and Windows warnings. Apple signing and notarization need a $99/year Developer account; Windows certificates cost more. Worth revisiting if the app gets real users.                                                                                                                                                                                                    |            |
| 10  | Auto-update                              | **None in the first release**; users download new versions from Releases. electron-updater can add it later, but on macOS it requires a signed app (Decision 9).                                                                                                                                                                                                                                                                           |            |
| 11  | Where the encryption key lives           | **A `secret.key` file in the app data folder**, owner-only permissions. The OS keychain (Electron `safeStorage`) is stronger, but the MCP process runs without Electron's APIs and couldn't read it, and the database it protects sits in the same folder anyway.                                                                                                                                                                          |            |
| 12  | Google credentials                       | **Settings screen** to paste the service account key, saved encrypted in a new `Setting` table. Application Default Credentials keep working for developers.                                                                                                                                                                                                                                                                               |            |
| 13  | Running migrations in the installed app  | **A small built-in runner** that applies Prisma's migration SQL files and records them in `_prisma_migrations`, with a backup before each upgrade. Shipping the Prisma CLI would add a large engine binary per platform.                                                                                                                                                                                                                   |            |
| 14  | Restarting migration history             | **One new SQLite baseline migration**; the 17 Postgres migrations stay in git history only. Prisma migrations can't be shared across providers.                                                                                                                                                                                                                                                                                            |            |
| 15  | API path and how the window loads the UI | **The local server serves the UI at `/` and moves GraphQL to `/graphql`**, one origin with no CORS and no API URL baked in at build time. Changes the dev setup slightly: Vite proxies `/graphql`.                                                                                                                                                                                                                                         |            |
| 16  | Remove Docker and the Postgres dev setup | **Remove it** (Compose files, `pg_dump` scripts, Dockerfile). Developers use a local SQLite file too, so dev matches what users run. A hosted version would get a new Dockerfile when it exists.                                                                                                                                                                                                                                           |            |
| 17  | Dev database                             | **No separate dev database.** Development, the MCP server and builds you install all use the app's `hunchbench.db`, and you run `yarn db:backup` before testing any branch. Simpler, and branches are tested on real data. The cost: a bad migration on a branch hits your real database until you restore the backup, and the installed app refuses to open a database migrated by a newer branch until then.                             |            |
| 18  | Per-launch API token                     | **Include it**: a random token the window sends with every request, so other pages in the browser can't call the local API. Small cost, and closes the main local-server risk. Could be skipped since Apollo's CSRF prevention already blocks the simple cases.                                                                                                                                                                            |            |
| 19  | One app and one MCP server               | **One of each.** No separate "Hunchbench Dev" app: installing a build you made replaces the installed app, and you reinstall the release to go back. One `hunchbench` MCP entry in Claude Desktop: `yarn mcp:use-dev` points it at a branch build and `yarn mcp:use-app` (or opening the app) points it back. Keeps Claude's tool list and your Applications folder free of duplicates; the cost is switching back and forth when testing. |            |
