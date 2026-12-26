import type { Item } from './model';

// Intern branch signatures bottom-up so duplicate titles can travel with their children.
function branches(items: Item[], ids: Map<string, number>) {
	const result: number[] = [];
	for (let i = items.length - 1; i >= 0; i--) {
		const item = items[i]!;
		const key = JSON.stringify([
			item.prefix,
			item.target,
			item.title,
			item.details,
			item.suffix,
			item.children.map((child) => result[child.index]),
		]);
		if (!ids.has(key)) ids.set(key, ids.size);
		result[i] = ids.get(key)!;
	}
	return result;
}

export function remap(previous: Item[], next: Item[], state: Set<number>, initial = false) {
	const ids = new Map<string, number>();
	const used = new Set<number>();
	const matches = new Map<number, number>();
	function match(keys: (number | string)[], incoming: (number | string)[]) {
		const groups = new Map<number | string, number[]>();
		for (let i = keys.length - 1; i >= 0; i--) {
			if (used.has(i)) continue;
			const key = keys[i]!;
			if (!groups.has(key)) groups.set(key, []);
			groups.get(key)!.push(i);
		}
		incoming.forEach((key, i) => {
			if (matches.has(i)) return;
			const prior = groups.get(key)?.pop();
			if (prior === undefined) return;
			matches.set(i, prior);
			used.add(prior);
		});
	}
	match(branches(previous, ids), branches(next, ids));
	const name = (item: Item) => JSON.stringify([item.target, item.title]);
	match(previous.map(name), next.map(name));
	const result = new Set<number>();
	for (const item of next) {
		let prior = matches.get(item.index);
		// A rename can leave only the position unchanged.
		if (
			prior === undefined &&
			previous.length === next.length &&
			!used.has(item.index) &&
			previous[item.index]?.depth === item.depth
		)
			prior = item.index;
		if (prior === undefined ? initial : state.has(prior)) result.add(item.index);
	}
	return result;
}
