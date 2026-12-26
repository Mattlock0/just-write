import { ancestorAt, dropPosition } from './position';
import { Component, setIcon } from 'obsidian';
import type { Tree } from './tree';
import type { Item } from './model';

// Pointer capture leaves Tab available while the handle is held.
export function beginDrag(tree: Tree, root: HTMLElement, grip: HTMLElement, item: Item, event: PointerEvent) {
	if (event.button !== 0 || tree.view.editing) return;
	event.preventDefault();
	const doc = grip.doc;
	const gesture = tree.addChild(new Component());
	const items = tree.data.list.items;
	const levels = tree.view.levels;
	let target = item,
		after = false,
		offset = 0,
		moved = false,
		x = event.clientX,
		y = event.clientY;
	let marker: HTMLElement | undefined;
	let drop: { before: number; depth: number } | undefined;
	const ghost = doc.body.createDiv('jw-drag-preview');
	const arrow = ghost.createSpan();
	const label = ghost.createSpan();
	ghost.hide();
	function preview() {
		marker?.removeClass('jw-over', 'jw-after');
		const site = dropPosition(items, item, target, after, offset);
		drop = site;
		if (!site) {
			ghost.hide();
			return;
		}
		const { depth, before } = site;
		const icon = depth === target.depth ? '' : depth > target.depth ? 'arrow-right' : 'arrow-left';
		if (arrow.dataset.icon !== icon) {
			arrow.dataset.icon = icon;
			arrow.empty();
			if (icon) setIcon(arrow, icon);
		}
		label.setText((levels[depth] ?? 'Level ' + (depth + 1)) + ' · ' + item.title);
		ghost.setCssProps({ '--jw-x': x + 14 + 'px', '--jw-y': y + 12 + 'px' });
		ghost.show();
		const anchor = ancestorAt(target, depth);
		marker =
			root.querySelector<HTMLElement>('.jw-line[data-index="' + anchor.index + '"]')?.parentElement ??
			undefined;
		marker?.addClass('jw-over');
		marker?.toggleClass('jw-after', before > anchor.index);
	}
	const end = (commit = false) => {
		const site = drop;
		tree.removeChild(gesture);
		if (
			commit &&
			moved &&
			site &&
			(site.depth !== item.depth || (site.before !== item.index && site.before !== item.end))
		) {
			void tree.view.commit(tree.data, item.index, { kind: 'move', ...site });
		}
	};
	gesture.register(() => {
		ghost.remove();
		root.removeClass('jw-moving');
		marker?.removeClass('jw-over', 'jw-after');
		if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
	});
	if (event.isTrusted) grip.setPointerCapture(event.pointerId);
	gesture.registerDomEvent(
		doc,
		'pointermove',
		(e) => {
			if (e.pointerId !== event.pointerId) return;
			x = e.clientX;
			y = e.clientY;
			if (!moved && Math.hypot(x - event.clientX, y - event.clientY) < 4) return;
			moved = true;
			root.addClass('jw-moving');
			const area = tree.view.contentEl,
				rect = area.getBoundingClientRect();
			if (y < rect.top + 24) area.scrollTop -= 16;
			if (y > rect.bottom - 24) area.scrollTop += 16;
			const box = doc.elementFromPoint(x, y)?.closest<HTMLElement>('.jw-item');
			const line = box?.querySelector<HTMLElement>('.jw-line');
			const hovered = line && items[Number(line.dataset.index)];
			if (!line || !hovered || !root.contains(line)) {
				marker?.removeClass('jw-over', 'jw-after');
				drop = undefined;
				ghost.hide();
				return;
			}
			target = hovered;
			const bounds = line.getBoundingClientRect();
			after = y > bounds.top + bounds.height / 2;
			preview();
		},
		true,
	);
	gesture.registerDomEvent(
		doc,
		'keydown',
		(e) => {
			if (e.key !== 'Tab' && e.key !== 'Escape') return;
			e.preventDefault();
			e.stopImmediatePropagation();
			if (e.key === 'Escape') {
				end();
				return;
			}
			moved = true;
			root.addClass('jw-moving');
			const delta = e.shiftKey ? -1 : 1;
			const position = dropPosition(items, item, target, after, offset + delta);
			if (position) offset = position.depth - target.depth;
			preview();
		},
		true,
	);
	gesture.registerDomEvent(
		doc,
		'pointerup',
		(e) => {
			if (e.pointerId === event.pointerId) end(true);
		},
		true,
	);
	gesture.registerDomEvent(doc, 'pointercancel', () => end(), true);
	gesture.registerDomEvent(grip.win, 'blur', () => end());
}
