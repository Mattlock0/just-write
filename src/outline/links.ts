import type { TFile } from 'obsidian';
import type { Tree } from './tree';
import type { EditorView } from '@codemirror/view';
import type { Component } from 'obsidian';
import { noteLinks } from './link-text';

export function wikiQuery(value: string, caret: number) {
	const before = value.slice(0, caret);
	const start = before.lastIndexOf('[[');
	if (start < 0) return null;
	const term = before.slice(start + 2);
	return /[\]\n|#]/.test(term) || term.includes('[') ? null : { start, term: term.toLowerCase() };
}

export function completeLink(value: string, start: number, end: number, path: string, alias = '') {
	const existing = noteLinks(value).find((link) => link.from === start);
	const suffix = existing ? (value.slice(end, existing.to - 2).match(/[|#].*$/)?.[0] ?? '') : '';
	const to = existing?.to ?? (value.slice(end).startsWith(']]') ? end + 2 : end);
	return {
		from: start,
		to,
		insert: '[[' + path + suffix + (alias && !suffix.includes('|') ? '|' + alias : '') + ']]',
	};
}

interface Candidate {
	file: TFile;
	alias: string;
	name: string;
	search: string;
}
export function linkMatches(files: Candidate[], term: string) {
	const first: Candidate[] = [],
		rest: Candidate[] = [];
	for (const entry of files) {
		if (entry.name.startsWith(term)) first.push(entry);
		else if (rest.length < 12 && entry.search.includes(term)) rest.push(entry);
		if (first.length === 12) break;
	}
	return first.concat(rest.slice(0, 12 - first.length));
}
export function suggestLinks(tree: Tree, editor: EditorView, owner: Component) {
	const { app, file } = tree.view;
	const input = editor.dom.parentElement!;
	const menu = input.createDiv('suggestion-container jw-suggest');
	menu.setAttribute('role', 'listbox');
	menu.hide();
	let files: Candidate[] | undefined;
	let results: Candidate[] = [];
	let timer: number | undefined;
	const win = input.win;
	function cancel() {
		win.clearTimeout(timer);
		timer = undefined;
	}
	let selected = 0;
	const close = () => {
		cancel();
		menu.hide();
		results = [];
	};
	function choose(index: number) {
		const target = results[index],
			end = editor.state.selection.main.head;
		const value = editor.state.doc.toString();
		const query = wikiQuery(value, end);
		if (!target || !query || !file) return;
		const link = app.metadataCache.fileToLinktext(target.file, file.path, true);
		const changes = completeLink(value, query.start, end, link, target.alias);
		close();
		editor.dispatch({
			changes,
			selection: { anchor: query.start + changes.insert.length },
			userEvent: 'input.complete',
		});
		editor.focus();
	}
	function select(i: number) {
		selected = i;
		Array.from(menu.children).forEach((node, j) => node.toggleClass('is-selected', i === j));
		menu.children[i]?.scrollIntoView({ block: 'nearest' });
	}
	function update() {
		close();
		if (!wikiQuery(editor.state.doc.toString(), editor.state.selection.main.head)) return;
		timer = win.setTimeout(search, 75);
	}
	function search() {
		cancel();
		const query = wikiQuery(editor.state.doc.toString(), editor.state.selection.main.head);
		if (!query) {
			close();
			return;
		}
		files ??= app.vault
			.getMarkdownFiles()
			.filter((f) => f !== file)
			.flatMap((file) =>
				['', ...tree.view.aliases(file)].map((alias) => ({
					file,
					alias,
					name: (alias || file.basename).toLowerCase(),
					search: (alias || file.path).toLowerCase(),
				})),
			)
			.sort((a, b) => a.name.localeCompare(b.name));
		results = linkMatches(files, query.term);
		if (!results.length) {
			close();
			return;
		}
		menu.empty();
		results.forEach(({ file: f, alias }, i) => {
			const row = menu.createDiv({
				cls: 'suggestion-item',
				attr: { role: 'option', 'data-index': String(i) },
			});
			row.createDiv({ text: alias ? alias + ' → ' + f.basename : f.basename });
			if (f.parent && !f.parent.isRoot())
				row.createDiv({ cls: 'suggestion-note', text: f.parent.path });
		});
		menu.show();
		select(0);
	}
	owner.registerDomEvent(menu, 'mousedown', (e) => {
		e.preventDefault();
		const row = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-index]') : null;
		if (row && menu.contains(row)) choose(Number(row.dataset.index));
	});
	owner.register(() => {
		cancel();
		menu.remove();
	});
	return {
		update,
		close,
		keydown(event: KeyboardEvent) {
			const key = event.key;
			if (timer !== undefined && ['Escape', 'Enter', 'Tab', 'ArrowDown', 'ArrowUp'].includes(key))
				search();
			if (!results.length) return false;
			if (key === 'Escape') close();
			else if (key === 'Enter' || key === 'Tab') choose(selected);
			else if (key === 'ArrowDown' || key === 'ArrowUp')
				select((selected + results.length + (key === 'ArrowDown' ? 1 : -1)) % results.length);
			else return false;
			event.preventDefault();
			return true;
		},
	};
}
