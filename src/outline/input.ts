import { canIndent } from './position';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { history, historyKeymap, undoDepth, redoDepth, defaultKeymap } from '@codemirror/commands';
import { Component } from 'obsidian';
import { noteLinks, sourceOffset } from './link-text';
import { previewLinks } from './preview';
import type { Tree } from './tree';
import type { Item, Change } from './model';
import { suggestLinks } from './links';
import { caret } from './caret';
import { autoPairs, wrapSelection } from './pairs';

export function inlineEdit(
	tree: Tree,
	line: HTMLElement,
	item: Item,
	details: boolean,
	at?: MouseEvent | number,
) {
	const { view, data } = tree;
	if (view.editing || data.list.unsafe) return;
	const title = line.querySelector<HTMLElement>('.jw-title')!;
	const previous = details ? line.parentElement!.querySelector<HTMLElement>(':scope > .jw-details') : title;
	const old = details ? item.details : item.prefix + (item.link || item.title);
	const column = caret(previous, at, previous?.textContent?.length ?? old.length);
	const anchor = at === undefined ? old.length : sourceOffset(old, column);
	const fresh = !details && view.fresh === item && old === 'Untitled';
	view.fresh = undefined;
	view.editing = true;
	const session = tree.addChild(new Component());
	const field = line.doc.createElement('div');
	field.addClass('jw-field', details ? 'jw-details' : 'jw-title');
	if (previous) previous.replaceWith(field);
	else line.after(field);
	line.addClass('jw-editing');
	let typed = false,
		done = false;
	let suggestions: ReturnType<typeof suggestLinks> | undefined;
	const editor = new EditorView({
		parent: field,
		doc: old,
		selection: fresh ? { anchor: 0, head: old.length } : { anchor },
		extensions: [
			history(),
			autoPairs,
			keymap.of([...historyKeymap, ...defaultKeymap]),
			EditorView.lineWrapping,
			EditorView.contentAttributes.of({ 'aria-label': details ? 'Details' : 'Title' }),
			placeholder(details ? 'Add details' : 'Title'),
			previewLinks,
			EditorState.changeFilter.of((tr) => details || tr.newDoc.lines === 1),
			EditorView.updateListener.of((update) => {
				if (update.docChanged) {
					typed = true;
					field.dataset.undo = String(undoDepth(update.state) > 0);
					field.dataset.redo = String(redoDepth(update.state) > 0);
					if (update.state.selection.main.empty) suggestions?.update();
					else suggestions?.close();
				} else if (update.selectionSet) suggestions?.close();
			}),
		],
	});
	suggestions = suggestLinks(tree, editor, session);
	session.register(() => {
		done = true;
		editor.destroy();
	});
	const value = () => editor.state.doc.toString();
	const save = (): Change | undefined => {
		const text = value();
		if (text === old) return;
		return { kind: details ? 'details' : 'rename', value: text };
	};
	function release() {
		done = true;
		line.removeClass('jw-editing');
		if (previous) field.replaceWith(previous);
		else field.remove();
		view.finish();
		tree.removeChild(session);
	}
	async function finish(op?: Change, options: { edit?: boolean; details?: boolean } = {}) {
		if (done) return false;
		const draft = value();
		release();
		if (op)
			return view.commit(data, item.index, op, {
				...options,
				draft: draft === old ? undefined : draft,
				keepFresh: fresh && !typed && (op.kind === 'indent' || op.kind === 'outdent'),
			});
		if (options.details) view.startDetails(item.index);
		return true;
	}
	session.registerDomEvent(editor.contentDOM, 'blur', () => {
		if (!done) void finish(save());
	});
	const navigate = (e: MouseEvent) => {
		if (done || !(e.ctrlKey || e.metaKey || e.button === 1)) return;
		const node = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-jw-target]') : null;
		const link = node?.dataset.jwTarget ?? (!details ? noteLinks(value())[0]?.target : undefined);
		if (!link) return;
		e.preventDefault();
		e.stopPropagation();
		void finish(save()).then((saved) => {
			if (saved) void view.openTarget(link, view.docked || e.button === 1);
		});
	};
	session.registerDomEvent(field, 'mousedown', navigate, true);
	session.registerDomEvent(field, 'click', navigate, true);
	session.registerDomEvent(
		field,
		'keydown',
		(e) => {
			if (e.isComposing || done) return;
			if (suggestions?.keydown(e)) {
				e.stopPropagation();
				return;
			}
			const text = editor.state.doc.toString();
			const { from, to } = editor.state.selection.main;
			const consume = () => {
				e.preventDefault();
				e.stopPropagation();
			};
			if ((!e.ctrlKey && !e.metaKey && !e.altKey) || e.getModifierState('AltGraph')) {
				const wrap = wrapSelection(editor.state.selection.main, e.key);
				if (wrap) {
					consume();
					editor.dispatch(wrap);
					return;
				}
			}
			if (
				(e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
				!e.shiftKey &&
				!e.altKey &&
				!e.ctrlKey &&
				!e.metaKey
			) {
				if (
					details &&
					(e.key === 'ArrowUp' ? text.slice(0, from).includes('\n') : text.slice(to).includes('\n'))
				)
					return;
				consume();
				const next = tree.adjacent(item.index, e.key);
				if (next !== undefined)
					void finish(save()).then((saved) => {
						if (saved) view.navigate(next, from);
					});
			} else if (e.key === 'Escape') {
				consume();
				void finish(fresh && (!typed || !value()) ? { kind: 'delete' } : undefined);
				line.focus({ preventScroll: true });
			} else if (e.key === 'Enter' && e.shiftKey && !details) {
				consume();
				void finish(save(), { details: true });
			} else if (e.key === 'Enter' && !e.shiftKey) {
				consume();
				const link = noteLinks(text).find((l) => l.from < from && from < l.to);
				const head = text.slice(0, link?.to ?? from);
				const split = details || head === old ? undefined : head;
				const tail = details ? '' : text.slice(link?.to ?? to).trim();
				view.closed.delete(item.index);
				void finish(
					{ kind: 'insert', value: tail || 'Untitled', split, details: details ? text : undefined },
					{ edit: true },
				);
			} else if (e.key === 'Tab') {
				consume();

				if (e.shiftKey ? !item.parent : !canIndent(data.list.items, item)) return;
				void finish({ kind: e.shiftKey ? 'outdent' : 'indent', edit: save() }, { edit: true });
			}
		},
		true,
	);
	editor.focus();
}
