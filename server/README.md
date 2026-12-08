# Database (Development)

Hunchbench stores everything in one SQLite file. Development, the MCP server and the desktop app all
use the same file, `hunchbench.db` in the app data folder:

| OS      | Folder                                                           |
| ------- | ---------------------------------------------------------------- |
| macOS   | `~/Library/Application Support/Hunchbench/`                      |
| Windows | `%APPDATA%\Hunchbench\`                                          |
| Linux   | `$XDG_CONFIG_HOME/Hunchbench/` (usually `~/.config/Hunchbench/`) |

There is nothing to install or start. The first `yarn dev` creates the file, applies the migrations
and adds a default idea. The API serves GraphQL at http://localhost:4000/graphql, and the web app's
dev server proxies `/graphql` to it (set `HUNCHBENCH_API_ORIGIN` to proxy somewhere else). A `.env` is optional; copy `.env.example` if you need one. Set
`DATABASE_URL` (a `file:` URL) or `HUNCHBENCH_DB` (a path) to use a different file.

Don't keep the database in a synced folder such as Dropbox or iCloud Drive. The app and Claude can
both write to it, which SQLite handles with WAL mode, but sync tools can copy the file mid-write.

## Backups

Because branches run against your real data, **back up before testing any branch**:

```bash
yarn db:backup                                # writes backups/hunchbench-<time>.db next to the database
yarn db:restore <path to backup>              # puts a backup back (backs up the current file first)
```

Backups are consistent copies made with `VACUUM INTO`, and live in the same `backups/` folder as
the desktop app's own backups. Quit the desktop app before restoring.

## Migrations

```bash
yarn db:migrate                               # applies new migrations, after a backup
```

The API and the desktop app apply pending migrations on startup in the same way, so this is only
needed when you want to migrate without starting them. Each migration runs in a transaction and is
recorded in `_prisma_migrations`, exactly as `prisma migrate deploy` would, so the Prisma CLI keeps
working: create new migrations with `yarn prisma migrate dev --name <name>`.

If the database has a migration the code doesn't know (it was migrated by a newer version of the
app or by another branch), the API refuses to start and says so. Restore the backup you took before
testing that branch.

SQLite has no native date or array types: date-only fields (`TestCard.dueDate`,
`AnalyticsEvidence.startDate` and `endDate`) are stored as midnight UTC, and `Fact.sources` is a JSON
array. Keep the schema portable: no raw SQL and no provider-specific types.

Prisma writes JSON defaults for SQLite without quotes (`DEFAULT []`), which SQLite rejects. Quote
them by hand in the generated `migration.sql` (`DEFAULT '[]'`).

## Moving data from the old Postgres setup

Earlier versions ran on Postgres in Docker. To copy that data into SQLite, keep the old database
running and run:

```bash
yarn migrate:pg-to-sqlite --write-key
```

It reads the Postgres URL from `DATABASE_URL` in your old `server/.env` (or pass
`--from "postgresql://postgres:<password>@localhost:5432/postgres"`). Once the copy is done, remove
`DATABASE_URL` and `DB_PASSWORD` from `server/.env`: the API refuses to start while `DATABASE_URL`
points at Postgres, so it never opens an empty database by mistake.

It creates the SQLite file (the app database by default, or `--to <file>`), copies every table in
dependency order keeping IDs and timestamps, and prints row counts for both sides. It refuses to
overwrite an existing file unless you pass `--replace`, which moves the old file into `backups/`
first. Pass `--write-key` to save `CREDENTIALS_ENCRYPTION_KEY` from your `.env` as `secret.key`
next to the new database, so saved Sender.net tokens keep working. The Postgres database is only read. Take a `pg_dump` first anyway, and keep it until you have
used the app for a while.

# MCP Server

The MCP server exposes your ideas and their lean canvases to an MCP client such as Claude Desktop
through a tool catalog (`src/mcp/tools.ts`). The tools run GraphQL operations against the same
schema and resolvers as the API, so the resolvers stay the single source of truth for business
logic. The server makes no inference calls of its own — the client supplies the model.

By default the tools run those operations in process (`createLocalExecutor`) against the SQLite
file named by `HUNCHBENCH_DB` (or the app database), so they work while the API and the desktop app
are closed. On startup the MCP server applies pending migrations like the API does, and before each
tool call it checks that the database hasn't been migrated by a newer version; if it has, the tool
returns an error asking you to restart Claude. Set `GRAPHQL_URL` instead (for example
`http://localhost:4000/graphql`) to send the tools through a running API over HTTP, which is handy
for watching resolver logs.

The tools can create, update and delete assumptions, test cards and notes. They cannot delete an
idea — `deleteIdea` is deliberately left out of the catalog.

## Using it in Claude

The desktop app's **Connect to Claude Desktop** button sets this up for the installed app. To try a
branch's MCP changes, point the same `hunchbench` entry at your build, then back:

```bash
yarn build
yarn mcp:use-dev                              # runs dist/mcp/index.js with this Node, same database
# restart Claude Desktop and try the tools
yarn mcp:use-app                              # points it back at the installed app
```

Both commands keep your other MCP servers and settings, save the previous config as
`claude_desktop_config.json.bak`, and also update the user-scope entry in Claude Code when the
`claude` CLI is on your PATH. `yarn mcp:use-app` looks for the app in `/Applications` (macOS) or the
default per-user install folder (Windows); set `HUNCHBENCH_APP` to its path otherwise. Use
`yarn mcp:dev` to run the MCP server from source in a terminal.

## Tools

The analytics tools (`src/mcp/analyticsTools.ts`) let Claude set up tracking for a test card in the
same conversation that creates it: `list_analytics_connections` and `list_analytics_providers` to
see what is connected and which metrics exist, `run_analytics_query` to explore the data,
`preview_analytics_evidence` to check a query and rule, then `add_analytics_evidence`. There are
also tools to read evidence, active tests and the dashboard, and to add or remove dashboard widgets.

Key Metrics assumptions can be tied to a live metric with `set_key_metric_source` (one metric,
shown as a total over the last N days or as the latest daily value) and untied with
`clear_key_metric_source`. `get_canvas` shows each assumption's `metric` (null for manual key
metrics) and `get_key_metrics` returns every key metric with its current value.

The 5 PM framework tools (`src/mcp/fivePmTools.ts`) work on the 2-Hour Validation tab:
`get_five_pm_framework` returns the questions for each P and the saved answers, and
`save_five_pm_answers` saves answers to some of the questions without touching the others, and
`add_five_pm_answers_to_canvas` adds the answers that map to a canvas section as new assumptions.

# Analytics (Dashboard and Evidence)

Each idea has a dashboard of widgets and each test card can have analytics evidence. Both read
from data sources connected to the idea. The providers are Google Analytics 4, Google Search
Console and Sender.net (`src/analytics/providers`). Numbers are fetched on demand and cached in
memory for 5 minutes.

Google Analytics and Search Console read data through a Google service account. Paste its JSON
key in **Settings** (the gear in the top bar). It is saved encrypted in the `Setting` table.

Saved secrets (the Google key and Sender.net API tokens) are encrypted with a key in `secret.key` in
the app data folder, created on first start with owner-only permissions. The MCP server reads the
same file. Two environment variables still override these, for development or a hosted version:

| Variable                      | What it does                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | The service account key JSON, used when no key is saved in Settings.                        |
| `CREDENTIALS_ENCRYPTION_KEY`  | 32 random bytes, base64 (`openssl rand -base64 32`). Used instead of `secret.key` when set. |

With neither, the Google providers use Application Default Credentials, for example after:

```bash
gcloud auth application-default login \
  --impersonate-service-account=<service account email> \
  --scopes=https://www.googleapis.com/auth/cloud-platform,https://www.googleapis.com/auth/analytics.readonly,https://www.googleapis.com/auth/webmasters.readonly
```

Give the service account Viewer access in GA4 and Restricted access in Search Console. The Add data
source dialog and Settings show its email. Changing the encryption key (deleting `secret.key` or
changing `CREDENTIALS_ENCRYPTION_KEY`) means entering Sender.net tokens and the Google key again.
