// Graph store over a flat folder of md files: one node = one *.md.
// Two kinds of connection, both written as [[Title]]:
//   - "contains": a list item in the section «## Contains» / «## Состоит из» of the parent — a tree, one parent per node;
//   - a reference: [[Title]] anywhere else in the text (canvas-made ones go to «## Links» / «## Связи»).
// Canvas state (positions, collapsed flags) lives in <dir>/.canon/layout.json; deleted nodes move to <dir>/.canon/trash/.
import fs from 'node:fs';
import path from 'node:path';

const META = '.canon', LEGACY_LAYOUT = '.layout.json';
const HEAD = { in: { ru: '## Состоит из', en: '## Contains' }, ref: { ru: '## Связи', en: '## Links' } };
const MSG = {
  ru: {
    noNode: 'Нет такого узла', needTitle: 'Нужно название', taken: 'Узел «{0}» уже есть', firstLine: 'Первая строка узла — «# Название»',
    self: 'Узел нельзя положить в самого себя', hasParent: '«{0}» уже лежит в «{1}». У узла один родитель — сошлитесь на него или сначала выньте.',
    cycle: '«{0}» сам лежит внутри «{1}» — получится круг.', selfLink: 'Узел нельзя связать с самим собой', node: 'узел',
  },
  en: {
    noNode: 'No such node', needTitle: 'A title is required', taken: 'Node “{0}” already exists', firstLine: 'The first line of a node is “# Title”',
    self: 'A node cannot contain itself', hasParent: '“{0}” is already inside “{1}”. A node has one parent — reference it instead, or take it out first.',
    cycle: '“{0}” is itself inside “{1}” — that would make a loop.', selfLink: 'A node cannot link to itself', node: 'node',
  },
};
const LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isId = (id) => typeof id === 'string' && /^[^\\/]+\.md$/i.test(id) && id.toLowerCase() !== 'readme.md';
export class Fail extends Error {}

export function openStore(root, lang = 'en') {
  root = path.resolve(root);
  const m = MSG[lang] || MSG.en;
  const fail = (key, ...a) => new Fail(a.reduce((s, v, i) => s.replace(`{${i}}`, v), m[key]));
  const files = () => fs.readdirSync(root, { withFileTypes: true }).filter((f) => f.isFile() && isId(f.name)).map((f) => f.name);
  const read = (id) => fs.readFileSync(path.join(root, id), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const write = (id, text) => fs.writeFileSync(path.join(root, id), text.replace(/\n+$/, '') + '\n');
  const titleOf = (text, id) => text.match(/^# (.+)$/m)?.[1].trim() || id.replace(/\.md$/i, '');
  const slug = (t) => t.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '') || m.node;
  const layoutFile = path.join(root, META, 'layout.json');
  const readLayout = () => {
    for (const f of [layoutFile, path.join(root, LEGACY_LAYOUT)]) try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
    return {};
  };
  const writeLayout = (l) => { fs.mkdirSync(path.join(root, META), { recursive: true }); fs.writeFileSync(layoutFile, JSON.stringify(l, null, 1)); };
  const known = (id) => { if (!isId(id) || !fs.existsSync(path.join(root, id))) throw fail('noNode'); return id; }; // only plain file names inside root
  const cleanTitle = (t) => String(t || '').trim().replace(/[\[\]|\r\n]/g, '');
  const freeId = (title) => { let id = slug(title) + '.md'; for (let i = 2; fs.existsSync(path.join(root, id)) || !isId(id); i++) id = `${slug(title)}-${i}.md`; return id; };
  const titleTaken = (title, exceptId) => files().some((f) => f !== exceptId && titleOf(read(f), f).toLowerCase() === title.toLowerCase());

  // ---------- text: a section vs the rest ----------
  const heads = (kind) => Object.values(HEAD[kind]);
  function split(text, kind) { // → [before, section (with its heading) or '', after]
    const lines = text.split('\n'), at = lines.findIndex((l) => heads(kind).includes(l.trim()));
    if (at < 0) return [text, '', ''];
    let end = at + 1; while (end < lines.length && !lines[end].startsWith('## ')) end++;
    return [lines.slice(0, at).join('\n'), lines.slice(at, end).join('\n'), lines.slice(end).join('\n')];
  }
  const join = (parts) => parts.filter((p) => p.trim()).map((p) => p.replace(/^\n+|\n+$/g, '')).join('\n\n') + '\n';
  // remove links to `title`: a list line that is only the link goes away, an inline link becomes plain text
  function strip(text, title) {
    const t = esc(title);
    return text.replace(new RegExp(`^[ \\t]*(?:[-*]|\\d+\\.) \\[\\[${t}(?:\\|[^\\]]+)?\\]\\][ \\t]*\\n?`, 'gim'), '')
      .replace(new RegExp(`\\[\\[${t}(?:\\|([^\\]]+))?\\]\\]`, 'gi'), (a, label) => label || title);
  }
  const emptySection = (s) => s.split('\n').slice(1).every((l) => !l.trim());
  function addTo(text, kind, title) { // append «- [[title]]» to the section, creating it at the end if absent
    const [a, s, b] = split(text, kind);
    return join([a, (s || HEAD[kind][lang] || HEAD[kind].en).replace(/\n+$/, '') + `\n- [[${title}]]`, b]);
  }
  function dropRef(text, title) { // a reference: everything except the «contains» section
    const [a, s, b] = split(text, 'in');
    const rest = [strip(a, title), strip(b, title)].map((p) => { const [x, r, y] = split(p, 'ref'); return r && emptySection(r) ? join([x, y]) : p; });
    return join([rest[0], s, rest[1]]);
  }
  function dropChild(text, title) {
    const [a, s, b] = split(text, 'in'); const r = strip(s, title);
    return join([a, emptySection(r) ? '' : r, b]);
  }
  const hasLink = (text, title) => new RegExp(`\\[\\[${esc(title)}(?:\\|[^\\]]+)?\\]\\]`, 'i').test(text);

  // ---------- graph ----------
  function graph() {
    const nodes = files().map((id) => { const text = read(id); return { id, title: titleOf(text, id), text }; });
    const byTitle = new Map(nodes.map((n) => [n.title.toLowerCase(), n.id]));
    const targets = (text, self) => { const out = []; for (const x of text.matchAll(LINK)) { const to = byTitle.get(x[1].trim().toLowerCase()); if (to && to !== self && !out.includes(to)) out.push(to); } return out; };
    const parent = {}, links = [], kids = {};
    const isAbove = (a, b) => { for (let p = b; p; p = parent[p]) if (p === a) return true; return false; }; // a is b or its ancestor
    for (const n of nodes) { // tree first: the first file that lists a node inside itself is its parent
      kids[n.id] = targets(split(n.text, 'in')[1], n.id);
      for (const k of kids[n.id]) if (!parent[k] && !isAbove(k, n.id)) { parent[k] = n.id; links.push({ from: n.id, to: k, kind: 'in' }); }
    }
    for (const n of nodes) { // everything else is a reference (incl. a second «parent» written by hand)
      const [a, , b] = split(n.text, 'in');
      for (const to of [...kids[n.id].filter((k) => parent[k] !== n.id), ...targets(a + '\n' + b, n.id)])
        if (parent[to] !== n.id && !links.some((l) => l.from === n.id && l.to === to)) links.push({ from: n.id, to, kind: 'ref' });
    }
    return { nodes, links, parent, layout: readLayout(), dir: root };
  }

  function createNode({ title, x, y }) {
    title = cleanTitle(title);
    if (!title) throw fail('needTitle');
    if (titleTaken(title)) throw fail('taken', title);
    const id = freeId(title); write(id, `# ${title}\n`);
    if (Number.isFinite(x) && Number.isFinite(y)) { const l = readLayout(); l[id] = { x: Math.round(x), y: Math.round(y) }; writeLayout(l); }
    return { id };
  }

  return {
    dir: root,
    graph,
    createNode,
    saveNode({ id, text }) {
      known(id); text = String(text ?? '').replace(/\r\n/g, '\n');
      if (!/^# .+$/m.test(text)) throw fail('firstLine');
      const oldTitle = titleOf(read(id), id), title = titleOf(text, id);
      let newId = id;
      if (title !== oldTitle) {
        if (titleTaken(title, id)) throw fail('taken', title);
        newId = freeId(title);
        fs.renameSync(path.join(root, id), path.join(root, newId));
        const re = new RegExp(`\\[\\[${esc(oldTitle)}(\\|[^\\]]+)?\\]\\]`, 'gi'); // links follow the rename
        for (const f of files()) if (f !== newId) { const t = read(f), r = t.replace(re, (a, label) => `[[${title}${label || ''}]]`); if (r !== t) write(f, r); }
        const l = readLayout(); if (l[id]) { l[newId] = l[id]; delete l[id]; writeLayout(l); }
      }
      write(newId, text);
      return { id: newId };
    },
    deleteNode({ id }) {
      known(id); const title = titleOf(read(id), id), trash = path.join(root, META, 'trash');
      fs.mkdirSync(trash, { recursive: true });
      fs.renameSync(path.join(root, id), path.join(trash, `${Date.now()}-${id}`));
      for (const f of files()) { const t = read(f), r = dropRef(dropChild(t, title), title); if (r !== t) write(f, r); }
      const l = readLayout(); delete l[id]; writeLayout(l);
      return {};
    },
    // «contains»: put `child` (or a new node with `title`) inside `parent`
    addChild({ parent, child, title, x, y }) {
      known(parent); const g = graph(), name = (id) => g.nodes.find((n) => n.id === id).title;
      if (!child) child = createNode({ title, x, y }).id;
      else {
        known(child);
        if (child === parent) throw fail('self');
        if (g.parent[child] === parent) return { id: child };
        if (g.parent[child]) throw fail('hasParent', name(child), name(g.parent[child]));
        for (let p = parent; p; p = g.parent[p]) if (p === child) throw fail('cycle', name(parent), name(child));
      }
      const ct = titleOf(read(child), child);
      write(parent, addTo(dropRef(read(parent), ct), 'in', ct)); // a plain reference to the same node is replaced by the stronger link
      return { id: child };
    },
    removeChild({ parent, child }) { known(parent); known(child); write(parent, dropChild(read(parent), titleOf(read(child), child))); return {}; },
    addLink({ from, to }) {
      known(from); known(to); if (from === to) throw fail('selfLink');
      const text = read(from), title = titleOf(read(to), to);
      if (!hasLink(text, title)) write(from, addTo(text, 'ref', title));
      return {};
    },
    removeLink({ from, to }) { known(from); known(to); write(from, dropRef(read(from), titleOf(read(to), to))); return {}; },
    saveLayout({ layout }) {
      const l = {};
      for (const [id, p] of Object.entries(layout || {})) if (isId(id) && Number.isFinite(p?.x) && Number.isFinite(p?.y)) l[id] = { x: Math.round(p.x), y: Math.round(p.y), ...(p.c ? { c: 1 } : {}) };
      writeLayout(l); return {};
    },
    pathOf: (id) => path.join(root, known(id)),
  };
}
export const OPS = ['graph', 'createNode', 'saveNode', 'deleteNode', 'addChild', 'removeChild', 'addLink', 'removeLink', 'saveLayout'];
