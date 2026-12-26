import { MarkdownView, type TFile, type WorkspaceLeaf } from 'obsidian';
import { OutlineView, TYPE } from './view';
import type JustWritePlugin from '../main';
import { OutlineExplorer } from './explorer';
export class OutlineRouter {
	private plain = new WeakMap<WorkspaceLeaf, TFile>();
	private opening = new WeakSet<WorkspaceLeaf>();
	readonly explorer: OutlineExplorer;
	constructor(private owner: JustWritePlugin) {
		this.explorer = new OutlineExplorer(owner);
	}
	recognized(file: TFile) {
		return (
			this.owner.settings.enabled &&
			this.owner.app.metadataCache.getFileCache(file)?.frontmatter?.['just-write'] === 'outline'
		);
	}
	openOutline(leaf: WorkspaceLeaf) {
		this.plain.delete(leaf);
		this.route();
	}
	views() {
		return this.owner.app.workspace
			.getLeavesOfType(TYPE)
			.map((l) => l.view)
			.filter((v): v is OutlineView => v instanceof OutlineView);
	}
	changed(file: TFile) {
		this.owner.sources.invalidate(file);
		for (const view of this.views())
			if (view.file === file || view.data?.dependencies.has(file)) view.schedule();
	}
	async markdown(view: OutlineView) {
		if (!view.file) return;
		this.plain.set(view.leaf, view.file);
		await view.leaf.setViewState({ type: 'markdown', state: { file: view.file.path } });
	}
	route() {
		this.explorer.sync();
		if (!this.owner.settings.enabled) {
			for (const view of this.views()) void this.markdown(view);
			return;
		}
		for (const leaf of this.owner.app.workspace.getLeavesOfType('markdown')) {
			if (!(leaf.view instanceof MarkdownView) || this.opening.has(leaf)) continue;
			const file = leaf.view.file;
			if (!file || this.plain.get(leaf) === file) continue;
			this.plain.delete(leaf);
			if (!this.recognized(file)) continue;
			this.opening.add(leaf);
			void leaf
				.setViewState({ type: TYPE, state: { file: file.path } })
				.finally(() => this.opening.delete(leaf));
		}
	}
	reset() {
		this.plain = new WeakMap();
		this.route();
		this.views().forEach((v) => v.schedule());
	}
}
