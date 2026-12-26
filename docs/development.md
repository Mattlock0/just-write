# Development

## Local development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. The first build copies the [sample vault](../examples/sample-vault) into `examples/dev-vault/` if needed. Open that copy as a vault in Obsidian, enable **Just Write** under **Settings → Community plugins**, and open **_Start Here**.

Successful rebuilds deploy the plugin files. Reload the plugin to pick up changes. If another project also uses the name `dev-vault`, check the full path before reloading. Close the vault before running `npm run dev-vault:reset` because it replaces every local edit in that copy. Run `npm run build` afterward to install the current bundle.

See [development commands](../AGENTS.md#commands) and [coding standards](CODING_STANDARDS.md).

CI runs the build, tests and lint on pushes and pull requests across all branches. Run `npm run lint` locally to check the recommended `eslint-plugin-obsidianmd` rules and optional stylesheet.

### Compare native interactions

Use the [scratch vault CLI](#control-the-scratch-vault-from-the-cli) to try the same action in the native surface and the plugin. Pick the rows affected by the change. Check the result after saving and reopening, including the Markdown on disk.

| Surface | What to compare |
| --- | --- |
| Canvas or Bases | Create a file, type over the selected **Untitled** in the breadcrumb bar, confirm with Enter, then click the filename to rename again. Try a duplicate name. |
| Markdown editor | Click at the start, middle and end of text. Try pairing with and without a selection, typing the closing character, nested brackets, apostrophes, undo and redo. Check where the caret lands. |
| Live Preview | In titles and details, complete a link by filename and alias. Move the caret immediately before, inside and after the brackets. Check hover preview and modifier-click while editing. Remove brackets and verify the saved text and link target. |
| Main pane and sidebar | Compare at similar widths in light and dark themes. Check keyboard focus, narrow panes, pane-specific clicks and independent folds. Verify shared edits from both panes. |
| Concurrent editing | In a disposable note, edit the same item in Markdown while an inline draft is open. Confirm that the newer source survives and the draft can be recovered. Repeat on separate items and confirm both edits survive. |

### Control the scratch vault from the CLI

Use the `obsidian:obsidian-cli` skill to run commands, reload the plugin and inspect the rendered view. Run `obsidian help` first. After a build, change to `examples/dev-vault/` and run `obsidian vault info=path`. Stop if it does not match this checkout's scratch vault. Obsidian can fall back to the last focused vault.

With the path verified, run `obsidian plugin:reload id=just-write`. Check the output even when the exit status is zero. Use `obsidian commands` to find command IDs and `obsidian command id=just-write:open-outline` to switch a recognized Markdown note to its Outline view. Reloading the plugin recreates the views. Use `obsidian eval "code=app.workspace.getLeavesOfType('just-write-outline').length"` to check the result and `obsidian dev:errors` to check for exceptions. Use the CLI screenshot command listed by `obsidian help` for visual checks. Repeat the path check whenever the active vault changes.

Capture the current view with `obsidian dev:screenshot path=outline-check.png`. For a render check without rebuilding, use `obsidian eval "code=app.workspace.getLeavesOfType('just-write-outline').forEach(l => l.view.schedule?.())"`. This calls the development plugin's refresh scheduler on each loaded Outline view. Let pending edits finish before inspecting the result.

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
