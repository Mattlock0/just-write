# Compile

Each Compile note describes an independent edition. Multiple editions can use one Outline. See [architecture](architecture.md) for the shared pipeline, preview, platform targets, and saving.

## Example edition

This example builds on the [expanded Outline](outline.md#markdown-contract) for *Even for a Little While*. The edition adds an introduction and leaves out the planned footsteps scene. Detailed YAML keys illustrate the design and can be finalized during implementation.

````md
---
just-write: compile
outline: "[[Even for a Little While]]"
format: docx
remove-heading: matching
---

```just-write
levels:
  Act:
    heading: true
    format: "Act {roman}"
    page-break: true
  Chapter:
    heading: true
    format: "Chapter {number}: {title}"
    page-break: true
  Scene:
    heading: false
    separator: "* * *"
```

# Even for a Little While

![[Copyright]]

%%manuscript%%

![[About the author]]

%%
- [[Introduction]] #unnumbered
- [[Even for a Little While#^jw-steps]] #exclude
%%
````

Keep simple options in Obsidian properties and detailed formatting in the `just-write` YAML fence. Read the insertion marker and exception list before stripping comments. Exclude configuration from output. Insert the manuscript at the standalone `%%manuscript%%` marker. Preserve surrounding Markdown and expand embedded notes. Introductions, preludes, and afterwords belong in the manuscript when they are prose.

## Choose one live source

- **Outline** uses the frontmatter link shown above. Follow the current list, including its unlinked headings. Use an Outline to curate a subset or change order.
- **Folder** replaces the outline property with a vault folder path, for example `folder: Manuscript`. Follow the current file explorer sort and reflect additions, moves, and removals. Include subfolders by default, with recursion optional. Allow folder names as chapter headings, configurable depth-to-level mapping, or a flat sequence. Apply the [same trimming controls as import](outline.md#folder-import) to displayed titles only.

Compile never stores a manual order. Warn about unresolved sources before export. List missing linked notes and let the writer explicitly proceed without them. A planned bullet with no link is a valid heading.

## Exceptions

The inclusion checklist writes only modified items to the commented list. List position carries no ordering information. Use a link for a unique note or an [Outline block reference](outline.md#references-used-by-compile) for a specific occurrence. Read source defaults from frontmatter tags. Tag names are configurable globally.

| Default tag | Effect |
| --- | --- |
| `#exclude` | Omit this item and its entire branch. |
| `#include` | Include an otherwise excluded note or explicitly use a structure note’s text in this edition. |
| `#unnumbered` | Keep the title without consuming a number. |
| `#numbered` | Reverse an inherited numbering exclusion. |

1. An excluded ancestor always wins. Indicate the blocking ancestor in the checklist. A child cannot restore itself.
2. For each independent choice, apply the Compile override first, then source properties, then edition defaults. A source note tagged `structure` contributes no prose by default in either source mode. Its heading and descendants remain eligible.
3. Apply numbering to the surviving sequence. Excluding a chapter removes its scenes and leaves no numbering gap. An unnumbered introduction followed by two numbered chapters yields Introduction, Chapter 1, Chapter 2.

## Presentation

- Configure heading visibility, numbering, page breaks, and separators independently per level. Offer presets and custom templates combining `{title}`, `{number}`, and `{roman}`. Count continuously per level by default or restart when its parent changes.
- Set first-heading removal **only on the Compile note**. Preserve all, remove the first heading when it matches the note title and a replacement is generated (default), or always remove the first heading. Leave source text intact.
- Offer standard manuscript, beta reader, print, ebook, and plain text styling presets plus user-saved presets. Copy applied settings into the edition so later preset edits cannot change it. Any edition can export to any supported format on its platform. Store a preferred format and allow format-specific settings.

## Markdown conversion defaults

| Input | Document |
| --- | --- |
| Outline details, properties, block IDs, control tags, ordinary Obsidian comments | Omit. Preserve unrelated tags. |
| Revision tags and writer comments | Omit by default with separate opt-ins. |
| Internal links | Use visible text, including aliases. |
| External links | Keep clickable where supported. |
| Note and image embeds | Expand note content and include local images. |
| Bold, italic, strikethrough, footnotes | Preserve. |
| Highlights | Keep text without the highlight. |
| Horizontal rules | Use the configured scene separator. |
| Callouts | Render content as a blockquote. |

Apply edition choices consistently in preview and export. Verify with two editions of the same Outline that changing one edition’s exclusions, heading policy, or formatting leaves the other edition and all drafts unchanged.
