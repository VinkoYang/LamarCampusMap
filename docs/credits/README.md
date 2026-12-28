# Credits: what to record for material from outside

Everything in this repository that we did not make ourselves gets an entry here before it is merged: models, textures, motion data, sounds, music, fonts, icons, photos, map data, code libraries, and published methods we implemented from a paper.

## Where it goes

One Markdown file per kind of material in this folder (`map.md`, `people.md`, `audio.md`, …), one table row per item. A new file is listed once, in `files.json`; the page "Credits and sources" (`js/walk/credits.js`, opened from the start page and the Esc menu) reads the files named there, and the service worker keeps them for offline use. A file named there but missing is left out without an error. `by-file.md` maps the folders of this repository to these files: a new folder of outside material gets a row there too.

Each file starts with a `#` title and one paragraph that says in a sentence or two what the file covers; the page shows that paragraph under "In short". Then the table.

## Fields

| Column | What to write |
|---|---|
| File | The file name or title the source gives it, with its version or date if it has one |
| Content | What it is, in a few words |
| Author | The person or organisation to be credited, spelled as they ask |
| Source | Address of the original page, not of a copy or a search result |
| Licence | Exact name and version (for example CC BY 4.0, CC0 1.0, MIT); for a floor plan or a page we only took facts from, say so ("facts only", "traced from the drawing") |
| What we changed | What we did to it: cut, converted, recoloured, simplified, traced. "none" if nothing |
| Used in | Files in this repository, and where a visitor meets it |
| Checked | The day the source and licence were last checked, YYYY-MM-DD |

If the licence prescribes a credit line, copy it word for word into a quote (`> …`) under the table.

## Rules

- No licence stated means no permission. Do not add it.
- Get material from its original source, under its original licence, even if another project led you to it.
- Licences that forbid changes or commercial use (ND, NC): ask the owner of this project first.
- Keep the licence file next to the material when the licence asks for it.
- Lamar University marks are not outside material to be edited: they are never redrawn, changed, or given to an AI tool. Record only the file path and who approved its use.
- Names of shops and other brands appear as plain text only; list them in `marks.md`.
- Unknown facts are written as "to be confirmed", never guessed.

## Template

```markdown
# <Kind of material>

<One or two sentences: what this file covers.>

| File | Content | Author | Source | Licence | What we changed | Used in | Checked |
|---|---|---|---|---|---|---|---|
| <name> | <what it is> | <author> | <address> | <licence and version> | <changes or none> | `<path>` | YYYY-MM-DD |

> <credit line, if the licence asks for one>
```
