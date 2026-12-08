<!--
Written for the one reviewer. Explain the change in plain language, as you would to the app owner
rather than to another developer. Keep every section short, and write "None" rather than deleting a
section, so it is clear it was considered. Delete these comments.
-->

## What

<!-- What changed, in one to three sentences someone who has not read the code can follow. -->

## Why

<!-- The problem this solves or the goal it serves. Link the issue: Closes #123 -->

## What to look at

<!--
Where the change shows up in the app (e.g. the canvas page, an assumption card, a test card)
and what to try there: click this, drag that, expect this result. If nothing is
visible to a user (tooling, CI, server-only, tests), say so, and say how to tell the change works.
-->

## How to test

<!--
Step-by-step instructions the reviewer can copy and paste to try the change in their own clone
(`~/src/hunch-bench`). Development shares the desktop app's database, so always back it up first.
Start from this, then add exactly what to click or ask Claude to see the change:

    review <branch-name>
    yarn && (cd server && yarn)
    cd server
    yarn db:backup               # always: copies hunchbench.db to backups/
    yarn db:migrate              # only if the PR has a migration (quit the desktop app first)
    yarn dev                     # API
    # second terminal, repo root:
    yarn dev                     # web app, open http://localhost:5173

Add any new `.env` settings. When MCP tools change, add `yarn build && yarn mcp:use-dev` in
`server/` and a Claude Desktop restart. End with how to switch back to `main`: `yarn mcp:use-app`
if MCP was switched, and `yarn db:restore <backup file>` if the PR had a migration, before reopening
the desktop app. Write "None" only if there is truly nothing to try (e.g. docs-only changes).
-->

## Decisions for you

<!--
Anything you chose that the reviewer might want to choose differently: tradeoffs, judgment calls,
alternatives you rejected and why, and questions you need answered before merging. One row per
decision, most important first. Leave "Your reply" empty: the reviewer fills it in by editing this
description, then hands the PR back to the agent, which acts on each reply and notes what it did in
that row. If there are no decisions, write "None" in place of the table.
-->

| #   | Decision | What was chosen, and why | Your reply |
| --- | -------- | ------------------------ | ---------- |
| 1   |          |                          |            |

## Data and API changes

<!--
List any Prisma schema changes and new migrations under `server/prisma`, GraphQL schema or resolver
changes, and changes to the MCP server's tools. Say whether existing data is migrated or affected.
Write "No data or API changes" if so.
-->

## Tests

<!--
The unit tests added or changed (co-located `.test.tsx` files) that cover this feature. If something is not tested, say why.
-->

## Risk

<!-- What could break or look wrong, and where. Anything that is hard to undo after merging, such as a migration. -->

## Checklist

- [ ] `yarn format`, `yarn lint`, `yarn type:check`, and `yarn test:ci` pass
- [ ] Unit tests cover the change, following `docs/Testing.md`
- [ ] Code follows `docs/styleguide.md` (no comments, `type` over `interface`, arrow-function components)
- [ ] Any Prisma schema change has a matching migration
- [ ] Anything left undone or skipped is listed under Decisions for you
