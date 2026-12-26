# Just Write

## Project overview

Before scoping, implementing, or reviewing a feature, read the product principles and relevant feature sections in [Design](docs/design.md). For Outline, Compile, or shared manuscript behavior, follow the [architecture](docs/architecture.md) and its feature links.

- Target: Obsidian Community Plugin (TypeScript → bundled JavaScript).
- Entry point: `src/main.ts` compiled to `main.js` and loaded by Obsidian.
- Required release artifacts: `main.js`, `manifest.json`, and optional `styles.css`.

## Commands

Use Node.js 24, npm and esbuild. Run commands from the repository root.

| Task | Command |
| --- | --- |
| Install locked dependencies | `npm ci` |
| Reset the scratch vault | Close the vault, then run `npm run dev-vault:reset`. This replaces all of `examples/dev-vault/` with the pristine sample. Rebuild afterward. |
| Watch and deploy | `npm run dev` deploys after each successful rebuild. |
| Production build | `npm run build` typechecks, bundles and deploys. |
| Package the example | `npm run build:sample` refreshes ignored plugin files inside `examples/sample-vault/` for distribution. |
| Generate scale fixtures | `npm run dev-vault:big-books` creates two roughly 200,000-word books. `npm run dev-vault:big-books -- --remove` removes the generated folder. Reload Obsidian if bulk changes are missing. |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` runs the recommended Obsidian ESLint rules and `npm run lint:css` checks optional `styles.css` with Stylelint. |
| Test | `npm test` runs Vitest once. Use `npm run test:watch` during development. |
| Reload in Obsidian | Use the `obsidian:obsidian-cli` skill. From inside this repository's `examples/dev-vault/`, run `obsidian vault info=path`. Only if the path matches this copy, run `obsidian plugin:reload id=just-write` there and check the output. |

## Architecture rules

Just Write is unreleased. Remove superseded formats and behavior without adding compatibility code or migrations.

- Follow [coding standards](docs/CODING_STANDARDS.md) for UI, data safety and tests. Keep pure logic separate from Obsidian adapters.
- Use the source of truth described in [architecture](docs/architecture.md). Outline owns order. Compile owns publication choices. A repeated link is a separate occurrence.
- Prefer current editor content for open notes. Keep edits local to their intended range. Reordering an Outline must leave linked prose unchanged.

## File & folder conventions

- **Organize code into multiple files**: Split functionality across separate modules rather than putting everything in `main.ts`.
- Source lives in `src/`. Keep `main.ts` small and focused on plugin lifecycle (loading, unloading, registering commands).
- **Example file structure**:
    ```
    src/
      main.ts           # Plugin entry point, lifecycle management
      settings.ts       # Settings interface and defaults
      commands/         # Command implementations
        command1.ts
        command2.ts
      ui/              # UI components, modals, views
        modal.ts
        view.ts
      utils/           # Utility functions, helpers
        helpers.ts
        constants.ts
      types.ts         # TypeScript interfaces and types
    ```
- **Do not commit build artifacts**: Never commit `node_modules/`, `main.js`, or other generated files to version control.
- Keep the plugin small. Avoid large dependencies. Prefer browser-compatible packages.
- Generated output should be placed at the plugin root or `dist/` depending on your build setup. Release artifacts must end up at the top level of the plugin folder in the vault (`main.js`, `manifest.json`, `styles.css`).

## Manifest rules (`manifest.json`)

- Must include (non-exhaustive):
    - `id` (plugin ID; for local dev it should match the folder name)
    - `name`
    - `version` (Semantic Versioning `x.y.z`)
    - `minAppVersion`
    - `description`
    - `isDesktopOnly` (boolean)
    - Optional: `author`, `authorUrl`, `fundingUrl` (string or map)
- Never change `id` after release. Treat it as stable API.
- Keep `minAppVersion` accurate when using newer APIs.
- Canonical requirements are coded here: https://github.com/obsidianmd/obsidian-releases/blob/master/.github/workflows/validate-plugin-entry.yml

## Testing

Open `examples/dev-vault/` as a vault in Obsidian and enable **Settings → Community plugins → Just Write**. Start with **_Start Here**. The first local build seeds the scratch vault if missing. Later builds replace plugin artifacts in `.obsidian/plugins/just-write/` and preserve notes and settings.

Use `JUST_WRITE_VAULT` only to direct a build to another disposable test vault. Reset and scale fixtures always target the repository scratch vault. Never test in the tracked sample or a personal vault. Keep generated binaries and workspace state out of Git.

## Commands & settings

- Any user-facing commands should be added via `this.addCommand(...)`.
- If the plugin has configuration, provide a settings tab and sensible defaults.
- Persist settings using `this.loadData()` / `this.saveData()`.
- Use stable command IDs; avoid renaming once released.

## Versioning & releases

Use Conventional Commits, including squash titles. Follow [the release workflow](docs/development.md#releases). Semantic-release manages version files, unprefixed tags and GitHub assets on `main`. Keep Obsidian's minimum version independent of the plugin version. Run lint, tests and the production build before merging.

## Security, privacy, and compliance

Follow Obsidian's **Developer Policies** and **Plugin Guidelines**. In particular:

- Keep every feature available offline. No AI features or telemetry.
- Never execute remote code, fetch and eval scripts, or auto-update plugin code outside of normal releases.
- Minimize scope: read/write only what's necessary inside the vault. Do not access files outside the vault.
- Respect user privacy. Do not collect vault contents, filenames, or personal information unless absolutely necessary and explicitly consented.
- Avoid deceptive patterns, ads, or spammy notifications.
- Register and clean up all DOM, app, and interval listeners using the provided `register*` helpers so the plugin unloads safely.

## UX & copy guidelines (for UI text, commands, settings)

- Prefer sentence case for headings, buttons, and titles.
- Use clear, action-oriented imperatives in step-by-step copy.
- Use **bold** to indicate literal UI labels. Prefer "select" for interactions.
- Use arrow notation for navigation: **Settings → Community plugins**.
- Keep in-app strings short, consistent, and free of jargon.

## Performance

- Keep startup light. Defer heavy work until needed.
- Avoid long-running tasks during `onload`; use lazy initialization.
- Batch disk access and avoid excessive vault scans.
- Debounce/throttle expensive operations in response to file system events.

## Coding conventions

- TypeScript with `"strict": true` preferred.
- **Keep `main.ts` minimal**: Focus only on plugin lifecycle (onload, onunload, addCommand calls). Delegate all feature logic to separate modules.
- **Split large files**: If any file exceeds ~200-300 lines, consider breaking it into smaller, focused modules.
- **Use clear module boundaries**: Each file should have a single, well-defined responsibility.
- Bundle everything into `main.js` (no unbundled runtime deps).
- Avoid Node/Electron APIs if you want mobile compatibility; set `isDesktopOnly` accordingly.
- Prefer `async/await` over promise chains; handle errors gracefully.

## Mobile

- Where feasible, test on iOS and Android.
- Don't assume desktop-only behavior unless `isDesktopOnly` is `true`.
- Avoid large in-memory structures; be mindful of memory and storage constraints.

## Agent do/don't

**Do**

- Add commands with stable IDs (don't rename once released).
- Provide defaults and validation in settings.
- Write idempotent code paths so reload/unload doesn't leak listeners or intervals.
- Use `this.register*` helpers for everything that needs cleanup.

**Don't**

- Require a cloud service or transmit manuscript content.

## Common operations

See [Common tasks](docs/CODING_STANDARDS.md#common-tasks) for working examples of module layout, command registration, settings persistence and listener cleanup.

| Task | Pattern |
| --- | --- |
| Add a command | Register a stable ID with `this.addCommand` in the lifecycle. Delegate behavior to a feature module. Use the public Editor API for selections and edits. |
| Save preferences | Validate `loadData()` against defaults. Await `saveData()` and preserve unrelated keys. |
| Update frontmatter | Apply the change to the current properties inside `app.fileManager.processFrontMatter` when supported by the minimum app version. |
| Subscribe to changes | Use `registerEvent`, `registerDomEvent` and `registerInterval` with the owning component. Verify cleanup on reload. |
| Change UI, editors or links | Start with the [native Obsidian and Lucide standards](docs/CODING_STANDARDS.md#ui). Run the relevant [interaction checks](docs/development.md#compare-native-interactions) in the scratch vault. |
| Change manuscript behavior | Add Vitest regression coverage and run the relevant [integration checks](docs/architecture.md#integration-checks). |

## Troubleshooting

- Plugin doesn't load after build: ensure `main.js` and `manifest.json` are at the top level of the plugin folder under `<Vault>/.obsidian/plugins/<plugin-id>/`.
- Build issues: if `main.js` is missing, run `npm run build` or `npm run dev` to compile your TypeScript source code.
- Commands not appearing: verify `addCommand` runs after `onload` and IDs are unique.
- Settings not persisting: ensure `loadData`/`saveData` are awaited and you re-render the UI after changes.
- Mobile-only issues: confirm you're not using desktop-only APIs; check `isDesktopOnly` and adjust.

## References

- Obsidian sample plugin: https://github.com/obsidianmd/obsidian-sample-plugin
- API documentation: https://docs.obsidian.md
- Developer policies: https://docs.obsidian.md/Developer+policies
- Plugin guidelines: https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines
- Style guide: https://help.obsidian.md/style-guide

## Agent skills

### Issue tracker

Keep specs and tickets in local Markdown under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default labels in each ticket’s `Status:` field. See `docs/agents/triage-labels.md`.

### Domain docs

Use a single [glossary](docs/GLOSSARY.md) and `docs/adr/`. See `docs/agents/domain.md`.
