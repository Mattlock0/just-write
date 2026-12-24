import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('resets only the scratch copy and removes only generated books', () => {
	const root = mkdtempSync(join(tmpdir(), 'just-write-'));
	const sample = join(root, 'examples/sample-vault');
	const dev = join(root, 'examples/dev-vault');
	const run = (...args: string[]) => execFileSync(process.execPath, ['scripts/vault.mjs', ...args], { cwd: root });
	try {
		cpSync('scripts', join(root, 'scripts'), { recursive: true });
		cpSync('examples/sample-vault', sample, { recursive: true });
		run('reset');
		const start = join(dev, '_Start Here.md');
		writeFileSync(start, 'Scratch edit');
		run('big-books');
		const books = join(dev, 'Generated books');
		for (const [title, scenes] of [['Short scenes', 400], ['Long scenes', 70]] as const) {
			const folder = join(books, title);
			expect(readdirSync(folder)).toHaveLength(scenes + 1);
			const outline = readFileSync(join(folder, title + '.md'), 'utf8');
			expect(outline.match(/\[\[/g)).toHaveLength(scenes);
		}
		run('big-books', '--remove');
		expect(existsSync(books)).toBe(false);
		expect(readFileSync(start, 'utf8')).toBe('Scratch edit');
		run('reset');
		expect(readFileSync(start, 'utf8')).toBe(readFileSync(join(sample, '_Start Here.md'), 'utf8'));
		const notes = [start, ...readdirSync(join(dev, 'Writing')).map(name => join(dev, 'Writing', name))];
		for (const note of notes) {
			for (const [, target] of readFileSync(note, 'utf8').matchAll(/\[\[([^\]]+)\]\]/g)) {
				expect(existsSync(join(dev, 'Writing', target + '.md'))).toBe(true);
			}
		}
		expect(readFileSync(join(dev, '.obsidian/community-plugins.json'), 'utf8')).toContain('just-write');
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}, 30000);
