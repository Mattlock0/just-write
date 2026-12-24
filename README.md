# Just Write

A fiction writing suite for Obsidian that gets out of your way so you can Just Write!

Created by [Matthew Marchetti](https://matthewmarchettibooks.com).

See [Product direction](docs/product.md) for the planned writing tools and how they fit into Obsidian.

## Releases

[semantic-release](https://github.com/semantic-release/semantic-release) publishes `1.0.0` on the first push to `main` that includes a release-worthy commit. Use Conventional Commits for commits and squash merge titles. Subsequent releases follow these rules.

- `fix:` and `perf:` bump the patch version.
- `feat(outline):` and other `feat:` commits bump the minor version.
- A `!` before the colon or a `BREAKING CHANGE:` footer bumps the major version.
- Other commits such as `docs:` and `chore:` alone skip the release.

GitHub Actions needs permission to push version commits to `main` and create unprefixed tags. The workflow publishes plugin files to GitHub Releases only.
