export function caret(node: Element | null, at: MouseEvent | number | undefined, length: number) {
	if (typeof at === 'number') return Math.min(at, length);
	if (!node || !at) return length;
	const doc = node.ownerDocument;
	const pos = doc.caretPositionFromPoint?.(at.clientX, at.clientY);
	if (pos && node.contains(pos.offsetNode)) {
		const prefix = doc.createRange();
		prefix.selectNodeContents(node);
		prefix.setEnd(pos.offsetNode, pos.offset);
		return Math.min(prefix.toString().length, length);
	}
	// Older embedded browsers lack caretPositionFromPoint. Measure the plain text
	// on the clicked line, including titles wrapped in a narrow pane.
	const text = node.firstChild;
	if (!pos && text?.nodeType === Node.TEXT_NODE) {
		const range = doc.createRange();
		let best = Infinity;
		let column = length;
		for (let i = 0; i <= length; i++) {
			range.setStart(text, i);
			range.collapse(true);
			const rect = range.getBoundingClientRect();
			if (at.clientY < rect.top || at.clientY > rect.bottom) continue;
			const distance = Math.abs(at.clientX - rect.left);
			if (distance < best) {
				best = distance;
				column = i;
			}
		}
		return column;
	}
	return at.clientX < node.getBoundingClientRect().left ? 0 : length;
}
