export type Direction = 'undo' | 'redo';

// Store just the changed range for each step and one exact source guard per file.
export function difference(before: string, after: string) {
	let start = 0,
		tail = 0;
	while (start < before.length && before[start] === after[start]) start++;
	while (
		tail < Math.min(before.length, after.length) - start &&
		before[before.length - tail - 1] === after[after.length - tail - 1]
	)
		tail++;
	return {
		start,
		removed: before.slice(start, before.length - tail),
		added: after.slice(start, after.length - tail),
	};
}

type Step = ReturnType<typeof difference> & { from: number; to: number };
export class History {
	private steps: Step[] = [];
	private cursor = 0;
	private current?: string;
	record(before: string, after: string, from: number, to: number) {
		if (before === after) return;
		if (before !== this.current) this.cursor = 0;
		this.steps.length = this.cursor;
		this.steps.push({ ...difference(before, after), from, to });
		if (this.steps.length > 100) this.steps.shift();
		this.cursor = this.steps.length;
		this.current = after;
	}
	has(direction: Direction) {
		return direction === 'undo' ? this.cursor > 0 : this.cursor < this.steps.length;
	}
	// Advance only after the editor or vault has accepted the write.
	prepare(source: string, direction: Direction) {
		if (!this.has(direction)) return null;
		if (source !== this.current)
			throw new Error('The outline changed outside this history. Review it in Markdown.');
		const undo = direction === 'undo';
		const step = this.steps[undo ? this.cursor - 1 : this.cursor]!;
		const value = undo ? step.removed : step.added;
		const length = undo ? step.added.length : step.removed.length;
		const text = source.slice(0, step.start) + value + source.slice(step.start + length);
		return {
			text,
			focus: undo ? step.from : step.to,
			accept: () => {
				this.cursor += undo ? -1 : 1;
				this.current = text;
			},
		};
	}
}
