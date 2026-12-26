import { describe, it, expect } from 'vitest';
import { History, difference } from '../src/outline/history';

describe('Outline history', () => {
	it('round trips branch moves and preserves the untouched suffix', () => {
		const h = new History();
		const a = '- One\n  - [[Scene]]\n- Two\n',
			b = '- Two\n- One\n  - [[Scene]]\n';
		h.record(a, b, 0, 1);
		const undo = h.prepare(b, 'undo')!;
		expect(undo.text).toBe(a);
		expect(undo.focus).toBe(0);
		expect(h.has('redo')).toBe(false);
		undo.accept();
		const redo = h.prepare(a, 'redo')!;
		expect(redo.text).toBe(b);
		expect(redo.focus).toBe(1);
		redo.accept();
		expect(h.has('redo')).toBe(false);
	});
	it('invalidates redo on a fresh edit and refuses unrelated Markdown changes', () => {
		const h = new History();
		h.record('a', 'ab', 0, 1);
		h.record('ab', 'abc', 1, 2);
		h.prepare('abc', 'undo')!.accept();
		h.record('ab', 'ax', 1, 1);
		expect(h.prepare('ax', 'redo')).toBeNull();
		expect(() => h.prepare('unrelated', 'undo')).toThrow();
		h.record('new', 'next', 0, 0);
		h.prepare('next', 'undo')!.accept();
		expect(h.has('undo')).toBe(false);
	});
	it('keeps inserts, deletions and identical edits local', () => {
		expect(difference('line', 'line!')).toEqual({ start: 4, removed: '', added: '!' });
		expect(difference('ABCD', 'AD')).toEqual({ start: 1, removed: 'BC', added: '' });
		expect(difference('', '')).toEqual({ start: 0, removed: '', added: '' });
	});
});
