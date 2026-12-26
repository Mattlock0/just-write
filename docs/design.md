# Just Write

A writer can start with a single paragraph in an ordinary Obsidian note and finish with a manuscript ready for beta readers. They choose which tools to use along the way. This document describes the intended product.

## Product principles

- **Keep the writer in Obsidian.** Use the native editor for prose, links for relationships, and Bases for overviews. Add a command or view where it saves a writing-specific step. Leave general editing, file management, and theming to Obsidian.
- **Keep the work in Markdown.** A note type is an ordinary Markdown note with an optional specialized view. A writer can inspect and change the underlying plan, prose, annotations, export choices, and wiki entries with Just Write disabled. Plugin settings and caches can be discarded without losing that work.
- **Let writers adopt one tool at a time.** Each feature can be turned off. Show its controls where the writer uses them. When one action needs context, ask for it there. A writer checking a paragraph should never have to set up a novel.
- **Keep manuscripts private.** Every feature works offline, including prose checks and export. No AI features, telemetry, or manuscript uploads.

## Outline

An **Outline** is a Markdown note that sets the reading order for a story. A novelist can keep one per novel. A short story writer can start with a handful of bullets. Each indentation level represents a layer of the story.

The [sample Outline](../examples/sample-vault/Writing/Even%20for%20a%20Little%20While.md) for *Even for a Little While* lists three scenes. A writer expanding the story could use the default **Act → Chapter → Scene** levels and try a fourth scene between drafts.

```md
- Act I — The fall of the Great Walls
    - [[The cord]]
        - [[The Fifth Sentinel]]
        - Footsteps on the steps
    - The cathedral
        - [[Behind the barred doors]]
        - [[The open door]]
```

Any bullet can link to a note. The chapter *The cord* and its scenes can all contain prose. A structure note supplies context without adding its text to the manuscript.

The main view shows live word counts. Docking the same Outline in either sidebar switches it to compact story navigation. See [Outline](outline.md) for editing, importing, and sidebar behavior.

When should Varen hear the last townspeople run past? Move *Footsteps on the steps* below *Behind the barred doors* to try the moment after the first creak. The idea can stay unlinked until the writer drafts it. Editing the list by hand changes story order while the drafts keep their names, locations, and contents.

## Compile

Writers choose one of two live manuscript sources.

- **Outline** — Follow the linked Outline’s reading order.
- **Folder** — Follow the file explorer’s current sort order. To arrange selected notes manually, create an Outline.

A **Compile note** records what to include in an edition and how to format it. Writers can preview and export locally. See [Compile](compile.md) for the note format and [architecture](architecture.md) for desktop and mobile export targets.

For a beta read, the writer should be able to change chapter presentation without editing scene text. Preview and export should use the same selection, order, and formatting choices. Flag missing source notes before export so a chapter cannot disappear silently.

## Write

Write adds commands and annotations to Obsidian’s Markdown editor. A writer can mark a passage for revision, leave a comment explaining the problem, and find it again later. Both annotations must make sense in the note’s source.

With an Outline, **Next prose note** and **Previous prose note** follow story order across folders, skipping unlinked items, unresolved links, and structure notes. Commands to create a scene or chapter should let the writer place it in the story without renumbering existing files. Comments and revision tags work on a standalone note.

## Edit

Edit pairs a sidebar with highlighting in the active editor. The writer can turn on syntax highlighting, review prose suggestions, and locate likely misspellings, extra spaces, and unmatched quotation marks. Selecting a finding takes the writer to the passage. The writer decides whether to change the text.

Use local rules and dictionaries. Keep checks independently selectable so a writer can look for broken dialogue punctuation without seeing style advice.

## Wiki

A **wiki entry** is a Markdown note about a character, item, place, or other writer-defined type. A character can begin as a name and a paragraph. Writers can add properties for comparison, create templates by type, and link entries in the body of a note.

Use Bases for browsing and filtering. Just Write should make it easier to create a typed entry, connect it to another entry, or apply a change across selected entries. Preserve individual prose and unrelated properties during bulk updates. A link in the prose counts as a connection even when no property records it.

## Feature review

For every affected workflow, try it offline with unrelated tools disabled. Then disable Just Write, edit the affected Markdown by hand, and reopen it with the plugin enabled. Verify that the changes survive, derived views reflect them, and unrelated notes and paths remain untouched.

## Design references

| Inspiration | What to carry forward |
| --- | --- |
| BYOK Studio | Let a familiar file serve as the place to return to a task. Keep the format open and the workflow adjustable. |
| Inskwell | Let tools share context when useful. Keep each usable with existing notes, including notes created outside the toolkit. |
| Word-Smith | Give writers control over visible tools and highlighting. Keep story organization independent of the file tree. |
| Kanban | Give a readable note a focused interactive view. |
| AtlasVTT | Make the project easy to return to through a polished, purposeful view. |

These references guide design. Writing history, challenges, reports, and modes remain outside the five features described here.
