# Coding standards

## UI

- Start with a neighboring control or the closest native Obsidian surface. Reuse its components, spacing, typography, theme tokens and keyboard behavior. Scope new CSS to Just Write.
- Put routine actions beside the content they affect. Follow the surrounding save behavior. Reserve confirmation dialogs for decisions where the writer needs to understand a consequence.
- Compare the result with the reference in the development vault at a similar pane width. Check narrow panes, keyboard focus and light and dark themes. For interaction changes, complete an action through saving and reopening. Review each extra click, mode switch and save.
- Report the reference and what you verified. Identify any checks you could not run.

## Code and data

- Keep lifecycle registration in `src/main.ts`. Put feature code in focused modules and keep pure transformations independent of Obsidian. Test those transformations with Vitest in `tests/`.
- Use the public Editor API for active selections and edits so undo stays with Obsidian. Use vault and file manager APIs for persisted notes. Apply edits to the current content and preserve unrelated text, properties and links.
- Cover writes with a regression test where two edits start from the same view and both survive. Test unknown metadata and missing links without silently discarding content.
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
