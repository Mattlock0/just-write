# Outline and Compile architecture

This is the target design. See the [glossary](../GLOSSARY.md) for shared terms. For editing, docking, counts, and imports, read [Outline](outline.md). For source selection, exceptions, formatting, and output settings, read [Compile](compile.md).

## Ownership and data flow

```text
Outline Markdown ── list reader ──┐
                                 ├── manuscript ──┬── Outline views (Outline source)
Vault folder ────── folder reader ┘                └── Compile rules ← Compile note
                                                           │
                                                       document
                                                           │
                                           preview · DOCX · EPUB · PDF
```

1. **Read the source.** Both readers produce the same ordered tree in memory. Each item carries its source location, title, level, optional note reference, resolution state, role, and children. Track occurrences separately from files. Two links to one note share content but occupy two positions.
2. **Resolve the edition.** Traverse parents before children. Apply exclusions before numbering. Resolve titles, headings, separators, and prose in source order. Insert the result into the Compile body. Keep the resulting document independent of Obsidian views and exporter libraries.
3. **Render a snapshot.** Pass the same resolved blocks, inline formatting, assets, and layout instructions to preview and exporters. If sources change during rendering, mark the result stale. Never combine parts of different revisions in a single file.

Outline alone owns manual order. Compile owns publication choices. Keep both features independently switchable. The shared readers remain available to Compile when the Outline interface is disabled. Keep feature registration in the plugin lifecycle and vault access at the boundary of the readers and writers.

## Live state and safe edits

- Prefer current editor text for open notes, including unsaved edits. Read other notes from the vault as needed. Maintain an in-memory dependency map for active sources and embeds. Discarding it must lose no authored content.
- Subscribe to editor, metadata, vault, and workspace changes. Reconcile edits, moves, renames, deletions, new link targets, and changes to folder order. Debounce expensive work, invalidate affected occurrences and ancestors, and discard late results from superseded reads. Avoid a full vault scan per edit.
- Share content across panes. Keep scroll, selection, expansion, and docking state local to each view. Register cleanup for subscriptions and pending work. Closing one pane must leave the others live.
- Open recognized notes in their specialized view by default when enabled. Offer **Open as Markdown**. Patch only the affected source ranges against the latest text. Preserve unrelated properties, comments, formatting, and unsupported Markdown. If a concurrent edit invalidates a range, re-read before writing. Fall back to Markdown when a safe edit is unclear.

## Offline preview and export

Update the structural preview live with order, inclusion, numbering, headings, and counts. Generate the formatted preview on demand. Show when it needs refreshing. Keep costly work off startup and bundle runtime dependencies locally.

| Format | Desktop | iOS and Android | Formatted preview | Candidate implementation |
| --- | --- | --- | --- | --- |
| DOCX | Target | Target | Approximate layout, pagination depends on reader | docx |
| EPUB | Target | Target | Reflowable HTML | XHTML, CSS, EPUB package and JSZip |
| PDF | Target | Deferred, undecided | Render the generated PDF | Evaluate pdfmake |

Validate in that order with novel-length manuscripts offline on each target. Measure responsiveness, memory, and bundle size before settling library choices. Keep PDF-specific dependencies out of the other export paths. Mobile DOCX and EPUB can ship independently of mobile PDF.

Save binary output through the vault API. Default to the Compile note’s directory. Each edition can choose another vault folder and a collision policy of ask before replacing (default), replace automatically, or append a timestamp. Offer to open the saved file. Report failures without claiming success or changing the source notes.

## Integration checks

- Open the same Outline in a main pane, a sidebar, and Markdown alongside a Compile preview. Edit a draft, reorder a branch, and rename a target. Verify all panes converge while preserving their own expansion state.
- Disable Outline and compile from its Markdown. Disable Compile and edit an Outline. Disable both, change the notes by hand, and reopen them. Verify source changes survive each transition.
- Compare each export with its preview for order, exclusions, numbering, and surrounding text. Exercise all three collision policies in a test vault.
