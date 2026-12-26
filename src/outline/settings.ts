import { Notice, PluginSettingTab, Setting } from 'obsidian';
import type JustWritePlugin from '../main';
import { defaults } from './model';

export function readSettings(raw: unknown) {
	if (raw != null && (typeof raw !== 'object' || Array.isArray(raw))) throw new Error('Invalid settings');
	const data = (raw ?? {}) as Record<string, unknown>;
	const levels = Array.isArray(data.levels)
		? data.levels.filter((s): s is string => typeof s === 'string' && !!s.trim())
		: [];
	return {
		...data,
		enabled: data.enabled !== false,
		sidebarCounts: data.sidebarCounts === true,
		levels: levels.length ? levels : defaults,
	};
}

export class OutlineSettings extends PluginSettingTab {
	private pending = Promise.resolve();
	constructor(private owner: JustWritePlugin) {
		super(owner.app, owner);
	}
	display() {
		const { containerEl: root, owner } = this;
		root.empty();
		const settings = owner.settings;
		const save = (patch: Partial<typeof settings>) => {
			this.pending = this.pending.then(async () => {
				const next = { ...owner.settings, ...patch };
				try {
					await owner.saveData(next);
				} catch {
					new Notice('Could not save plugin settings. Try again.');
					this.display();
					return;
				}
				owner.settings = next;
				owner.router.reset();
			});
			return this.pending;
		};
		new Setting(root)
			.setName('Outline')
			.setDesc('Open outline notes in the interactive view.')
			.addToggle((t) =>
				t.setValue(settings.enabled).onChange(async (value) => {
					await save({ enabled: value });
				}),
			);
		new Setting(root).setName('Show word counts in sidebar').addToggle((t) =>
			t.setValue(settings.sidebarCounts).onChange(async (value) => {
				await save({ sidebarCounts: value });
			}),
		);
		new Setting(root)
			.setName('Default levels')
			.setDesc('Separate level names with commas. Note properties take precedence.')
			.addText((t) =>
				t.setValue(settings.levels.join(', ')).onChange(async (value) => {
					const levels = value
						.split(',')
						.map((s) => s.trim())
						.filter(Boolean);
					await save({ levels: levels.length ? levels : defaults });
				}),
			);
	}
}
