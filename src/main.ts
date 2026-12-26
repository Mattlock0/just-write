import { MarkdownView, Plugin, TFile, debounce, Notice } from 'obsidian';
import { OutlineView, TYPE } from './outline/view';
import { Sources } from './outline/source';
import { OutlineSettings, readSettings } from './outline/settings';
import { createOutline } from './outline/create';
import { OutlineRouter } from './outline/router';

export default class JustWritePlugin extends Plugin {
	settings = readSettings(null);
	sources = new Sources(this.app);
	readonly router = new OutlineRouter(this);

	async onload() {
		try {
			this.settings = readSettings(await this.loadData());
		} catch {
			new Notice('Could not load plugin settings. Reload the plugin to try again.');
			return;
		}
		this.registerView(TYPE, (leaf) => new OutlineView(leaf, this));
		this.registerHoverLinkSource(TYPE, { display: this.manifest.name, defaultMod: true });
		this.addChild(this.router.explorer);
		this.addSettingTab(new OutlineSettings(this));
		const { workspace, vault, metadataCache } = this.app;
		const route = debounce(() => this.router.route(), 80, true);
		this.register(() => route.cancel());
		workspace.onLayoutReady(() => this.router.route());
		this.registerEvent(
			workspace.on('layout-change', () => {
				route();
				this.router.views().forEach((v) => v.layout());
			}),
		);
		this.registerEvent(workspace.on('active-leaf-change', () => route()));
		this.registerEvent(workspace.on('file-open', () => route()));
		this.registerEvent(
			workspace.on('editor-change', (_, info) => {
				if (info.file) this.router.changed(info.file);
			}),
		);
		this.registerEvent(
			metadataCache.on('changed', (file) => {
				this.router.changed(file);
				route();
			}),
		);
		this.registerEvent(
			vault.on('modify', (file) => {
				if (file instanceof TFile) this.router.changed(file);
			}),
		);
		const reload = () => {
			this.sources.invalidate();
			this.router.views().forEach((v) => v.schedule());
		};
		this.registerEvent(vault.on('rename', reload));
		this.registerEvent(vault.on('create', reload));
		this.registerEvent(vault.on('delete', reload));
		this.addCommand({
			id: 'create-outline',
			name: 'Create outline',
			checkCallback: (checking) => {
				if (!this.settings.enabled) return false;
				if (!checking) void createOutline(this.app, this.settings.levels);
				return true;
			},
		});
		this.addCommand({
			id: 'open-outline',
			name: 'Open as outline',
			checkCallback: (checking) => {
				const view = workspace.getActiveViewOfType(MarkdownView);
				if (!view?.file || !this.router.recognized(view.file)) return false;
				if (!checking) this.router.openOutline(view.leaf);
				return true;
			},
		});
		this.addCommand({
			id: 'outline-markdown',
			name: 'Open as Markdown',
			checkCallback: (checking) => {
				const view = workspace.getActiveViewOfType(OutlineView);
				if (!view) return false;
				if (!checking) void this.router.markdown(view);
				return true;
			},
		});
	}
	onunload() {
		for (const view of this.router.views()) void this.router.markdown(view);
	}
}
