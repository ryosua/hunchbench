# Hunchbench

A workbench for startup ideas. Hunchbench turns a hunch into assumptions you can test, so you stop building products nobody wants.

- **2-Hour Validation:** work through the 5 PM framework before you build anything, and turn your answers into canvas assumptions in one click.
- **Lean Canvas:** map what has to be true. Assumptions are colored by evidence (supported, mixed or contradicted), facts carry their sources, and key metrics can show live numbers.
- **Test cards:** test the risky assumptions with a hypothesis, method and success criteria, tracked from defined through testing to validated or invalidated.
- **Dashboard:** connect Google Analytics, Search Console and Sender.net, and see each test checked against its success criteria and projected to its due date.
- **Works with Claude:** a built-in MCP server lets Claude read your canvas, draft test cards and set up tracking from a chat.

Learn more at [hunchbench.com](https://hunchbench.com/).

## Running locally

You need Node.js, Yarn 1.x and Docker.

1. Install packages in the root and in `server/`:

   ```bash
   yarn
   cd server && yarn
   ```

2. Set up the database by following [Server Database Setup](server/README.md#server-database-setup-development). It covers `server/.env` and `yarn db:setup`.

3. Start the API from `server/`. It serves GraphQL at http://localhost:4000/.

   ```bash
   yarn dev
   ```

4. In another terminal, start the web app from the root and open the URL Vite prints:

   ```bash
   yarn dev
   ```

The dashboard's analytics providers need extra settings; see [Analytics](server/README.md#analytics-dashboard-and-evidence). To connect Claude, see [MCP Server](server/README.md#mcp-server).

## Contributing

Hunchbench isn't accepting contributions right now, and issues and pull requests are limited to collaborators. You're welcome to fork it under the [MIT License](LICENSE).

If you work on a fork, coding standards are in [docs/styleguide.md](docs/styleguide.md) and testing guidance is in [docs/Testing.md](docs/Testing.md). `yarn check-all` runs every check. [agents.md](agents.md) has the full workflow for AI coding agents.

## Credits

Hunchbench is an independent project and is not affiliated with or endorsed by the authors below.

- **Lean Canvas** was created by Ash Maurya ([LEANSTACK](https://leanstack.com/lean-canvas)). It is adapted from the [Business Model Canvas](https://www.strategyzer.com/library/the-business-model-canvas) by Strategyzer and is licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- **The 5 PM framework** comes from Rob Walling's book _Idea to Traction_. The questions and hints in Hunchbench are summaries written for this app, not text from the book.

## License

The Hunchbench source code is released under the [MIT License](LICENSE). The MIT License covers the code only; the frameworks credited above stay under their authors' own terms.
