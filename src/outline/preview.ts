import { Decoration, EditorView } from '@codemirror/view';
import type { Range } from '@codemirror/state';
import { noteLinks } from './link-text';
import type { Tree } from './tree';
import { TYPE } from './view';

export function renderDetails(el: HTMLElement, text: string) {
	let offset = 0;
	for (const link of noteLinks(text)) {
		el.appendText(text.slice(offset, link.from));
		el.createSpan({ cls: 'jw-note-link', text: link.label, attr: { 'data-jw-target': link.target } });
		offset = link.to;
	}
	el.appendText(text.slice(offset));
}

export const previewLinks = EditorView.decorations.of((editor) => {
	const { doc, selection } = editor.state;
	const marks: Range<Decoration>[] = [];
	for (const link of noteLinks(doc.toString())) {
		const { from, to, start, end, target } = link;
		const inside = selection.ranges.some((range) =>
			range.empty ? range.head >= from && range.head <= to : range.from < to && range.to > from,
		);
		const syntax = inside
			? Decoration.mark({
					class: 'cm-formatting-link jw-link-syntax',
					attributes: { 'data-jw-target': target },
				})
			: Decoration.replace({});
		marks.push(syntax.range(from, start));
		marks.push(
			Decoration.mark({ class: 'jw-note-link', attributes: { 'data-jw-target': target } }).range(
				start,
				end,
			),
		);
		marks.push(syntax.range(end, to));
	}
	return Decoration.set(marks, true);
});

export function hoverLinks(tree: Tree, root: HTMLElement) {
	const { view } = tree;
	tree.registerDomEvent(root, 'mouseover', (event) => {
		const targetEl =
			event.target instanceof Element ? event.target.closest<HTMLElement>('[data-jw-target]') : null;
		const linktext = targetEl?.dataset.jwTarget;
		if (!linktext || !targetEl || !view.file) return;
		if (event.relatedTarget instanceof Node && targetEl.contains(event.relatedTarget)) return;
		view.app.workspace.trigger('hover-link', {
			event,
			source: TYPE,
			hoverParent: view.leaf,
			targetEl,
			linktext,
			sourcePath: view.file.path,
		});
	});
}
