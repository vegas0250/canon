// Markdown editor for a node: highlighting, [[link]] marks, title completion after «[[», Ctrl+click to follow a link.
// Bundled into editor.js by `npm run build:editor`.
import { EditorView, keymap, drawSelection, highlightActiveLine, Decoration, ViewPlugin, MatchDecorator } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { history, historyKeymap, defaultKeymap, indentWithTab } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { autocompletion, completionKeymap } from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';

const LINK = /\[\[([^\]|\n]+)(?:\|[^\]\n]+)?\]\]/g;
const style = HighlightStyle.define([
  { tag: t.heading1, fontSize: '1.35em', fontWeight: '700', color: '#1d2228' },
  { tag: t.heading2, fontSize: '1.12em', fontWeight: '700', color: '#2459c4' },
  { tag: [t.heading3, t.heading4, t.heading5, t.heading6], fontWeight: '700', color: '#2459c4' },
  { tag: t.strong, fontWeight: '700' }, { tag: t.emphasis, fontStyle: 'italic' }, { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.monospace, fontFamily: 'ui-monospace, Consolas, monospace', color: '#8a4b08', backgroundColor: '#f6f1e7' },
  { tag: [t.link, t.url], color: '#2f6fed' }, { tag: t.quote, color: '#6b7480', fontStyle: 'italic' },
  { tag: [t.processingInstruction, t.meta, t.contentSeparator], color: '#9aa3ae' }, // #, -, *, > and other marks
]);
const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '14px', border: '1px solid #d9dde3', borderRadius: '6px', backgroundColor: '#fff' },
  '&.cm-focused': { outline: 'none', borderColor: '#2f6fed' },
  '.cm-scroller': { fontFamily: 'system-ui, "Segoe UI", sans-serif', lineHeight: '1.55' },
  '.cm-content': { padding: '10px 4px' }, '.cm-line': { padding: '0 10px' },
  '.cm-activeLine': { backgroundColor: '#f6f8fb' },
  '.cm-wl': { color: '#1e7a46', backgroundColor: '#eaf7ee', borderRadius: '3px', cursor: 'pointer' },
  '.cm-wl-miss': { color: '#c0392b', backgroundColor: '#fdecec', textDecoration: 'underline wavy' },
  '.cm-tooltip-autocomplete': { border: '1px solid #d9dde3', borderRadius: '6px', boxShadow: '0 8px 28px rgba(0,0,0,.16)' },
});

function create(parent, opts) {
  const known = (title) => opts.titles().some((x) => x.toLowerCase() === title.trim().toLowerCase());
  const matcher = new MatchDecorator({ regexp: LINK, decoration: (m) => Decoration.mark({ class: known(m[1]) ? 'cm-wl' : 'cm-wl cm-wl-miss' }) });
  const links = ViewPlugin.fromClass(class {
    constructor(view) { this.deco = matcher.createDeco(view); }
    update(u) { this.deco = u.docChanged || u.viewportChanged ? matcher.updateDeco(u, this.deco) : this.deco; }
  }, { decorations: (v) => v.deco });
  const complete = (ctx) => { // after «[[»: offer node titles
    const m = ctx.matchBefore(/\[\[[^\]\n|]*/); if (!m) return null;
    const closed = ctx.state.sliceDoc(ctx.pos, ctx.pos + 2) === ']]';
    return { from: m.from + 2, validFor: /^[^\]\n|]*$/, options: opts.titles().filter((x) => x !== opts.self?.()).sort((a, b) => a.localeCompare(b)).map((label) => ({ label, type: 'text', apply: closed ? label : label + ']]' })) };
  };
  const save = () => { opts.onSave(); return true; };
  const follow = EditorView.domEventHandlers({ mousedown(e, view) {
    if (!(e.ctrlKey || e.metaKey)) return false;
    const pos = view.posAtCoords({ x: e.clientX, y: e.clientY }); if (pos == null) return false;
    const line = view.state.doc.lineAt(pos);
    for (const m of line.text.matchAll(LINK)) if (line.from + m.index <= pos && pos <= line.from + m.index + m[0].length) { e.preventDefault(); opts.onLink(m[1].trim()); return true; }
    return false;
  } });
  const state = (doc) => EditorState.create({ doc, extensions: [
    history(), drawSelection(), highlightActiveLine(), highlightSelectionMatches(), EditorView.lineWrapping,
    markdown(), syntaxHighlighting(style), links, follow, theme,
    autocompletion({ override: [complete], activateOnTyping: true, icons: false }),
    keymap.of([{ key: 'Mod-Enter', run: save }, { key: 'Mod-s', run: save }, ...completionKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
    EditorView.updateListener.of((u) => { if (u.docChanged) opts.onChange(); }),
  ] });
  const view = new EditorView({ state: state(''), parent });
  return { get: () => view.state.doc.toString(), set: (doc) => view.setState(state(doc)), focus: () => view.focus() }; // a fresh state per node: undo never crosses nodes
}
window.CanonEditor = { create };
