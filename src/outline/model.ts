import { noteLinks } from './link-text';

import { canIndent } from './position';
const highlights = { red: '🔴', orange: '🟠', yellow: '🟡', green: '🟢', blue: '🔵', purple: '🟣' } as const;
type Color = keyof typeof highlights;
export const colors = Object.keys(highlights) as Color[];
function highlight(title: string, color: Color | '') {
	return color ? '==' + highlights[color] + title + '==' : title;
}
export const defaults = ['Act', 'Chapter', 'Scene'];

export interface Item {
	index: number;
	start: number;
	stop: number;
	end: number;
	depth: number;
	indent: string;
	marker: string;
	title: string;
	link: string;
	target: string;
	prefix: string;
	suffix: string;
	color: Color | '';
	inline: string;
	details: string;
	parent?: Item;
	children: Item[];
}

export function readList(source: string, body: number) {
	const lines = source.split(/\r?\n/);
	const first = source.slice(0, body).split('\n').length - 1;
	const items: Item[] = [];
	const stack: Item[] = [];
	let unit = '    ';
	let detected = false;
	let unsafe = false;
	let last: Item | undefined;
	for (let i = first; i < lines.length; i++) {
		const line = lines[i]!;
		if (!line.trim()) continue;
		const bullet = /^([ \t]*)((?:[-+*]|\d+[.)])\s+)(.*)$/.exec(line);
		if (!bullet) {
			if (
				!last ||
				!line.startsWith(last.indent) ||
				!/^\s/.test(line.slice(last.indent.length)) ||
				/^(?:\s*)(?:~~~|\x60\x60\x60|<!--|%%|\d+[.)]\s)/.test(line)
			)
				unsafe = true;
			continue;
		}
		const indent = bullet[1]!;
		if (indent && !detected) {
			unit = indent;
			detected = true;
		}
		while (stack.length && stack[stack.length - 1]!.indent.length >= indent.length)
			stack.pop()!.end = items.length;
		const parent = stack[stack.length - 1];
		if (indent !== (parent ? parent.indent + unit : '')) unsafe = true;
		const raw = bullet[3]!;
		const suffix = /(?:\s+\^[\w-]+)?\s*$/.exec(raw)![0];
		const bodyText = raw.slice(0, raw.length - suffix.length);
		const color = colors.find(
			(c) =>
				bodyText.startsWith('==' + highlights[c]) &&
				bodyText.indexOf('==', 2 + highlights[c].length) > 0,
		);
		const tint = color && highlights[color];
		const close = tint ? bodyText.indexOf('==', 2 + tint.length) : -1;
		const content = tint ? bodyText.slice(2 + tint.length, close) + bodyText.slice(close + 2) : bodyText;
		const match = noteLinks(content)[0];
		const prefix = match ? content.slice(0, match.from) : '';
		if (/<!--|%%/.test(content)) unsafe = true;
		const title = match?.label ?? content;
		const item: Item = {
			index: items.length,
			start: i,
			stop: lines.length,
			end: 0,
			depth: stack.length,
			indent,
			marker: bullet[2]!,
			title,
			link: match ? content.slice(match.from, match.to) : '',
			target: match?.target ?? '',
			prefix,
			suffix,
			color: color ?? '',
			inline: match ? content.slice(match.to) : '',
			details: '',
			parent,
			children: [],
		};
		if (last) last.stop = i;
		items.push(item);
		parent?.children.push(item);
		stack.push(item);
		last = item;
	}
	stack.forEach((x) => (x.end = items.length));
	for (const x of items) {
		const extra = lines
			.slice(x.start + 1, x.stop)
			.map((l) => l.trimStart().replace(/^(\d*)\\([-+*.)])(?=\s)/, '$1$2'))
			.join('\n')
			.trim();
		x.details = [x.inline.trim(), extra].filter(Boolean).join('\n\n');
	}
	return { items, lines, unit, unsafe, body, source };
}
export type List = ReturnType<typeof readList>;
export type Change =
	| { kind: 'rename' | 'details' | 'link'; value: string }
	| { kind: 'color'; value: Color | '' }
	| { kind: 'unlink' }
	| { kind: 'delete' }
	| { kind: 'indent'; edit?: Change }
	| { kind: 'outdent'; edit?: Change }
	| { kind: 'insert'; value: string; split?: string; before?: boolean; details?: string }
	| { kind: 'move'; before: number; depth: number };

// Escape a leading Markdown marker when inline prose becomes a continuation line.
function detailLine(text: string) {
	return text.replace(
		/^[ \t]*([-+*]|\d+[.)])(?=\s)/,
		(marker) => marker.slice(0, -1) + '\\' + marker.slice(-1),
	);
}

export function change(list: List, index: number, op: Change) {
	if (op.kind === 'insert' && op.split !== undefined) {
		const first = change(list, index, { kind: 'rename', value: op.split });
		list = readList(first.text, list.body);
	}
	if ((op.kind === 'indent' || op.kind === 'outdent') && op.edit) {
		const first = change(list, index, op.edit);
		list = readList(first.text, list.body);
	}
	if (op.kind === 'insert' && op.details !== undefined) {
		const first = change(list, index, { kind: 'details', value: op.details });
		list = readList(first.text, list.body);
	}
	const { items, unit, source } = list;
	const lines = list.lines.slice();
	const x = items[index];
	const newline = source.includes('\r\n') ? '\r\n' : '\n';
	const fail = (): never => {
		throw new Error('Edit this outline in Markdown.');
	};
	if (list.unsafe) fail();
	let focus = index;
	if (!x) {
		if (items.length || op.kind !== 'insert') return fail();
		return {
			text:
				source +
				(source.endsWith('\n\n') || source.endsWith('\r\n\r\n')
					? ''
					: source.endsWith('\n')
						? newline
						: newline + newline) +
				'- ' +
				op.value +
				newline,
			focus: 0,
		};
	}
	const start = x.start;
	const stop = items[x.end]?.start ?? lines.length;
	const base = x.indent + x.marker;
	const original = x.link ? x.prefix + x.link : x.title;
	const render = (value: string, inline = x.inline, color = x.color) =>
		base + highlight(value, color) + inline + x.suffix;
	function reindent(block: string[], from: string, to: string) {
		return block.map((l) => (!l.trim() ? l : l.startsWith(from) ? to + l.slice(from.length) : fail()));
	}
	switch (op.kind) {
		case 'rename': {
			if (/[\r\n]/.test(op.value)) return fail();
			// Without a title link, inline details would become part of the title.
			const moveDetails = x.inline && !noteLinks(op.value).length;
			lines[start] = render(op.value, moveDetails ? '' : x.inline);
			if (moveDetails) lines.splice(start + 1, 0, x.indent + unit + detailLine(x.inline.trimStart()));
			break;
		}
		case 'link':
			lines[start] = render(op.value);
			break;
		case 'unlink':
		case 'details': {
			const unlink = op.kind === 'unlink';
			const value = unlink ? x.details : op.value.trim();
			if (/^\s*(?:~~~|\x60\x60\x60)/m.test(value) || /<!--|%%/.test(x.details)) fail();
			lines[start] = render(unlink ? x.prefix + x.title : original, '');
			let end = x.stop;
			while (end > start + 1 && !lines[end - 1]?.trim()) end--;
			const extra = value
				? value.split('\n').map((l) => (l ? x.indent + unit + detailLine(l) : ''))
				: [];
			lines.splice(start + 1, end - start - 1, ...extra);
			break;
		}
		case 'color': {
			lines[start] = render(original, x.inline, op.value);
			break;
		}
		case 'insert': {
			const indent = x.indent + (x.children.length && !op.before ? unit : '');
			const at = op.before ? start : x.stop;
			const trailing = at === lines.length && source.endsWith('\n');
			lines.splice(trailing ? at - 1 : at, 0, indent + '- ' + op.value);
			if (!op.before) focus++;
			break;
		}
		case 'delete': {
			const children = reindent(lines.slice(x.stop, stop), x.indent + unit, x.indent);
			lines.splice(start, stop - start, ...children);
			if (stop === list.lines.length && !children.length && source.endsWith('\n')) lines.push('');
			break;
		}
		default: {
			let before = index,
				depth = x.depth;
			if (op.kind === 'indent') {
				if (!canIndent(items, x)) return fail();
				depth++;
			} else if (op.kind === 'outdent') {
				if (!x.parent) return fail();
				before = x.parent.end;
				depth--;
			} else {
				before = op.before;
				depth = op.depth;
			}
			if ((before > index && before < x.end) || depth < 0 || before > items.length) return fail();
			const at = items[before]?.start ?? lines.length;
			const block = reindent(lines.splice(start, stop - start), x.indent, unit.repeat(depth));
			const size = block.length;
			if (stop === list.lines.length && source.endsWith('\n') && block[block.length - 1] === '')
				block.pop();
			const target = at >= stop ? at - size : at;
			if (at === list.lines.length && stop !== at && source.endsWith('\n')) lines.pop();
			lines.splice(target, 0, ...block);
			focus = before >= x.end ? before - (x.end - index) : before;
			if (source.endsWith('\n') && lines[lines.length - 1] !== '') lines.push('');
		}
	}
	const text = lines.join(newline);
	if (readList(text, list.body).unsafe) fail();
	return { text, focus };
}

export function statistics(text: string) {
	const body = text.replace(/<!--[\s\S]*?-->|%%[\s\S]*?%%/g, '').trim();
	return {
		words: body.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0,
		characters: Array.from(body).length,
		sentences: body.split(/[.!?]+/).filter((s) => /[\p{L}\p{N}]/u.test(s)).length,
	};
}

export function applyChange(base: List, now: List, index: number, op: Change) {
	if (base.source !== now.source) {
		const old = base.items[index],
			live = now.items[index];
		const local = op.kind === 'rename' || op.kind === 'details' || op.kind === 'color';
		const raw = (list: List, x: Item) => list.lines.slice(x.start, x.stop).join('\n');
		if (
			!local ||
			!old ||
			!live ||
			base.items.length !== now.items.length ||
			raw(base, old) !== raw(now, live) ||
			base.items.filter((x) => raw(base, x) === raw(base, old)).length !== 1
		) {
			throw new Error('The outline changed. Review the latest version before editing.');
		}
	}
	return change(now, index, op);
}
