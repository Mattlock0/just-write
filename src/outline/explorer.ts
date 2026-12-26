import { Component, Keymap, TFile, TFolder, WorkspaceLeaf, MarkdownView } from 'obsidian';
import { createOutline } from './create';
import type JustWritePlugin from '../main';
import { TYPE } from './view';

// Obsidian exposes the explorer leaf but no public per-file decoration hook.
// Keep the DOM dependency local and only observe mounted explorer rows.
export class OutlineExplorer extends Component {
	private explorers = new Map<WorkspaceLeaf, Component>();
	constructor(private owner: JustWritePlugin) {
		super();
	}
	private actions = new Map<MarkdownView, HTMLElement>();
	onload() {
		this.register(() => {
			for (const el of this.actions.values()) el.remove();
			this.actions.clear();
		});
		this.registerEvent(
			this.owner.app.workspace.on('file-menu', (menu, file, source, leaf) => {
				if (!this.owner.settings.enabled) return;
				if (file instanceof TFolder && source.startsWith('file-explorer')) {
					const title = createFragment();
					const label = title.createSpan({ text: 'New outline' });
					menu.addItem((item) =>
						item
							.setSection('action-primary')
							.setTitle(title)
							.setIcon('list-tree')
							.onClick(() => createOutline(this.owner.app, this.owner.settings.levels, file)),
					);
					// Other community plugins can also append entries to the primary section.
					queueMicrotask(() => {
						const row = label.closest('.menu-item');
						const base = row?.parentElement
							?.querySelector('.menu-item[data-section="action-primary"] .lucide-layout-list')
							?.closest('.menu-item');
						if (row && base && base.nextElementSibling !== row) base.after(row);
					});
				} else if (
					file instanceof TFile &&
					this.owner.router.recognized(file) &&
					leaf?.view instanceof MarkdownView
				) {
					menu.addItem((item) =>
						item
							.setTitle('Open as outline')
							.setIcon('list-tree')
							.onClick(() => this.owner.router.openOutline(leaf)),
					);
				}
			}),
		);
	}
	sync() {
		const active = new Set<MarkdownView>();
		for (const leaf of this.owner.app.workspace.getLeavesOfType('markdown')) {
			const view = leaf.view;
			if (!(view instanceof MarkdownView) || !view.file || !this.owner.router.recognized(view.file))
				continue;
			active.add(view);
			if (!this.actions.has(view))
				this.actions.set(
					view,
					view.addAction('list-tree', 'Open as outline', () => this.owner.router.openOutline(leaf)),
				);
		}
		for (const [view, el] of this.actions)
			if (!active.has(view)) {
				el.remove();
				this.actions.delete(view);
			}
		const leaves = this.owner.app.workspace.getLeavesOfType('file-explorer');
		for (const [leaf, component] of this.explorers) {
			if (!leaves.includes(leaf)) {
				this.removeChild(component);
				this.explorers.delete(leaf);
			}
		}
		for (const leaf of leaves) {
			if (leaf.isDeferred) continue;
			const root = leaf.view.containerEl;
			if (!this.explorers.has(leaf)) {
				const component = this.addChild(new Component());
				this.explorers.set(leaf, component);
				const observer = new MutationObserver(() => this.decorate(root));
				observer.observe(root, {
					childList: true,
					subtree: true,
					attributes: true,
					attributeFilter: ['data-path'],
				});
				component.register(() => {
					observer.disconnect();
					root.querySelectorAll('.jw-outline-tag').forEach((el) => el.remove());
				});
				component.registerDomEvent(root, 'click', (e) => this.open(e), true);
				component.registerDomEvent(root, 'auxclick', (e) => this.open(e), true);
			}
			this.decorate(root);
		}
	}
	private outline(row: HTMLElement) {
		const file = this.owner.app.vault.getAbstractFileByPath(row.dataset.path ?? '');
		return file instanceof TFile && this.owner.router.recognized(file) ? file : null;
	}
	private decorate(root: HTMLElement) {
		root.querySelectorAll<HTMLElement>('.nav-file-title[data-path]').forEach((row) => {
			const tag = row.querySelector('.jw-outline-tag');
			if (!this.outline(row)) tag?.remove();
			else if (!tag) row.createSpan({ cls: 'nav-file-tag jw-outline-tag', text: 'OUTLINE' });
		});
	}
	private open(e: MouseEvent) {
		if (e.defaultPrevented || e.button > 1 || e.altKey || !(e.target instanceof Element)) return;
		if (e.target.closest('input,button,[contenteditable=true]')) return;
		const row = e.target.closest<HTMLElement>('.nav-file-title[data-path]');
		const file = row && this.outline(row);
		if (!file) return;
		const mode = Keymap.isModEvent(e);
		if (e.shiftKey && !mode) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		const workspace = this.owner.app.workspace;
		const leaf = workspace.getLeaf(e.button === 1 ? 'tab' : mode);
		void leaf
			.setViewState({ type: TYPE, state: { file: file.path }, active: true })
			.then(() => workspace.revealLeaf(leaf));
	}
}
