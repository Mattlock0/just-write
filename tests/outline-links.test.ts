import { describe, expect, it } from 'vitest';
import { noteLinks, sourceOffset } from '../src/outline/link-text';
import { completeLink } from '../src/outline/links';
import { change, colors, readList } from '../src/outline/model';

describe('Outline link editing', () => {
	it('decodes Markdown paths once and preserves literal wiki targets', () => {
		expect(noteLinks('[Draft](A%2520B.md) [[A%20B]]').map((link) => link.target)).toEqual([
			'A%20B.md',
			'A%20B',
		]);
	});
	it('inserts aliases and preserves an explicit alias over a suggestion', () => {
		expect(completeLink('[[Ve]]', 0, 4, 'Draft', 'Vera').insert).toBe('[[Draft|Vera]]');
		expect(completeLink('[[Ve|My title]]', 0, 4, 'Draft', 'Vera').insert).toBe('[[Draft|My title]]');
	});
	it.each(['[[Gate]]', '[[Scenes/Opening|Gate]]', '[Gate](Opening.md)'])(
		'places clicks at the visible edges outside the syntax of %s',
		(link) => {
			expect(sourceOffset(link, 0)).toBe(0);
			expect(sourceOffset(link, 2)).toBe(link.indexOf('Gate') + 2);
			expect(sourceOffset(link, 4)).toBe(link.length);
			const text = 'See ' + link + ' now';
			expect(sourceOffset(text, 4)).toBe(4);
			expect(sourceOffset(text, 8)).toBe(4 + link.length);
		},
	);
	it('maps visible names to source characters across multiple links', () => {
		const text = 'See [[Scenes/Opening#^first|Act I]] and [[Gate]].';
		const links = noteLinks(text);
		expect(links.map((x) => [x.label, x.target])).toEqual([
			['Act I', 'Scenes/Opening#^first'],
			['Gate', 'Gate'],
		]);
		expect(sourceOffset(text, 'See Ac'.length)).toBe(text.indexOf('Act I') + 2);
		expect(sourceOffset(text, 'See Act I and Ga'.length)).toBe(text.indexOf('Gate') + 2);
		expect(sourceOffset(text, 999)).toBe(text.length);
	});
	it('previews local Markdown links without treating external URLs, embeds or escaped brackets as notes', () => {
		const links = noteLinks(
			'[Read](Some%20file.md#Intro) ![[Picture]] [Web](https://example.org) \\[[Literal]]',
		);
		expect(links.map((x) => x.target)).toEqual(['Some file.md#Intro']);
	});
	it('completes links without swallowing surrounding details or duplicating closing brackets', () => {
		const text = 'See [[Dr#Part|Alias]] again.';
		const { from, to, insert } = completeLink(text, 4, 8, 'Draft');
		expect(text.slice(0, from) + insert + text.slice(to)).toBe('See [[Draft#Part|Alias]] again.');
		expect(completeLink('[[]]', 0, 2, 'Title')).toEqual({ from: 0, to: 4, insert: '[[Title]]' });
		expect(completeLink('[[Ti and [[Different]]', 0, 4, 'Title').to).toBe(4);
	});
	it('round-trips linked titles in all six highlight colors', () => {
		expect(colors).toEqual(['red', 'orange', 'yellow', 'green', 'blue', 'purple']);
		for (const [index, symbol] of ['🔴', '🟠', '🟡', '🟢', '🔵', '🟣'].entries()) {
			const text = '- ==' + symbol + '[[Draft]]==';
			const list = readList(text, 0);
			expect(list.items[0]?.color).toBe(colors[index]);
			expect(change(list, 0, { kind: 'color', value: '' }).text).toBe('- [[Draft]]');
		}
	});
});
