# Agent Guide

- Key docs: coding standards in `docs/styleguide.md`, unit test guidance in `docs/Testing.md` (co-locate `.test.tsx` files, Vitest + Testing Library + `userEvent`, prefer accessible queries over test IDs, use `MockedProvider` for GraphQL). Releases: `docs/Releasing.md`.
- Tooling: Yarn 1.x only (do not create a `package-lock.json`). Install deps with `yarn`. Common scripts: `yarn dev`, `yarn build`, `yarn format`, `yarn lint`, `yarn test:ci`, `yarn type:check`, `yarn check-all`.
- Required pre-commit checks: run `yarn format` and `yarn check-all` before handing off work. For a single test file, `yarn test:ci path/to/file.test.tsx`.
- Style highlights (see `docs/styleguide.md`): no code comments, use Prettier (`yarn format`), prefer `type` over `interface`, components as arrow functions (`const Component = () => ( ... ); export default Component;`), do not import React explicitly, avoid `React.FC`, and never make the user refresh to see new data (every mutation refetches or updates the cache; `useLiveData` picks up MCP changes).
- Frontend stack: Vite + React 18 + TypeScript, MUI for UI, Redux Toolkit for state, Apollo Client/GraphQL for data. Tests run under jsdom.
- Folder basics: components live under `src/components/<Name>/` with matching tests; keep new tests and helpers alongside the code they cover.
- When in doubt about testing approach or mocks, defer to `docs/Testing.md` examples and match existing patterns in `src/components/**`.
- MCP server: after changing the tools in `server/src/mcp`, run `yarn build` in `server/`, then `yarn mcp:use-dev` to point Claude Desktop's `hunchbench` entry at the build and restart Claude (`yarn mcp:use-app` points it back at the installed app).
- All features should be unit tested in the frontend (the server is simple resolvers so no tests needed there)

## Pull requests

- The pull request title should follow the conventional commit spec.
- Write the description by filling out `.github/pull_request_template.md`, every section, in plain language. `gh pr create --body` does not apply the template on its own, so copy its sections into the body.
- Put every decision in the Decisions for you table, one row per decision, most important first, and leave the "Your reply" column empty.
- When a pull request is handed back to you, read its description (`gh pr view`) and act on every filled-in "Your reply" cell in the Decisions for you table. Push the edits, then update the description (`gh pr edit --body`) so each row you acted on says what changed. Leave rows with an empty reply as they are.

## Workflow

1. Start from the latest remote main: run `git fetch origin` and create your task branch from `origin/main`, not a possibly stale local `main`.
2. If your task comes from a GitHub issue, add the `assigned to agent` label to the issue.
3. Make the change, following `docs/styleguide.md` and the testing guidance above.
4. Always run `yarn check-all` (type checks, formatting checks, lint, and unit tests) and fix all issues before considering a task complete. Subtasks do not need to run the full check suite.
5. When the task is complete, always commit, push the branch, and open a pull request against `main` with `gh pr create --base main`. Link the related GitHub issue in the PR description (e.g. `Closes #14`).
