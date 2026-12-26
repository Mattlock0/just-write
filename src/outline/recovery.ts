import { Modal, Notice, Setting, type TFile } from 'obsidian';
import type { OutlineView } from './view';

export function recoverDraft(view: OutlineView, file: TFile, draft: string, message: string) {
	const modal = new Modal(view.app);
	modal.setTitle('Unsaved outline edit');
	modal.contentEl.createEl('p', { text: message });
	modal.contentEl.createEl('p', {
		text: 'Copy your edit before closing this window or opening the latest Markdown.',
	});
	const field = modal.contentEl.createEl('textarea', { attr: { rows: '6', 'aria-label': 'Unsaved text' } });
	field.value = draft;
	field.readOnly = true;
	field.addClass('jw-recovery');
	new Setting(modal.contentEl)
		.addButton((b) =>
			b.setButtonText('Copy edit').onClick(async () => {
				try {
					await field.win.navigator.clipboard.writeText(draft);
					b.setButtonText('Copied');
				} catch {
					field.focus();
					field.select();
					new Notice('Copy the selected text manually.');
				}
			}),
		)
		.addButton((button) =>
			button.setButtonText('Open as Markdown').onClick(async () => {
				if (view.file === file) await view.owner.router.markdown(view);
				else
					await view.app.workspace
						.getLeaf('tab')
						.setViewState({ type: 'markdown', state: { file: file.path }, active: true });
				modal.close();
			}),
		);
	modal.open();
	field.focus();
	field.select();
}
