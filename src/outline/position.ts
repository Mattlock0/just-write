import type { Item } from './model';
export function canIndent(items: Item[], item: Item) {
	return (items[item.index - 1]?.depth ?? -1) >= item.depth;
}
export function ancestorAt(item: Item, depth: number) {
	while (item.parent && item.depth > depth) item = item.parent;
	return item;
}
export function dropPosition(items: Item[], source: Item, target: Item, after: boolean, offset: number) {
	if (target.index > source.index && target.index < source.end) return;
	let before = after ? target.end : target.index;
	const prev = items[(before === source.end ? source.index : before) - 1];
	const depth = Math.max(0, Math.min(target.depth + offset, (prev?.depth ?? -1) + 1));
	// Outdenting must not turn the rest of the target's siblings into children.
	if (depth < target.depth) {
		before = ancestorAt(target, depth).end;
	}
	return { before, depth };
}
