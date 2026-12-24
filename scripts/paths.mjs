import { cpSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const examples = fileURLToPath(new URL('../examples/', import.meta.url));
export const sample = join(examples, 'sample-vault');
export const dev = join(examples, 'dev-vault');

for (const path of [examples, sample, dev]) {
	if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) {
		throw new Error(`Expected a local directory at ${path}`);
	}
}

export function seed() {
	cpSync(sample, dev, { recursive: true });
}
