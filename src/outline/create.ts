import { App, Notice, normalizePath, stringifyYaml, type TFolder } from 'obsidian';
import { TYPE } from './view';

export async function createOutline(app: App, levels: string[], destination?: TFolder) {
	const { workspace, vault, fileManager } = app;
	const folder = destination ?? fileManager.getNewFileParent(workspace.getActiveFile()?.path ?? '');
	const path = (n: number) => normalizePath(folder.path + '/Untitled' + (n ? ' ' + n : '') + '.md');
	let n = 0;
	while (vault.getAbstractFileByPath(path(n))) n++;
	try {
		const yaml = stringifyYaml({ 'just-write': 'outline', levels });
		const file = await vault.create(path(n), '---\n' + yaml.trimEnd() + '\n---\n\n');
		await workspace
			.getLeaf('tab')
			.setViewState({ type: TYPE, state: { file: file.path }, active: true }, { rename: true });
	} catch {
		new Notice('Could not create the outline. Check the new note folder.');
	}
}
