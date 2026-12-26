import { EditorState } from '@codemirror/state';
import { expect, it } from 'vitest';
import { insertBracket } from '@codemirror/autocomplete';
import { autoPairs, wrapSelection } from '../src/outline/pairs';

it.each(['[]', '()', '{}', '<>', '""', "''", '``', '**', '__', '~~', '==', '“”', '‘’'])(
	'places the caret inside %s and skips the generated closer',
	(pair) => {
		const state = EditorState.create({ extensions: autoPairs });
		const inside = insertBracket(state, pair[0]!)!.state;
		expect(inside.doc.toString()).toBe(pair);
		expect(inside.selection.main.head).toBe(1);
		const after = insertBracket(inside, pair[1]!)!.state;
		expect(after.doc.toString()).toBe(pair);
		expect(after.selection.main.head).toBe(2);
	},
);

it('nests wikilink brackets without pairing apostrophes in prose', () => {
	const state = EditorState.create({ extensions: autoPairs });
	const first = insertBracket(state, '[')!.state;
	const second = insertBracket(first, '[')!.state;
	expect(second.doc.toString()).toBe('[[]]');
	expect(second.selection.main.head).toBe(2);
	const prose = state.update({ changes: { from: 0, insert: 'don' }, selection: { anchor: 3 } }).state;
	expect(insertBracket(prose, "'")).toBeNull();
});

it.each(['[]', '()', '{}', '<>', '""', "''", '``', '**', '__', '~~', '==', '“”', '‘’'])(
	'wraps a backward selection in %s and keeps it selected',
	(pair) => {
		const state = EditorState.create({ doc: 'a title here', selection: { anchor: 7, head: 2 } });
		const next = state.update(wrapSelection(state.selection.main, pair[0]!)!).state;
		expect(next.doc.toString()).toBe('a ' + pair[0] + 'title' + pair[1] + ' here');
		expect(next.selection.main).toMatchObject({ anchor: 8, head: 3 });
	},
);

it('allows repeated wrapping and leaves ordinary typing alone', () => {
	let state = EditorState.create({ doc: 'Draft' });
	expect(wrapSelection(state.selection.main, '[')).toBeUndefined();
	state = state.update({ selection: { anchor: 0, head: 5 } }).state;
	expect(wrapSelection(state.selection.main, 'x')).toBeUndefined();
	for (let i = 0; i < 2; i++) {
		state = state.update(wrapSelection(state.selection.main, '[')!).state;
	}
	expect(state.doc.toString()).toBe('[[Draft]]');
});
