import { canIndent } from './position';
import { Component, FuzzySuggestModal, Menu, setIcon, setTooltip, type TFile } from 'obsidian';
import { colors, type Item, type Change } from './model';
import type { Snapshot } from './source';
import type { OutlineView } from './view';
import { beginDrag } from './drag';
import { hoverLinks, renderDetails } from './preview';
import { inlineEdit } from './input';

export class Tree extends Component {
	private lines = new Map<number, HTMLElement>();

	private root: HTMLElement;
	constructor(
		readonly view: OutlineView,
		readonly data: Snapshot,
	) {
		super();
		this.root = view.contentEl.createDiv('jw-tree');
		hoverLinks(this, this.root);
	}
	private button(
		parent: HTMLElement,
		label: string,
		icon: string,
		run: (event: MouseEvent) => void,
		cls = '',
	) {
		const b = parent.createEl('button', {
			cls: 'clickable-icon jw-button ' + cls,
			attr: { 'aria-label': label },
		});
		if (icon) setIcon(b, icon);
		else b.setText(label);
		setTooltip(b, label);
		this.registerDomEvent(b, 'click', (e) => {
			e.stopPropagation();
			run(e);
		});
		return b;
	}
	draw() {
		const { view, data } = this;
		const { items, unsafe } = data.list;
		this.root.createEl('h2', { text: view.file?.basename });
		if (unsafe) {
			this.button(this.root, 'Edit unsupported formatting in Markdown', '', () => {
				void view.owner.router.markdown(view);
			});
		}
		if (!view.docked && !unsafe) {
			this.root.toggleClass('jw-empty', !items.length);
			this.gap(this.root, 0, true);
		}
		const branch = (node: HTMLElement, x: Item, tone: string) => {
			const row = node.createDiv('jw-item');
			const color = x.color && colors.includes(x.color) ? x.color : tone;
			row.setCssProps({ '--jw-tone': 'var(--color-' + color + ')' });
			this.line(row, x);
			if (!view.docked && !unsafe) this.gap(row, x.index, false);
			if (x.children.length && !view.closed.has(x.index)) {
				const group = row.createDiv('jw-children');
				x.children.forEach((child, i) =>
					branch(
						group,
						child,
						x.depth === 0 ? ['orange', 'green', 'blue', 'yellow'][i % 4]! : color,
					),
				);
			}
		};
		items.filter((x) => !x.parent).forEach((x) => branch(this.root, x, 'purple'));
	}
	private gap(parent: HTMLElement, index: number, before: boolean) {
		const gap = parent.createDiv('jw-gap');
		this.button(
			gap,
			'Insert item',
			'',
			() => {
				if (!before) this.view.closed.delete(index);
				void this.view.commit(
					this.data,
					index,
					{ kind: 'insert', value: 'Untitled', before },
					{ edit: true },
				);
			},
			'jw-insert',
		);
	}
	private line(parent: HTMLElement, x: Item) {
		const { view, data } = this;
		const i = x.index,
			dock = view.docked,
			entry = data.entries[i]!;
		const line = parent.createDiv('jw-line');
		line.dataset.index = String(i);
		line.tabIndex = 0;
		this.lines.set(i, line);
		const edit = (details = false, event?: MouseEvent) => {
			if (!data.list.unsafe) inlineEdit(this, line, x, details, event);
		};
		const open = (tab = false) => {
			void view.openItem(data, x, tab);
		};
		const activate = (e: MouseEvent) => {
			if (x.link && (dock || e.ctrlKey || e.metaKey))
				open(dock && (e.ctrlKey || e.metaKey || e.button === 1));
			else if (dock && x.children.length) toggle();
			else edit(false, e);
		};
		const toggle = () => {
			if (view.closed.has(i)) view.closed.delete(i);
			else view.closed.add(i);
			view.paint(i);
		};
		if (!dock && !data.list.unsafe) this.dragHandle(line, x);
		if (x.children.length) {
			const closed = view.closed.has(i);
			const fold = this.button(
				line,
				closed ? 'Expand' : 'Collapse',
				closed ? 'chevron-right' : 'chevron-down',
				toggle,
				'jw-fold',
			);
			fold.setAttribute('aria-expanded', String(!closed));
		}
		if (!dock) {
			const level = view.levels[x.depth];
			if (level) line.createSpan({ cls: 'jw-level', text: level });
		}
		const name = line.createSpan({ cls: 'jw-title', text: x.prefix + x.title || 'Untitled' });
		if (x.link) {
			line.addClass('jw-linked');
			name.dataset.jwTarget = x.target;
		}
		if (entry.duplicate) setTooltip(line.createSpan({ text: '↻', cls: 'jw-repeat' }), 'Repeated note');
		if (x.link && !entry.file) name.addClass('jw-missing');
		if (!dock || view.owner.settings.sidebarCounts) this.chip(line, x);
		if (!dock && !data.list.unsafe)
			this.toolbar(
				line,
				x,
				() => edit(true),
				() => open(),
			);
		const target = (e: MouseEvent) =>
			!(e.target instanceof Element && e.target.closest('button,.jw-field,.jw-suggest'));
		this.registerDomEvent(line, 'click', (e) => {
			if (target(e)) activate(e);
		});
		if (dock) {
			this.registerDomEvent(line, 'contextmenu', (e) => {
				if (target(e)) {
					e.preventDefault();
					edit(false, e);
				}
			});
			this.registerDomEvent(line, 'mousedown', (e) => {
				if (e.button === 1 && target(e)) e.preventDefault();
			});
			this.registerDomEvent(line, 'auxclick', (e) => {
				if (e.button === 1 && target(e) && x.link) {
					e.preventDefault();
					open(true);
				}
			});
		}
		if (x.details) {
			const hidden = view.hidden.has(i);
			this.button(
				line,
				hidden ? 'Show details' : 'Hide details',
				hidden ? 'message-square' : 'message-square-off',
				() => {
					if (hidden) view.hidden.delete(i);
					else view.hidden.add(i);
					view.paint(i);
				},
				'jw-detail-toggle',
			);
			if (!hidden) {
				const details = parent.createDiv({ cls: 'jw-details' });
				renderDetails(details, x.details);
				this.registerDomEvent(details, 'click', (e) => {
					const target = e.target instanceof HTMLElement ? e.target.dataset.jwTarget : undefined;
					if (target && (dock || e.ctrlKey || e.metaKey))
						void view.openTarget(target, dock && (e.ctrlKey || e.metaKey));
					else edit(true, e);
				});
			}
		}
		this.registerDomEvent(line, 'keydown', (e) => {
			if (e.target !== line) return;
			if (e.key === 'Enter' || e.key === 'F2') {
				e.preventDefault();
				if (e.key === 'Enter' && x.link && (dock || e.ctrlKey || e.metaKey) && !e.shiftKey)
					open(dock && (e.ctrlKey || e.metaKey));
				else edit(e.shiftKey);
			}
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault();
				const next = this.adjacent(i, e.key);
				if (next !== undefined) {
					this.focus(next);
					this.lines.get(next)?.scrollIntoView({ block: 'nearest' });
				}
			}
			if (
				x.children.length &&
				((e.key === 'ArrowRight' && view.closed.has(i)) ||
					(e.key === 'ArrowLeft' && !view.closed.has(i)))
			)
				toggle();
		});
	}
	adjacent(index: number, key: string) {
		const order = [...this.lines.keys()];
		return order[order.indexOf(index) + (key === 'ArrowDown' ? 1 : -1)];
	}
	focus(index: number, edit = false, details = false, column?: number) {
		const line = this.lines.get(index),
			item = this.data.list.items[index];
		if (!line || !item) return;
		line.focus({ preventScroll: true });
		if (edit || column !== undefined) line.scrollIntoView({ block: 'nearest' });
		if (edit) {
			inlineEdit(this, line, item, details, column);
		}
	}
	private chip(line: HTMLElement, x: Item) {
		const { file, own, total } = this.data.entries[x.index]!;
		if (!x.link && !total.words) return;
		const label =
			x.link && !file && !total.words
				? 'Planned'
				: total.words.toLocaleString() + (total.words === 1 ? ' word' : ' words');
		const b = this.button(
			line,
			(x.link && !file ? 'Planned · ' : '') + own.words + ' words in this note',
			x.link ? 'file-text' : '',
			(e) => {
				const menu = new Menu();
				for (const text of [
					total.characters + ' characters',
					total.words + ' words',
					total.sentences + ' sentences',
					own.words + ' words in this note',
				]) {
					menu.addItem((item) => item.setTitle(text).setDisabled(true));
				}
				menu.showAtMouseEvent(e);
			},
			'jw-chip',
		);
		if (!x.link) b.empty();
		b.createSpan({ text: label });
	}
	private toolbar(line: HTMLElement, x: Item, details: () => void, open: () => void) {
		const tools = line.createDiv('jw-tools');
		const send = (op: Change) => {
			void this.view.commit(this.data, x.index, op);
		};

		this.button(tools, 'Outdent', 'indent-decrease', () => send({ kind: 'outdent' })).disabled =
			!x.parent;
		this.button(tools, 'Indent', 'indent-increase', () => send({ kind: 'indent' })).disabled = !canIndent(
			this.data.list.items,
			x,
		);
		this.button(tools, x.details ? 'Edit details' : 'Add details', 'notebook-pen', details);
		this.button(tools, x.link ? 'Open note' : 'Create prose note', 'file-text', open);
		this.button(tools, 'Change color', 'palette', (e) => {
			const menu = new Menu();
			for (const color of [...colors, ''] as const) {
				const label = line.doc.createDocumentFragment();
				if (color)
					label
						.createSpan({ cls: 'jw-color-swatch' })
						.setCssProps({ '--jw-color': 'var(--color-' + color + ')' });
				label.appendText(color ? color.charAt(0).toUpperCase() + color.slice(1) : 'Reset color');
				menu.addItem((item) =>
					item
						.setTitle(label)
						.setChecked(x.color === color)
						.onClick(() => send({ kind: 'color', value: color })),
				);
			}
			menu.showAtMouseEvent(e);
		});
		if (x.link) {
			this.button(tools, 'Unlink note', 'unlink', () => send({ kind: 'unlink' }));
		} else {
			this.button(tools, 'Link a note', 'link', () => {
				const { app, file } = this.view;
				if (!file) return;
				const picker = new (class extends FuzzySuggestModal<TFile> {
					getItems() {
						return app.vault.getMarkdownFiles().filter((note) => note !== file);
					}
					getItemText(note: TFile) {
						return note.path;
					}
					onChooseItem(note: TFile) {
						const alias = x.title === note.basename ? undefined : x.title;
						const value = app.fileManager.generateMarkdownLink(note, file.path, '', alias);
						send({ kind: 'link', value });
					}
				})(app);
				picker.setPlaceholder('Link a note');
				picker.open();
			});
		}
		this.button(tools, 'Delete outline item', 'trash-2', () => send({ kind: 'delete' }));
	}
	private dragHandle(line: HTMLElement, x: Item) {
		const grip = this.button(line, 'Drag to move', 'grip-vertical', () => {}, 'jw-grip');
		this.registerDomEvent(grip, 'pointerdown', (e) => beginDrag(this, this.root, grip, x, e));
	}
}
