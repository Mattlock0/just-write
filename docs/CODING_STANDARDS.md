# Coding standards

## UI

- **Always use Lucide icons** for UI actions and indicators, including disclosure chevrons, drag handles and direction arrows. Use Obsidian’s `setIcon`, menu and view APIs with Lucide names. Give icon-only controls an accessible label. Markdown content such as highlight markers stays literal.
- **Start with the native equivalent.** Compare the interaction in Obsidian before designing it. Use its public APIs and components wherever possible. For example, use `EditableFileView` for a renameable file header and compare creation and renaming with Canvas and Bases.
- **Match Obsidian styling and behavior.** Reuse theme tokens, typography, spacing, focus states, menus, shortcuts and modifier conventions. Scope custom CSS to Just Write. When a native component cannot be embedded, reproduce its relevant behavior and document any remaining differences.
- **Use the native editor where possible.** For embedded Markdown fields, prefer Obsidian’s bundled CodeMirror 6 extensions for pairing, selection, keymaps and history. Keep custom shortcuts local to the field and preserve normal editing, IME composition and undo.
- **Treat links as a complete interaction.** Wherever a link can appear, including titles and details, support vault and alias completion, Live Preview, Page Preview with the user's modifier preferences, and modifier-click navigation during editing. Use the same target for preview, navigation and counts. Preserve aliases, paths, headings and block references. Removing the brackets must unlink the item while preserving the text the writer leaves.
- Put routine actions beside the content they affect. Follow the surrounding save behavior. Reserve confirmation dialogs for decisions where the writer needs to understand a consequence.
- Run the relevant [native interaction checks](development.md#compare-native-interactions) through saving and reopening. Review each extra click, mode switch and save.
- Report the reference and what you verified. Identify any checks you could not run.

## Code and data

- Keep lifecycle registration in `src/main.ts`. Put feature code in focused modules and keep pure transformations independent of Obsidian. Test those transformations with Vitest in `tests/`.
- Use the public Editor API for active selections and edits so undo stays with Obsidian. Use vault and file manager APIs for persisted notes. Apply edits to the current content and preserve unrelated text, properties and links.
- Cover concurrent edits with two cases. Independent changes must both survive. Conflicting changes must preserve the latest source and leave the rejected draft recoverable. Verify unrelated Markdown byte for byte and check that links in details stay out of manuscript order.
- Keep Node APIs in development tools and tests. Check new Obsidian APIs against `minAppVersion`. Register listeners and timers with their owning component and verify that reload leaves one active registration.

## Common tasks

These examples fit together as a small plugin. They use the project's `obsidian` type definitions. The greeting command and preference illustrate the pattern.

### Organize code across multiple files

In `src/main.ts`, load preferences before registering commands. Keep feature logic in separate modules. The settings tab can call `setGreetingEnabled` when its toggle changes.

```ts
import { Plugin } from 'obsidian';
import { registerCommands } from './commands';
import { readSettings } from './settings';

export default class JustWritePlugin extends Plugin {
	settings = readSettings(null);

	async onload() {
		this.settings = readSettings(await this.loadData());
		registerCommands(this);
	}

	async setGreetingEnabled(enabled: boolean) {
		const next = { ...this.settings, greetingEnabled: enabled };
		await this.saveData(next);
		this.settings = next;
	}
}
```

### Add a command

In `src/commands/index.ts`, use a stable ID so assigned hotkeys survive label changes. Read the current preference when the command runs. Use `editorCallback` for actions that require an active Markdown editor.

```ts
import { Notice } from 'obsidian';
import type JustWritePlugin from '../main';

export function registerCommands(plugin: JustWritePlugin) {
	plugin.addCommand({
		id: 'start-session',
		name: 'Start writing session',
		callback: () => {
			if (plugin.settings.greetingEnabled) new Notice('Welcome back');
		},
	});
}
```

### Persist settings

In `src/settings.ts`, define typed defaults and validate stored values. Preserve other keys when changing one preference. Save on explicit changes, so opening the plugin never writes defaults over an unreadable file. Surface load and save errors to the writer.

```ts
interface Settings {
	greetingEnabled: boolean;
}

const defaults: Settings = { greetingEnabled: true };

export function readSettings(value: unknown): Settings {
	if (value == null) return { ...defaults };
	if (typeof value !== 'object' || Array.isArray(value)) {
		throw new Error('Invalid plugin settings');
	}
	return {
		...value,
		greetingEnabled: 'greetingEnabled' in value && typeof value.greetingEnabled === 'boolean'
			? value.greetingEnabled
			: defaults.greetingEnabled,
	};
}
```

### Register listeners safely

Call a helper like this from `onload` for plugin-wide work. For a view, register with the view itself so closing it releases its subscriptions. Use the window that owns the UI. Add polling only when events cannot cover the change.

```ts
import type { Plugin } from 'obsidian';

export function registerRefresh(plugin: Plugin, owner: Window, refresh: () => void) {
	plugin.registerEvent(plugin.app.workspace.on('file-open', refresh));
	plugin.registerDomEvent(owner, 'resize', refresh);
	plugin.registerInterval(owner.setInterval(refresh, 1000));
}
```

Reload twice in the scratch vault. Check that each event triggers one callback, then disable the plugin and confirm the timer stops.
