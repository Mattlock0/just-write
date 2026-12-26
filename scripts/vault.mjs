import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dev, sample, seed } from './paths.mjs';

const [, , command, option] = process.argv;
if (command === 'reset') {
	if (!existsSync(join(sample, '_Start Here.md'))) throw new Error('Missing sample vault');
	rmSync(dev, { recursive: true, force: true });
	seed();
	process.stdout.write(`Reset ${dev} — run npm run build or npm run dev to deploy.\n`);
} else if (command === 'big-books') {
	if (!existsSync(dev)) throw new Error('Run npm run dev-vault:reset first');
	const books = join(dev, 'Generated books');
	if (existsSync(books) && !existsSync(join(books, '.generated'))) {
		throw new Error('Generated books already exists without a generator marker');
	}
	rmSync(books, { recursive: true, force: true });
	if (option !== '--remove') {
		mkdirSync(books);
		writeFileSync(join(books, '.generated'), '');
		writeBook(books, 'Short scenes', 400, 500);
		writeBook(books, 'Long scenes', 70, 2570);
	}
}

function writeBook(books, title, count, words) {
	const folder = join(books, title);
	mkdirSync(folder);
	const outline = ['---', 'just-write: outline', 'levels: [Chapter, Scene]', '---', ''];
	const line = 'Varen felt the rough cord tighten around his closed fist.';
	for (let i = 1; i <= count; i++) {
		if (i % 5 === 1) outline.push(`- Chapter ${Math.ceil(i / 5)}`);
		const scene = `${title} ${String(i).padStart(3, '0')}`;
		outline.push(`    - [[${scene}]]`);
		const size = count === 70 && i === 35 ? 20000 : words;
		const text = Array.from({ length: size / 10 }, (_, n) => n % 5 ? ' ' + line : '\n\n' + line);
		writeFileSync(join(folder, scene + '.md'), text.join('').trim() + '\n');
	}
	writeFileSync(join(folder, title + '.md'), outline.join('\n') + '\n');
}
