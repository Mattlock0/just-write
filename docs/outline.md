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
    - [[The Fifth Sentinel]]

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
