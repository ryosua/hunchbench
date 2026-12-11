# Releasing

Hunchbench ships as a desktop app. A release is a GitHub release with installers for macOS, Windows
and Linux, built by `.github/workflows/release.yml` when a version tag is pushed.

## Steps

1. **Pick the version.** Follow semantic versioning: a patch (`0.1.1`) for fixes only, a minor
   (`0.2.0`) for new features, a major for changes that break existing data or workflows.
2. **Bump the version** in the root `package.json`, on a branch, through a pull request. This is the
   only version that matters: `desktop/scripts/dist.mjs` stamps it on the installers, and the
   release workflow fails if the tag doesn't match it. Leave `desktop/package.json` at `0.0.0`.
3. **Tag the merged commit on `main` and push the tag:**

   ```bash
   git fetch origin
   git tag v0.1.1 origin/main
   git push origin v0.1.1
   ```

4. **Wait for the build.** The workflow builds on macOS, Windows and Linux in parallel (about five
   minutes) and attaches the installers to a **draft** release. Follow it with `gh run watch` or in
   the Actions tab.
5. **Check the draft.** It should have the `.dmg`, the `.exe`, the `.AppImage` and the `latest*.yml`
   files. Only the macOS build is tested by hand: install the `.dmg` over your current app (back up
   first from File → Back Up Database) and check the app opens and your data is there.
6. **Publish it:**

   ```bash
   gh release edit v0.1.1 --draft=false
   ```

   It becomes the latest release, which the README and hunchbench.com link to.

## Release notes

The draft's notes come from `releaseInfo` in `desktop/electron-builder.yml`: the same download and
first-launch instructions every time. To say what changed, edit the draft's notes before publishing,
for example with a list from `git log --oneline v0.1.0..v0.1.1`.

## Things to know

- **No auto-update.** The app doesn't update itself, so people get a new version only by
  downloading it again.
- **Migrations run on their own.** When the new version first starts, it saves a backup copy of
  the database and applies any new migrations in `server/prisma/migrations`. Nothing to do by hand.
- **Not code signed.** The macOS build is ad-hoc signed only, so first launches show the warnings the
  release notes explain.
- **A failed build.** Fix it on `main`, then move the tag to the new commit and push it again
  (`git tag -f v0.1.1 origin/main && git push -f origin v0.1.1`). The workflow replaces the draft's
  files. Never move the tag of a release that's already published; release a new version instead.
- **Building locally.** `yarn desktop:build` makes an installer for your own OS in `desktop/dist/`
  without publishing anything. See [desktop/README.md](../desktop/README.md).
