# Outline

An Outline can reference notes anywhere in the vault. Several Outlines can reuse the same notes. See [architecture](architecture.md) for shared state and safe edits.

## Markdown contract

This variation on [Even for a Little While](design.md#outline) uses a numbered chapter file and a planning note about Varen.

```md
---
just-write: outline
levels:
  - Act
  - Chapter
  - Scene
---

- Act I — The fall of the Great Walls
    - [[01 - The cord|The cord]] Varen inherits his father’s insignia.
        - ==🔴[[The Fifth Sentinel]]==
            Let [[Varen]] feel the fibers of the cord before he agrees to stay.
        - Footsteps on the steps
            Can he still pick out a single pair of feet in the crowd?
    - The cathedral
        - [[Behind the barred doors]]
        - [[The open door]]
```

- Indentation determines level. Seed new Outlines from configurable defaults, initially Act → Chapter → Scene. Keep deeper bullets usable even when a level has no name.
- The first link on the title line associates the item with a note. Use the alias when present. Everything after that link is details. For an unlinked item, the first line is its title. Continuation paragraphs are details in both cases. Links in details never add manuscript entries. Nested bullets are separate items.
- The list reads top to bottom. A parent’s prose precedes its children. Moving a branch changes only the Outline. Multiple occurrences of a note count and compile separately. Show a subtle duplicate warning.
- Distinguish an unlinked idea, a planned note with an unresolved link, and a resolved empty draft. **Create prose note** converts an unlinked title to a link while preserving details. Unresolved links support normal Obsidian note creation.

## Main and sidebar views

Run **Just Write: Create outline** in the command palette or open a note with `just-write: outline` in its properties. Choose **Open as Markdown** from the pane menu to edit the source. Use **Just Write: Open as outline** in the command palette to return. Choose **Open in left sidebar** for a second view alongside the current one, or drag an Outline tab into either sidebar.

In the main pane, click a title to rename it. Use **Ctrl+click** (or **Cmd+click**) to open the linked note. Hover over a row for its drag handle and actions, or between rows for **Insert item**. While editing, press **Enter** to insert the next item, **Tab** to indent, **Shift+Tab** to outdent, or **Shift+Enter** to enter details. **Escape** cancels the current field. Click a count to inspect characters, words and sentences for the branch.

In a sidebar, click a linked title to open its draft in the main workspace. **Ctrl+click**, **Cmd+click** or a middle click opens another tab. Right-click to rename. Use **Settings → Just Write** to change the default levels, enable sidebar counts or disable the specialized view.

Outline notes show an **OUTLINE** badge in the file explorer. Click a title in the main view to place the caret. **Up** and **Down** move between visible items, skipping folded branches. Use **Ctrl+Z** or **Cmd+Z** to undo and **Ctrl+Shift+Z**, **Cmd+Shift+Z** or **Ctrl+Y** to redo. An active text field keeps its own typing history. The main pane and sidebar share up to 100 committed outline changes per note until the plugin reloads. Editing the source outside that history prevents replay over newer Markdown. Undoing a link change leaves the linked file in the vault.

Right-click a folder in the file explorer and select **New outline** to create an Outline in that folder. Type over **Untitled** in the upper-left breadcrumb bar and press Enter. Click the filename there to rename it later. Use **Open as outline** in the Markdown pane header to switch back from the source.

Type `[[` in a title or details to suggest notes. Select with **Up** or **Down** and accept with **Enter** or **Tab**. **Escape** closes suggestions. On an untouched new item, **Escape** removes the placeholder. During a drag, **Tab** moves the branch one level deeper and **Shift+Tab** moves it up a level. The floating label previews the destination. **Escape** cancels the drag.

While editing, move the caret into a wikilink to reveal the brackets, target and alias. Move it out to see the display name. The title is Markdown. Type `[[Draft]]` to link a note, `[[Draft|Opening]]` to give it a display name, or `Opening` to leave the item unlinked. Removing the brackets keeps the text you leave behind and never changes the draft file.

**Ctrl+click** or **Cmd+click** opens the target even during editing. With the core **Page preview** plugin enabled, hover over a link while holding **Ctrl** or **Cmd** to preview the note. Obsidian's Page preview preferences control whether the modifier is needed.

Use Markdown bullets with details indented directly under the title. Structural edits preserve unrelated list markers, whitespace and indentation. Choosing a color wraps the title in an Obsidian highlight such as `==🔴[[The Fifth Sentinel]]==`. The available colors are red, orange, yellow, green, blue and purple. Deleting an item promotes its children and leaves the linked file in the vault.

Use one component. On opening, restoring the workspace, or changing layout, check whether the view’s leaf belongs to the left or right sidebar, including mobile drawers. Switch presentation when the leaf moves. A narrow main pane remains a main pane.

| Behavior | Main pane | Docked sidebar |
| --- | --- | --- |
| Primary task | Edit the story plan | Jump between notes while keeping the Outline in place |
| Controls | Full editing controls | Compact navigation and minimal controls |
| Details | Muted, collapsible text below the title | Collapsed by default |
| Word counts | Live totals | Hidden by default. A global **Show word counts in sidebar** setting enables live totals. |

Support inline edits, keyboard navigation, drag and drop, indent, and outdent. Expand children and details independently. Offer expand all, collapse all, expand to level, show all details, and hide all details. Presentation changes never rewrite the list.

## Counting

An item’s total equals its own prose words plus every child total. Show the aggregate first and expose the individual count by hover or tap. A structure note, unresolved link, or unlinked item contributes zero of its own. Compile exceptions never alter Outline counts.

For a 200-word chapter with two 1,000-word scenes, show 2,200. Tag the chapter as structure and the total becomes 2,000. Add ten words to either scene and every visible total should update to 2,010 before leaving the editor.

## Folder import

Offer **Create from folder** for a new Outline and **Import from folder** at any position in an existing one, including beneath a selected item. Preview the insertion before applying it.

1. Read Markdown files in file explorer order. Include subfolders by default. Offer recursion, hierarchy preservation, and skipping notes already present.
2. With hierarchy preserved, create unlinked bullets for folders and linked bullets for notes. Flattening keeps traversal order.
3. Apply independent leading and trailing character counts to folder titles and file basenames, all defaulting to zero. Removing five leading characters from `01 - The cord.md` produces `[[01 - The cord|The cord]]`.
4. Insert the list once. Adding another file to the folder later changes only a live folder source in Compile. A writer can import again to extend the Outline.

## References used by Compile

Use ordinary links for unique linked items. Generate a block ID only when a [Compile exception](compile.md#exceptions) must identify an unlinked item or a particular duplicate occurrence.

When an item gains a unique note link, migrate every affected Compile reference, for example from `[[Even for a Little While#^jw-steps]]` to `[[Footsteps on the steps]]`. Verify the replacements before removing the generated ID. Preserve user-created IDs, IDs needed for duplicate occurrences, and IDs still referenced elsewhere. If migration is incomplete, retain the ID and report the unresolved references. Retrying must leave already migrated editions intact.
