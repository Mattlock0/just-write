import { EditorState, type SelectionRange, type TransactionSpec } from '@codemirror/state';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { keymap } from '@codemirror/view';

const pairs = new Map([
	['[', ']'],
	['(', ')'],
	['{', '}'],
	['<', '>'],
	['"', '"'],
	["'", "'"],
	['`', '`'],
	['*', '*'],
	['_', '_'],
	['~', '~'],
	['=', '='],
	['“', '”'],
	['‘', '’'],
]);

export const autoPairs = [
	EditorState.languageData.of(() => [{ closeBrackets: { brackets: [...pairs.keys()] } }]),
	closeBrackets(),
	keymap.of(closeBracketsKeymap),
];

export function wrapSelection(range: SelectionRange, key: string): TransactionSpec | undefined {
	const close = pairs.get(key);
	if (!close || range.empty) return;
	return {
		changes: [
			{ from: range.from, insert: key },
			{ from: range.to, insert: close },
		],
		// Keep the original selection so a second "[" produces a wikilink.
		selection: { anchor: range.anchor + 1, head: range.head + 1 },
		userEvent: 'input.type',
		scrollIntoView: true,
	};
}
