import { remap } from '../src/outline/occurrences';
import { describe, expect, it } from 'vitest';
import { readList, change, applyChange, statistics } from '../src/outline/model';
import { dropPosition } from '../src/outline/position';
import { wikiQuery } from '../src/outline/links';

const meta = '---\r\njust-write: outline\r\ncustom: keep\r\n---\r\n\r\n';
const parse = (source: string) => readList(source, source.startsWith(meta) ? meta.length : 0);
const story =
	meta +
	'- Act\r\n  - [[01 - Draft|Draft]] A note ^mine\r\n\r\n    Also [[Other]].\r\n  - Idea\r\n- Next\r\n';
describe('Outline source', () => {
	it('keeps formatting outside the edited range intact', () => {
		const source = '* Parent\n\n  Details\n  + Child\n- Last\n';
		expect(change(parse(source), 2, { kind: 'insert', value: 'New' }).text).toBe(source + '- New\n');
		expect(change(parse(source), 2, { kind: 'indent' }).text).toBe(source.replace('- Last', '  - Last'));
	});
	it.each(['-', '*', '+', '1.', '2)'])('keeps %s in prose when removing a title link', (marker) => {
		const text = marker + ' Ask [[Varen]]';
		const list = parse('- [[Draft]] ' + text + '\n- Next');
		for (const op of [{ kind: 'rename', value: 'Draft' }, { kind: 'unlink' }] as const) {
			const result = parse(change(list, 0, op).text);
			expect(result.items.map((x) => x.target)).toEqual(['', '']);
			expect(result.items[0]?.details).toBe(text);
		}
	});
	it('keeps folds on renamed branches and distinguishes repeated links by their children', () => {
		const before = parse('- [[Draft]]\n  - A\n- [[Draft]]\n  - B');
		const renamed = parse(change(before, 0, { kind: 'rename', value: '[[New]]' }).text);
		expect(remap(before.items, renamed.items, new Set([0]))).toEqual(new Set([0]));
		const moved = parse(change(before, 2, { kind: 'move', before: 0, depth: 0 }).text);
		expect(remap(before.items, moved.items, new Set([0, 1]))).toEqual(new Set([2, 3]));
	});
	it('creates bulleted siblings and keeps details on the following line', () => {
		const first = change(parse(meta), 0, { kind: 'insert', value: 'First' });
		const second = change(parse(first.text), 0, { kind: 'insert', value: 'Second' });
		expect(second.text).toBe(meta + '- First\r\n- Second\r\n');
		expect(change(parse(second.text), 1, { kind: 'delete' }).text).toBe(first.text);
		expect(change(parse(first.text), 0, { kind: 'delete' }).text).toBe(meta);
		const child = change(parse(second.text), 1, { kind: 'indent' });
		const described = change(parse(child.text), 1, { kind: 'details', value: 'See [[Varen]].' });
		expect(described.text).toBe(meta + '- First\r\n    - Second\r\n        See [[Varen]].\r\n');
		expect(parse(described.text).items[1]?.link).toBe('');
	});
	it('keeps the highlight when linking, renaming and unlinking', () => {
		const start = '- ==🔴Plan== ^id\n    Details';
		const linked = change(parse(start), 0, { kind: 'rename', value: '[[Draft]]' });
		expect(linked.text).toBe('- ==🔴[[Draft]]== ^id\n    Details');
		const alias = change(parse(linked.text), 0, { kind: 'rename', value: '[[Draft|Plan]]' });
		expect(alias.text).toContain('==🔴[[Draft|Plan]]==');
		expect(change(parse(alias.text), 0, { kind: 'rename', value: 'Plan' }).text).toBe(start);
		expect(change(parse(alias.text), 0, { kind: 'unlink' }).text).toBe(start);
	});
	it.each([
		['Draft', ''],
		['Draft|Plan', ''],
		['[[Unfinished', ''],
		['[[Other]]', 'Other'],
		['[[Other|Plan]]', 'Other'],
		['[Plan](Other.md)', 'Other.md'],
		['', ''],
	])('uses the typed title %j as the only source of its link', (value, target) => {
		const result = change(parse('- [[Draft|Plan]]\n    See [[Notes]].'), 0, { kind: 'rename', value });
		expect(result.text).toBe('- ' + value + '\n    See [[Notes]].');
		expect(parse(result.text).items[0]?.target).toBe(target);
	});
	it('keeps inline planning links out of the title when removing brackets', () => {
		const base = parse('- [[Draft]] See [[Notes]]. ^ref\n- Next');
		const result = change(base, 0, { kind: 'rename', value: 'Draft' });
		expect(result.text).toBe('- Draft ^ref\n    See [[Notes]].\n- Next');
		expect(parse(result.text).items[0]?.target).toBe('');
	});
	it('changes a highlight while preserving the block ID', () => {
		const list = parse('- ==🔵Draft== ^mine');
		expect(list.items[0]?.color).toBe('blue');
		expect(change(list, 0, { kind: 'color', value: 'green' }).text).toBe('- ==🟢Draft== ^mine');
	});
	it('finds only the unfinished link at the caret', () => {
		expect(wikiQuery('[[', 2)).toEqual({ start: 0, term: '' });
		expect(wikiQuery('[[A]] see [[Open', 16)).toEqual({ start: 10, term: 'open' });
		expect(wikiQuery('[[A]]', 5)).toBeNull();
	});
	it('keeps a dragged branch together and prevents self drops', () => {
		const list = parse('- A\n- B\n    - C\n- D');
		const b = list.items[1]!,
			c = list.items[2]!;
		expect(dropPosition(list.items, b, c, false, 1)).toBeUndefined();
		const pos = dropPosition(list.items, b, b, false, 1)!;
		const moved = change(list, 1, { kind: 'move', ...pos });
		expect(moved.text).toBe('- A\n    - B\n        - C\n- D');
		const nested = parse(moved.text).items;
		expect(dropPosition(nested, nested[1]!, nested[1]!, false, -1)).toEqual({ before: 3, depth: 0 });
	});
	it('preserves independent fold state when a different chapter moves', () => {
		const before = parse('- A\n  - [[Note]]\n- B\n  - [[Note]]\n');
		const after = parse(change(before, 2, { kind: 'move', before: 0, depth: 0 }).text);
		expect(remap(before.items, after.items, new Set([0]))).toEqual(new Set([2]));
		expect(remap(before.items, after.items, new Set([2]))).toEqual(new Set([0]));
	});
	it('creates the first item without overwriting properties', () => {
		const result = change(parse(meta), 0, { kind: 'insert', value: 'Start' });
		expect(result.text.startsWith(meta)).toBe(true);
		expect(parse(result.text).items[0]?.title).toBe('Start');
	});
	it('preserves a pending details edit and a linked title on Enter', () => {
		const result = change(parse('- [[Draft]]\n- Next'), 0, {
			kind: 'insert',
			details: 'A paragraph',
			value: 'New',
		});
		expect(result.text).toBe('- [[Draft]]\n    A paragraph\n- New\n- Next');
	});
	it('keeps occurrence boundaries, aliases and continuation links separate', () => {
		const { items } = parse(story + '- [[01 - Draft]]');
		expect(items.map((x) => x.depth)).toEqual([0, 1, 1, 0, 0]);
		expect(items[1]?.title).toBe('Draft');
		expect(items[1]?.details).toBe('A note\n\nAlso [[Other]].');
		expect(items[1]?.target).toBe(items[4]?.target);
		expect(items[0]?.end).toBe(3);
		expect(items[0]?.children.map((x) => x.index)).toEqual([1, 2]);
	});
	it('applies two independent edits from the same view without dropping metadata or block IDs', () => {
		const base = parse(story);
		const one = applyChange(base, base, 1, { kind: 'rename', value: '[[01 - Draft|Start]]' });
		const two = applyChange(base, parse(one.text), 2, { kind: 'rename', value: 'Plan' });
		expect(two.text).toBe(story.replace('|Draft', '|Start').replace('Idea', 'Plan'));
		expect(() => applyChange(base, parse(one.text), 1, { kind: 'rename', value: 'Conflict' })).toThrow();
	});
	it('refuses stale moves and unsafe Markdown', () => {
		expect(() => change(parse('- X\n<!-- private -->\n- Y'), 0, { kind: 'delete' })).toThrow();
		expect(() =>
			applyChange(parse(story), parse(story + '- More'), 0, { kind: 'move', before: 4, depth: 0 }),
		).toThrow();
	});
	it('moves a chapter together with its children, including the final newline', () => {
		const text = '- A\n    - [[Scene]]\n        More\n- B\n';
		const moved = change(parse(text), 0, { kind: 'move', before: 3, depth: 0 });
		expect(moved.text).toBe('- B\n- A\n    - [[Scene]]\n        More\n');
		expect(change(parse(moved.text), 1, { kind: 'move', before: 0, depth: 0 }).text).toBe(text);
	});
	it('keeps pending title edits when changing indentation', () => {
		const nested = change(parse('- A\n- B\n  - C'), 1, {
			kind: 'indent',
			edit: { kind: 'rename', value: 'D' },
		});
		expect(nested.text).toBe('- A\n  - D\n    - C');
		expect(change(parse(nested.text), 1, { kind: 'outdent' }).text).toBe('- A\n- D\n  - C');
	});
	it('stores color before a user ID and restores original formatting on reset', () => {
		const tinted = change(parse(story), 1, { kind: 'color', value: 'green' });
		expect(tinted.text).toContain('==🟢[[01 - Draft|Draft]]== A note ^mine');
		expect(change(parse(tinted.text), 1, { kind: 'color', value: '' }).text).toBe(story);
	});
	it('keeps details on unlink and promotes children on deletion', () => {
		const unlinked = change(parse(story), 1, { kind: 'unlink' });
		expect(parse(unlinked.text).items[1]?.details).toBe('A note\n\nAlso [[Other]].');
		const removed = change(parse(story), 0, { kind: 'delete' });
		expect(parse(removed.text).items.map((x) => x.depth)).toEqual([0, 0, 0]);
	});
	it('inserts a sibling without swallowing planning details or unresolved links', () => {
		const source = '- [[Missing]]\n\n  Idea\n- Next';
		const result = change(parse(source), 0, { kind: 'insert', value: 'New' });
		expect(result.text).toBe('- [[Missing]]\n\n  Idea\n- New\n- Next');
	});
	it('accepts tabs and ordinary Markdown links', () => {
		const src = '* A\n\t* [Title](Some%20file.md) text\n';
		expect(change(parse(src), 1, { kind: 'rename', value: '[New](Some%20file.md)' }).text).toBe(
			src.replace('Title', 'New'),
		);
	});
	it('counts prose without comments', () => {
		expect(statistics('Three small words. %% planning %%')).toEqual({
			words: 3,
			characters: 18,
			sentences: 1,
		});
	});
});
