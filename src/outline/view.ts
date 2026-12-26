import { recoverDraft } from './recovery';
import { remap } from './occurrences';
import {
	EditableFileView,
	Menu,
	Notice,
	Scope,
	TFile,
	WorkspaceLeaf,
	debounce,
	normalizePath,
	parseLinktext,
	parseFrontMatterAliases,
} from 'obsidian';
import type JustWritePlugin from '../main';
import { type Change, type Item } from './model';
import { pathOf, type Snapshot } from './source';
import { Tree } from './tree';
import type { Direction } from './history';

export const TYPE = 'just-write-outline';
export class OutlineView extends EditableFileView {
	data?: Snapshot;
	private tree?: Tree;
	private revision = 0;
	private busy = 0;
	private sidebar = false;
	private stale = false;
	closed = new Set<number>();
	hidden = new Set<number>();
	editing = false;
	fresh?: Item;
	schedule = debounce(
		() => {
			void this.refresh();
		},
		110,
		true,
	);

	constructor(
		leaf: WorkspaceLeaf,
		readonly owner: JustWritePlugin,
	) {
		super(leaf);
		this.icon = 'list-tree';
		this.scope = new Scope(this.app.scope);
		const handle = (event: KeyboardEvent) => {
			if (
				event.defaultPrevented ||
				event.isComposing ||
				event.altKey ||
				!(event.ctrlKey || event.metaKey)
			)
				return;
			const key = event.key.toLowerCase();
			if (key !== 'z' && key !== 'y') return;
			const direction = key === 'y' || event.shiftKey ? 'redo' : 'undo';
			const target = event.target;
			const field = target instanceof Element ? target.closest<HTMLElement>('.jw-field') : null;
			if (field?.dataset[direction] === 'true') return;
			if (!this.data || !this.file || !owner.sources.has(this.file, direction)) return;
			event.preventDefault();
			event.stopPropagation();
			this.restore(direction);
			return false;
		};
		this.scope.register(['Mod'], 'z', handle);
		this.scope.register(['Mod', 'Shift'], 'z', handle);
		this.scope.register(['Mod'], 'y', handle);
		this.registerDomEvent(this.contentEl, 'keydown', handle, true);
		this.register(() => this.schedule.cancel());
		this.addAction('file-text', 'Open as Markdown', () => {
			void owner.router.markdown(this);
		});
	}
	getViewType() {
		return TYPE;
	}
	aliases(file: TFile) {
		return parseFrontMatterAliases(this.app.metadataCache.getFileCache(file)?.frontmatter ?? null) ?? [];
	}
	get levels() {
		return this.data?.levels ?? this.owner.settings.levels;
	}
	get docked() {
		const root = this.leaf.getRoot(),
			ws = this.app.workspace;
		return root === ws.leftSplit || root === ws.rightSplit;
	}
	layout() {
		if (this.docked !== this.sidebar) this.schedule();
	}
	async onLoadFile(file: TFile) {
		await super.onLoadFile(file);
		this.closed.clear();
		this.hidden.clear();
		this.contentEl.addClass('jw-outline');
		await this.refresh();
	}
	async onUnloadFile(file: TFile) {
		this.revision++;
		this.schedule.cancel();
		if (this.tree) this.removeChild(this.tree);
		this.tree = undefined;
		this.data = undefined;
		this.editing = false;
		this.contentEl.empty();
		await super.onUnloadFile(file);
	}
	onPaneMenu(menu: Menu, source: string) {
		super.onPaneMenu(menu, source);
		const action = (label: string, fn: () => void) => menu.addItem((i) => i.setTitle(label).onClick(fn));
		action('Open as Markdown', () => {
			void this.owner.router.markdown(this);
		});
		for (const direction of ['undo', 'redo'] as const) {
			if (this.file && this.owner.sources.has(this.file, direction))
				action(direction === 'undo' ? 'Undo' : 'Redo', () => this.restore(direction));
		}
		if (!this.docked)
			action('Open in left sidebar', () => {
				void this.dock();
			});
		const levels = this.levels;
		const expand = (limit: number) => {
			this.closed = new Set(
				this.data?.list.items
					.filter((x) => x.depth >= limit && x.children.length)
					.map((x) => x.index),
			);
			this.paint();
		};
		action('Expand all', () => expand(Infinity));
		action('Collapse all', () => expand(0));
		levels.forEach((level, i) => action('Expand to ' + level, () => expand(i)));
		action('Show all details', () => {
			this.hidden.clear();
			this.paint();
		});
		action('Hide all details', () => {
			this.hidden = new Set(this.data?.list.items.map((x) => x.index));
			this.paint();
		});
	}
	private async dock() {
		const leaf = this.app.workspace.getLeftLeaf(true);
		if (!leaf || !this.file) return;
		await leaf.setViewState({ type: TYPE, state: { file: this.file.path } });
		await this.app.workspace.revealLeaf(leaf);
	}
	async refresh(focus?: number, edit = false, fresh = false) {
		const file = this.file;
		if (!file) return;
		if (this.editing || this.busy) {
			this.stale = true;
			return;
		}
		const version = ++this.revision;
		try {
			const next = await this.owner.sources.snapshot(file);
			if (version !== this.revision || file !== this.file) return;
			if (this.editing || this.busy) {
				this.stale = true;
				return;
			}
			if (!next || !this.owner.settings.enabled) {
				await this.owner.router.markdown(this);
				return;
			}
			if (this.data?.list.source !== next.list.source) {
				const prior = this.data?.list.items ?? [];
				this.closed = remap(prior, next.list.items, this.closed);
				this.hidden = remap(prior, next.list.items, this.hidden, this.docked);
			}
			this.data = next;
			this.fresh = fresh && focus !== undefined ? next.list.items[focus] : undefined;
			this.stale = false;
			this.paint(focus, edit);
		} catch {
			if (version === this.revision)
				new Notice('Could not read the outline. Open as Markdown to review it.');
		}
	}
	finish() {
		this.editing = false;
		if (this.stale) this.schedule();
	}
	paint(focus?: number, edit = false) {
		if (!this.data || this.editing) return;
		const el = this.contentEl,
			scroll = el.scrollTop;
		const active = el.doc.activeElement?.closest<HTMLElement>('.jw-line');
		if (focus === undefined && active && el.contains(active)) focus = Number(active.dataset.index);
		if (this.tree) this.removeChild(this.tree);
		el.empty();
		if (this.sidebar !== this.docked) {
			this.hidden = new Set(this.docked ? this.data.list.items.map((x) => x.index) : []);
		}
		this.sidebar = this.docked;
		el.toggleClass('jw-sidebar', this.sidebar);
		this.tree = this.addChild(new Tree(this, this.data));
		this.tree.draw();
		el.scrollTop = scroll;
		if (focus !== undefined) this.tree.focus(focus, edit);
	}
	startDetails(index: number) {
		this.hidden.delete(index);
		this.tree?.focus(index, true, true);
	}
	navigate(index: number, column: number) {
		this.tree?.focus(index, true, false, column);
	}
	private restore(direction: Direction) {
		if (!this.data) return;
		this.contentEl.querySelector<HTMLElement>('.jw-field .cm-content')?.blur();
		void this.commit(this.data, 0, direction);
	}
	async commit(
		data: Snapshot,
		index: number,
		op: Change | Direction,
		options: { edit?: boolean; details?: boolean; keepFresh?: boolean; draft?: string } = {},
	) {
		const file = this.file;
		if (!file) return false;
		const { edit = false, details = false, keepFresh = false, draft } = options;
		this.busy++;
		this.revision++;
		let focus: number | undefined;
		try {
			focus = await this.owner.sources.write(file, data.list, index, op);
			this.owner.router.changed(file);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Could not update the outline.';
			if (draft !== undefined) recoverDraft(this, file, draft, message);
			else new Notice(message);
		} finally {
			this.busy--;
		}
		if (file === this.file) {
			this.schedule.cancel();
			await this.refresh(
				focus,
				edit && focus !== undefined,
				keepFresh || (typeof op === 'object' && op.kind === 'insert' && op.value === 'Untitled'),
			);
			if (details && focus !== undefined) this.startDetails(focus);
		}
		return focus !== undefined;
	}
	async openItem(data: Snapshot, item: Item, newTab: boolean) {
		const source = this.file;
		if (!source) return;
		const { fileManager, vault } = this.app;
		try {
			let path = pathOf(item);
			if (!item.link) {
				const name = item.title.trim();
				if (!name || /[\\/:*?"<>|#^[\]]/.test(name)) {
					new Notice('Choose a valid note name first.');
					return;
				}
				const folder = fileManager.getNewFileParent(source.path);
				const dest = normalizePath(folder.path + '/' + name + '.md');
				if (vault.getAbstractFileByPath(dest)) {
					new Notice('A note with this name exists. Use the link button to select it.');
					return;
				}
				const note = await vault.create(dest, '');
				path = note.path;
				await this.commit(data, item.index, {
					kind: 'link',
					value: fileManager.generateMarkdownLink(note, source.path),
				});
			}
			if (!path) return;
			await this.openTarget(path + parseLinktext(item.target).subpath, newTab);
		} catch {
			new Notice('Could not open the prose note. Check its link in Markdown.');
		}
	}
	async openTarget(linktext: string, newTab: boolean) {
		const source = this.file;
		if (!source) return;
		const { workspace } = this.app;
		try {
			const leaf = newTab
				? workspace.getLeaf('tab')
				: this.docked
					? (workspace.getMostRecentLeaf(workspace.rootSplit) ?? workspace.getLeaf('tab'))
					: this.leaf;
			workspace.setActiveLeaf(leaf);
			await workspace.openLinkText(linktext, source.path, false);
		} catch {
			new Notice('Could not open the prose note. Check its link in Markdown.');
		}
	}
}
