# Hunchbench

A workbench for startup ideas. Hunchbench turns a hunch into assumptions you can test, so you stop building products nobody wants.

- **2-Hour Validation:** work through the 5 PM framework before you build anything, and turn your answers into canvas assumptions in one click.
- **Lean Canvas:** map what has to be true. Assumptions are colored by evidence (supported, mixed or contradicted), facts carry their sources, and key metrics can show live numbers.
- **Test cards:** test the risky assumptions with a hypothesis, method and success criteria, tracked from defined through testing to validated or invalidated.
- **Dashboard:** connect Google Analytics, Search Console and Sender.net, and see each test checked against its success criteria and projected to its due date.
- **Works with Claude:** a built-in MCP server lets Claude read your canvas, draft test cards and set up tracking from a chat.

Learn more at [hunchbench.com](https://hunchbench.com/).

## Download

Download the latest version from [hunchbench.com](https://hunchbench.com/) or straight from the [latest release](https://github.com/ryosua/hunchbench/releases/latest): the `.dmg` for macOS (Apple silicon), the `.exe` for Windows or the `.AppImage` for Linux. There is nothing else to install. Your data stays in one file on your computer (`hunchbench.db` in the app data folder) that you can back up from the File menu or by copying it.

Only the macOS build is tested by hand. The Windows and Linux builds are provided as is.

### Opening an unsigned app

The app isn't code signed yet, so your computer warns you the first time you open it:

- **macOS:** drag Hunchbench from the `.dmg` into Applications and open it once. When macOS says it can't check it for malware, click **Done**. Then open **System Settings → Privacy & Security**, scroll down, click **Open Anyway** next to Hunchbench and confirm. You only do this once per version.
- **Windows:** when SmartScreen says it protected your PC, click **More info**, then **Run anyway**.
- **Linux:** make the AppImage executable (`chmod +x Hunchbench-*.AppImage`) and run it.

### Using it with Claude

Click **Use with Claude** in the top bar, then **Connect to Claude Desktop**, and restart Claude Desktop. Claude's Hunchbench tools read and write your data directly, so they work even while the app is closed.

Using another MCP client? Point it at the app's own binary, run as Node, with the database path. On macOS:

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

On Windows the binary is `%LOCALAPPDATA%\Programs\Hunchbench\Hunchbench.exe`, the script is `resources\server\mcp.js` next to it, and the database is `%APPDATA%\Hunchbench\hunchbench.db`.

## Running from source

You need Node.js and Yarn 1.x. There is no database server to install: Hunchbench keeps your data in one SQLite file in your app data folder, created on first start.

1. Install packages in the root and in `server/`:

   ```bash
   yarn
   cd server && yarn
   ```

2. Start the API from `server/`. The first start creates the database and adds a default idea, and GraphQL is served at http://localhost:4000/graphql.

   ```bash
   yarn dev
   ```

3. In another terminal, start the web app from the root and open the URL Vite prints. It proxies `/graphql` to the API.

   ```bash
   yarn dev
   ```

Development uses the same database as the desktop app, so run `yarn db:backup` in `server/` before trying a branch. See [Database](server/README.md#database-development) for backups, migrations and moving data from the old Postgres setup. The dashboard's analytics providers need extra settings; see [Analytics](server/README.md#analytics-dashboard-and-evidence). To connect Claude, see [MCP Server](server/README.md#mcp-server). To work on the desktop app itself, see [desktop/README.md](desktop/README.md).

## Contributing

Hunchbench isn't accepting contributions right now, and issues and pull requests are limited to collaborators. You're welcome to fork it under the [MIT License](LICENSE).

If you work on a fork, coding standards are in [docs/styleguide.md](docs/styleguide.md) and testing guidance is in [docs/Testing.md](docs/Testing.md), and how to ship a new version is in [docs/Releasing.md](docs/Releasing.md). `yarn check-all` runs every check. [agents.md](agents.md) has the full workflow for AI coding agents.

## Credits

Hunchbench is an independent project and is not affiliated with or endorsed by the authors below.

- **Lean Canvas** was created by Ash Maurya ([LEANSTACK](https://leanstack.com/lean-canvas)). It is adapted from the [Business Model Canvas](https://www.strategyzer.com/library/the-business-model-canvas) by Strategyzer and is licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- **The 5 PM framework** comes from Rob Walling's book _Idea to Traction_. The questions and hints in Hunchbench are summaries written for this app, not text from the book.

## License

The Hunchbench source code is released under the [MIT License](LICENSE). The MIT License covers the code only; the frameworks credited above stay under their authors' own terms.
