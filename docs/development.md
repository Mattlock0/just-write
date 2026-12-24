# Development

## Local development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. The first build copies the [sample vault](../examples/sample-vault) into `examples/dev-vault/` if needed. Open that copy as a vault in Obsidian, enable **Just Write** under **Settings → Community plugins**, and open **_Start Here**.

Successful rebuilds deploy the plugin files. Reload the plugin to pick up changes. If another project also uses the name `dev-vault`, check the full path before reloading. Close the vault before running `npm run dev-vault:reset` because it replaces every local edit in that copy. Run `npm run build` afterward to install the current bundle.

See [development commands](../AGENTS.md#commands) and [coding standards](CODING_STANDARDS.md).

CI runs the build, tests and lint on pushes and pull requests across all branches. Run `npm run lint` locally to check the recommended `eslint-plugin-obsidianmd` rules and optional stylesheet.

## Test a manual installation

Copy `main.js`, `manifest.json` and, when present, `styles.css` directly into `<test-vault>/.obsidian/plugins/just-write/`. Use a disposable vault. Reload Obsidian and enable **Just Write** under **Settings → Community plugins**. Check that the plugin loads and its commands appear.

## Releases

[semantic-release](https://github.com/semantic-release/semantic-release) publishes `1.0.0` on the first push to `main` that includes a release-worthy commit. Use Conventional Commits for commits and squash merge titles. Subsequent releases follow these rules.

- `fix:` and `perf:` bump the patch version.
- `feat(outline):` and other `feat:` commits bump the minor version.
- A `!` before the colon or a `BREAKING CHANGE:` footer bumps the major version.
- Other commits such as `docs:` and `chore:` alone skip the release.

GitHub Actions needs permission to push version commits to `main` and create unprefixed tags. The workflow publishes plugin files to GitHub Releases only.

Verify that the release tag matches `manifest.json`’s `version` exactly, without a leading `v`. Check that `versions.json` maps that version to `minAppVersion`. Confirm the release includes `main.js`, `manifest.json` and any `styles.css` as individual assets. After the initial release, submit the plugin to the Obsidian community catalog and update its listing as needed.
