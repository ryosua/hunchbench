# Server Database Setup (Development)

This document explains how to set up the PostgreSQL database for local development using Docker Compose.

## Prerequisites

- Docker and Docker Compose installed and running.
- Node.js and Yarn installed.
- A `.env` file in this `server` directory. Copy `.env.example` to `.env` and set `DB_PASSWORD` (used by Docker Compose and Prisma), using the same password in `DATABASE_URL`. `.env` is gitignored, so secrets stay on your machine. The analytics settings in it are explained under [Analytics](#analytics-dashboard-and-evidence).

## Quick Setup (Recommended)

For a fresh development database setup, you can now use a single command:

```bash
yarn db:setup
```

This command will:

1. ✅ **Check environment configuration** - Validates that your `.env` file exists and contains required variables
2. 🐳 **Start the database container** - Launches PostgreSQL using Docker Compose (if not already running)
3. ⏳ **Wait for database readiness** - Ensures the database is accepting connections before proceeding
4. 🔄 **Apply migrations** - Runs database migrations and generates the Prisma client
5. 🌱 **Seed the database** - Compiles and runs the seed script to populate initial data

### Reset Option

If you need to start completely fresh (removing all data and containers):

```bash
yarn db:setup --reset
```

This will remove the existing database containers and volumes before setting up everything from scratch.

The script provides clear feedback for each step and helpful error messages if something goes wrong.

## Database Backup and Restore

Create a timestamped backup file (stored in `server/backups/`):

```bash
yarn db:backup
```

Restore from a backup file:

```bash
yarn db:restore backups/hunchbench-backup-YYYYMMDD-HHMMSS.dump
```

Requirements:

- `DB_PASSWORD` must be set in `server/.env`
- `DB_NAME` is taken from `DATABASE_URL` if not set; defaults to `postgres`
- Docker must be running; the scripts start the `db` service if needed

## Manual Setup Steps (Alternative)

If you prefer to run the setup steps individually or need to troubleshoot an issue:

### 1. Start the Database Container

Open your terminal in this `server` directory and run:

```bash
yarn db:up
```

This command uses `docker compose up -d`. Docker Compose reads both `docker-compose.yml` (base config) and `docker-compose.override.yml` (dev-specific config). The override file ensures the database container's port 5432 is mapped to your host machine's port 5432.

### 2. Apply Database Migrations

Once the container is running, apply the database schema:

```bash
yarn db:migrate
```

This command does two things:

1. Connects to the running database (using `DATABASE_URL` from `.env`) and creates the necessary tables based on the migration files
2. Regenerates the Prisma Client to ensure it's up-to-date with the database schema

**When to use this script:**

- After starting the database for the first time
- After pulling new migrations from git
- When you encounter the error "The table `public.TableName` does not exist in the current database"
- After adding new models to your Prisma schema and generating migrations

### 3. Alternative: Manual Migration Steps (if needed)

If you prefer to run migrations and client generation separately:

```bash
yarn prisma migrate deploy
yarn prisma:generate
```

### 4. Seed the Database

Populate the database with initial data (like the default Lean Canvas sections):

First, ensure the seed script is compiled:

```bash
yarn build:seed
```

Then, run the seed command:

```bash
yarn db:seed
```

This command uses `dotenv-cli` to load the `.env` file and then executes the compiled seed script (`dist/prisma/seed.cjs`), which connects to the database and inserts the initial data.

## Database Port

Development uses `docker-compose.yml` + `docker-compose.override.yml`. The override file fixes the host port to `5432`, and the `DATABASE_URL` in `.env` points to this port.

## Troubleshooting

### "The table `public.TableName` does not exist in the current database"

This error occurs when the database migrations haven't been applied yet. To fix this:

1. Use the quick setup command: `yarn db:setup`
2. Or manually: Make sure the database is running (`yarn db:up`) and apply migrations (`yarn db:migrate`)
3. If you still have issues, try restarting the development server

### Database Setup Failed

If `yarn db:setup` fails, the script will provide specific error messages. Common issues:

- **Missing .env file**: Create a `.env` file with the required database configuration
- **Database connection issues**: Ensure Docker is running and the container is healthy
- **Port conflicts**: Make sure port 5432 isn't being used by another service

You can always fall back to running the individual setup steps manually (see Manual Setup Steps above).

### Migration Failed: "column contains null values" (P3018)

This error occurs when a migration tries to add a non-nullable column to a table that already has data. This typically happens when:

- You're adding a foreign key column to an existing table with data
- The migration wasn't designed to handle existing data

**Solution:**

1. Mark the failed migration as rolled back: `npx prisma migrate resolve --rolled-back "MIGRATION_NAME"`
2. Delete the failed migration folder from `prisma/migrations/`
3. Create a new migration that handles existing data properly
4. Apply the corrected migration: `yarn db:migrate`

**Prevention:**
When adding required foreign key columns, always:

- Add the column as nullable first
- Populate existing records with appropriate foreign key values
- Make the column non-nullable
- Add the foreign key constraint

### Database Connection Issues

If you're having trouble connecting to the database:

1. Verify the database container is running: `docker ps`
2. Check your `.env` file has the correct `DATABASE_URL`
3. Ensure the database container port (5432) isn't being used by another service

# MCP Server

The MCP server exposes your ideas and their lean canvases to an MCP client such as Claude Desktop through a tool catalog
(`src/mcp/tools.ts`). The tools go through the GraphQL API, so the resolvers stay the single source
of truth for business logic. The server makes no inference calls of its own — the client supplies
the model.

The tools can create, update and delete assumptions, test cards and notes. They cannot delete an
idea — `deleteIdea` is deliberately left out of the catalog.

## Installing it in Claude

```bash
yarn
yarn mcp:install
```

`yarn mcp:install` builds the server, then adds a `hunchbench` entry to Claude Desktop's
`claude_desktop_config.json` (macOS, Windows and Linux locations) and, if the `claude` CLI is on your
PATH, to Claude Code at user scope so it works in every project. The entry uses absolute paths: the
Node binary running the script (Claude Desktop does not load nvm's PATH) and `dist/mcp/index.js` in
this checkout. `GRAPHQL_URL` comes from `GRAPHQL_URL` or `PORT` and defaults to
`http://localhost:4000/`. Other MCP servers and settings are kept, the previous config is saved as
`claude_desktop_config.backup.json`, and a missing Claude Desktop or `claude` CLI is skipped.

Restart Claude Desktop (or start a new Claude Code session) and keep the API running. Re-running it
is safe; run it again after moving the repository or switching Node versions.

### Setting it up by hand

```bash
yarn build
yarn mcp
```

Copy `mcp-config.example.json` into your Claude Desktop config, setting the absolute path to
`dist/mcp/index.js` and `GRAPHQL_URL` to the running API. Use `yarn mcp:dev` to run from source.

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

| Variable                      | Needed for                         | What it is                                                                                    |
| ----------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------- |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | GA4 and Search Console in a deploy | The service account key JSON. Locally, Application Default Credentials work instead (below).  |
| `CREDENTIALS_ENCRYPTION_KEY`  | Sender.net                         | 32 random bytes, base64 (`openssl rand -base64 32`). Encrypts data source API tokens at rest. |

Without `GOOGLE_SERVICE_ACCOUNT_JSON`, the Google providers use Application Default Credentials, for
example after:

```bash
gcloud auth application-default login \
  --impersonate-service-account=<service account email> \
  --scopes=https://www.googleapis.com/auth/cloud-platform,https://www.googleapis.com/auth/analytics.readonly,https://www.googleapis.com/auth/webmasters.readonly
```

Give the service account Viewer access in GA4 and Restricted access in Search Console. The Add data
source dialog shows its email. Changing `CREDENTIALS_ENCRYPTION_KEY` means entering Sender.net
tokens again.
