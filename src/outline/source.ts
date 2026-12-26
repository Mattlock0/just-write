import { App, MarkdownView, TFile, getFrontMatterInfo, parseYaml, parseLinktext } from 'obsidian';
import { applyChange, readList, statistics, type Change, type List, type Item } from './model';
import { History, difference, type Direction } from './history';

export function properties(text: string) {
	const info = getFrontMatterInfo(text);
	const data: unknown = info.exists ? parseYaml(info.frontmatter) : null;
	const fields: Record<string, unknown> =
		data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
	const levels = Array.isArray(fields.levels)
		? fields.levels.filter((s): s is string => typeof s === 'string')
		: null;
	const tags = Array.isArray(fields.tags)
		? fields.tags
		: typeof fields.tags === 'string'
			? fields.tags.split(/[,\s]+/)
			: [];
	return {
		outline: fields['just-write'] === 'outline',
		levels,
		body: info.contentStart,
		structure: tags.includes('structure'),
	};
}

export function pathOf(item: Item) {
	return parseLinktext(item.target).path;
}

export type Counts = ReturnType<typeof statistics>;
export interface Entry {
	file: TFile | null;
	own: Counts;
	total: Counts;
	duplicate: boolean;
}
export class Sources {
	private counts = new Map<TFile, Promise<Counts>>();
	private pending = new Map<TFile, Promise<void>>();
	private histories = new WeakMap<TFile, History>();
	constructor(private app: App) {}
	private editor(file: TFile) {
		for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
			if (leaf.view instanceof MarkdownView && leaf.view.file === file) return leaf.view.editor;
		}
		return undefined;
	}
	read(file: TFile) {
		return this.editor(file)?.getValue() ?? this.app.vault.cachedRead(file);
	}
	invalidate(file?: TFile) {
		if (file) this.counts.delete(file);
		else this.counts.clear();
	}
	private count(file: TFile) {
		const cached = this.counts.get(file);
		if (cached) return cached;
		const result = Promise.resolve(this.read(file)).then((text) => {
			const p = properties(text);
			return statistics(p.structure ? '' : text.slice(p.body));
		});
		this.counts.set(file, result);
		return result;
	}
	async snapshot(file: TFile) {
		const source = await this.read(file);
		const meta = properties(source);
		if (!meta.outline) return null;
		const list = readList(source, meta.body);
		const dependencies = new Set<TFile>();
		const entries: Entry[] = [];
		const seen = new Set<string>();
		for (const item of list.items) {
			const path = pathOf(item);
			const target = path ? this.app.metadataCache.getFirstLinkpathDest(path, file.path) : null;
			const key = target?.path ?? path;
			const duplicate = !!key && seen.has(key);
			seen.add(key);
			if (target) dependencies.add(target);
			entries.push({ file: target, duplicate, own: statistics(''), total: statistics('') });
		}
		// Limit parallel vault reads and share counts across occurrences and panes.
		for (let i = 0; i < entries.length; i += 12) {
			await Promise.all(
				entries.slice(i, i + 12).map(async (e) => {
					if (e.file?.extension === 'md') e.own = await this.count(e.file);
					e.total = { ...e.own };
				}),
			);
		}
		for (let i = entries.length - 1; i >= 0; i--) {
			const parent = list.items[i]!.parent;
			if (!parent) continue;
			const parentTotal = entries[parent.index]!.total,
				childTotal = entries[i]!.total;
			parentTotal.words += childTotal.words;
			parentTotal.sentences += childTotal.sentences;
			parentTotal.characters += childTotal.characters;
		}
		return { list, levels: meta.levels, entries, dependencies };
	}
	has(file: TFile, direction: Direction) {
		return this.histories.get(file)?.has(direction) ?? false;
	}
	async write(file: TFile, base: List, index: number, op: Change | Direction) {
		const history = this.histories.get(file) ?? new History();
		this.histories.set(file, history);
		let accepted: (() => void) | undefined;
		let focus = index;
		const apply = (text: string) => {
			if (typeof op === 'string') {
				const step = history.prepare(text, op);
				if (!step) return text;
				focus = step.focus;
				accepted = step.accept;
				return step.text;
			}
			const meta = properties(text);
			if (!meta.outline) throw new Error('The note is no longer an outline.');
			const now = readList(text, meta.body);
			const result = applyChange(base, now, index, op);
			focus = result.focus;
			accepted = () => history.record(text, result.text, index, result.focus);
			return result.text;
		};
		const work = (this.pending.get(file) ?? Promise.resolve())
			.catch(() => {})
			.then(async () => {
				const editor = this.editor(file);
				if (editor) {
					const old = editor.getValue(),
						next = apply(old);
					if (old === next) return;
					const { start, added, removed } = difference(old, next);
					editor.replaceRange(
						added,
						editor.offsetToPos(start),
						editor.offsetToPos(start + removed.length),
					);
				} else await this.app.vault.process(file, apply);
				accepted?.();
			});
		this.pending.set(file, work);
		try {
			await work;
			return focus;
		} finally {
			if (this.pending.get(file) === work) this.pending.delete(file);
		}
	}
}
export type Snapshot = NonNullable<Awaited<ReturnType<Sources['snapshot']>>>;
