# Canon

**Rules for your AI agent as nodes on a canvas — without touching the code.**

[Русская версия](README.ru.md)

Canon is a desktop app that turns a folder of Markdown files into a graph you can see and rearrange. You describe *what* the system must do — pages, components, rules — as small nodes. The agent reads the same files and decides *how*. The folder is the single source of truth: no database, no lock-in, plain `*.md` that lives in git next to the code.

## Why

Instructions for an agent usually end up as one long `AGENTS.md` or as a pile of documents nobody can hold in their head. Canon keeps them small and connected:

- **A node** is one `*.md` file: a title and a few plain-language rules.
- **"Contains"** is a tree: Shop → Pages → Home. A node has exactly one parent, so the picture stays readable.
- **A reference** is any `[[Title]]` in the text: the cart page follows the rule "Promo code". References are many-to-many — the usual source of arrow hell — so Canon hides them until you click a node.

The same three ideas scale from a single `AGENTS.md` to the description of a whole product.

## What you can do

- Open any folder; every `*.md` in it becomes a node (`README.md` is skipped).
- Right-click: create a node, create one inside another, put an existing node inside, take it out, add or remove a reference, delete.
- Drag a node — its whole branch moves with it. Drag the blue dot onto another node to put that node inside.
- Collapse and expand branches; references of hidden nodes are shown on their collapsed parent.
- Click a node to see only its references: outgoing in blue, incoming in brown. "All references" shows the whole web in grey.
- Switch the tree direction: left to right or top to bottom. "Tidy tree" lays everything out again.
- Double-click a node to edit its text with Markdown highlighting. Type `[[` for a list of node titles; Ctrl+click a link to jump to it; unknown links are underlined in red.
- Rename a node by changing its first line — the file is renamed and every link to it follows.
- Edit the files in any other editor too: Canon rereads the folder whenever its window gets focus.
- Interface in English and Russian (View → Language).

## How it is stored

```
my-rules/
  shop.md
  pages.md
  home.md
  ...
  .canon/
    layout.json   node positions and collapsed branches
    trash/        deleted nodes (nothing is erased)
```

```markdown
# Cart page

What the buyer sees before checkout.

## Rules
- The total follows [[Cart]] and [[Promo code]].

## Contains
- [[Order summary]]
```

- The first line `# Title` is the node's name; links are written by title.
- A list under `## Contains` (or `## Состоит из`) is the tree. If a node is listed inside two parents by hand, the first one wins and the second becomes a reference.
- Any other `[[Title]]` is a reference. References made on the canvas are appended to `## Links` (or `## Связи`).
- Add `.canon/trash/` to `.gitignore` if you do not want deleted nodes in the repository.

## Install

Download the installer or the portable zip for Windows from [Releases](https://github.com/vegas0250/canon/releases). The build is not code-signed, so Windows SmartScreen will ask for confirmation on first launch.

## Run from source

```
npm install
npm start          # build the editor bundle and launch
npm test           # graph store tests
npm run smoke      # launch the real app on a sample graph and check it
npm run dist       # Windows installer + zip in dist/
```

Requires Node.js 22+. `npm start -- <folder>` opens a folder directly.

## Under the hood

- Electron; the page is sandboxed and talks to the main process through one narrow bridge (`src/preload.cjs`).
- `src/store.mjs` — all file operations, no dependencies; it accepts only plain file names inside the opened folder.
- `src/renderer/` — the SVG canvas (`app.js`) and a CodeMirror 6 editor (`editor.src.js`).

## Status

Early version (0.1). Windows builds only; macOS and Linux run from source. Nested folders are not read yet — a graph is one flat folder.

## License

[MIT](LICENSE)
