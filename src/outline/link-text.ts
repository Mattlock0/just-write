// Keep source offsets so a click on a rendered alias lands in its visible name.
export function noteLinks(text: string) {
	const links = [];
	for (const match of text.matchAll(/!?\[\[([^[\]\n]+)\]\]|!?\[([^[\]\n]+)\]\(([^)\n]+)\)/g)) {
		const raw = match[0],
			from = match.index,
			to = from + raw.length;
		if (raw.startsWith('!') || text[from - 1] === '\\') continue;
		const [wikiTarget, alias] = match[1]?.split('|') ?? [];
		let target = wikiTarget ?? match[3] ?? '';
		if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
		if (!wikiTarget) {
			try {
				target = decodeURIComponent(target);
			} catch {
				continue;
			}
		}
		const label = alias || match[2] || target;
		const start = from + (wikiTarget ? (alias ? wikiTarget.length + 3 : 2) : 1);
		links.push({ from, to, target, label, start, end: start + label.length });
	}
	return links;
}

export function sourceOffset(text: string, column: number) {
	let remaining = column,
		offset = 0;
	for (const link of noteLinks(text)) {
		const plain = link.from - offset;
		if (remaining <= plain) return offset + remaining;
		remaining -= plain;
		if (remaining < link.label.length) return link.start + remaining;
		remaining -= link.label.length;
		offset = link.to;
	}
	return Math.min(text.length, offset + remaining);
}
