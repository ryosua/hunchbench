# Hunchbench desktop app

The Electron shell around the web app and the API. Day-to-day feature work doesn't need it: the
desktop app runs the same server and the same built web app as `yarn dev`. You only need this when
changing the shell, packaging or the Connect to Claude Desktop flow.

## How it fits together

- `src/main.ts` starts the server (`server/dist/index.js`, bundled) in an Electron utilityProcess on
  a free `127.0.0.1` port, with the database in the app data folder. The server serves the built web
  app at `/` and GraphQL at `/graphql`, and the window loads it from there.
- A random token is made on every launch. The window's session adds it to `/graphql` requests, and
  the server refuses requests without it, so other pages in your browser can't call the local API.
- `src/preload.ts` exposes `window.hunchbench` to the web app: the Claude Desktop status and connect
  actions, and database backup and restore. The web app checks for it, so the same build works in a
  browser.
- `src/claude.ts` writes the `hunchbench` entry into `claude_desktop_config.json`. The entry runs
  this app's binary as Node (`ELECTRON_RUN_AS_NODE=1`) on `resources/server/mcp.js`, so Claude needs
  no separate Node install. On startup the packaged app offers to fix an entry that points at
  another copy or a development build.
- File → Back Up Database asks the server process to write a copy with `VACUUM INTO`. Restore saves
  a copy of the current data, swaps the file while the server is stopped, and relaunches.

## Commands

From the repository root:

```bash
yarn desktop:dev      # API and Vite from source, plus an Electron window on them
yarn desktop:build    # builds the web app, the server and an installer for this OS into desktop/dist/
```

`yarn desktop:dev` uses the same database as everything else (or `HUNCHBENCH_DB`), serves Vite on
port 5183 (`HUNCHBENCH_DEV_PORT`), and restarts Electron when the main process changes. Backups from
the menu aren't available in this mode; use `yarn db:backup` in `server/`.

`yarn desktop:build` stages the server into `build/server` (an esbuild bundle of the API and the
MCP entry, the migrations, the built web app, and the few packages that can't be bundled: the
native libSQL binding and the Google Analytics client), checks that the bundled MCP server answers a
tool call, then runs electron-builder. Pass electron-builder flags after `--`, for example
`yarn --cwd desktop dist --dir` for an unpacked app.

## App icon

The icon is the logo from the web app's favicon (`public/favicon.svg`). `icons/icon.svg` is the
full-bleed version used on Windows and Linux, and `icons/icon-mac.svg` adds the margin and shadow
macOS icons have. After changing either SVG, run `yarn --cwd desktop icons` to render the 1024px
PNGs that electron-builder turns into `.icns` and `.ico` files, and commit them.

There is only one Hunchbench app: installing a build you made replaces the installed one and opens
the same database, so back up first. To go back, reinstall the latest release. To try an upgrade,
install the last release, add some data, then install your build over it.
