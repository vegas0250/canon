// Canon canvas: nodes are md files of the chosen folder; tree links are always drawn, references show on demand.
const api = window.canon;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const H = 38;
const L = {
  ru: {
    info: '{0} узл. · дерево всегда на виду · ссылок: {1} — видны по клику на узел', pickRef: 'Ссылка от «{0}»: кликни по узлу · Esc — отмена', pickIn: 'Положить внутрь «{0}»: кликни по узлу · Esc — отмена',
    all: 'Все ссылки', allTip: 'Показать сразу все ссылки (серым)', lr: '→ Слева направо', td: '↓ Сверху вниз', oriTip: 'Сменить направление дерева и разложить заново', lay: 'Разместить автоматически', layTip: 'Расставить все узлы деревом заново (ручная расстановка сбросится)', refresh: 'Обновить', refreshTip: 'Перечитать файлы папки с диска', refreshed: 'Обновлено: {0} узл.', fit: 'Показать всё', dirTip: 'Открыть другую папку',
    empty: 'Пусто. Правая кнопка мыши — создать первый узел.', wtext: 'Правила для агента — узлами на канвасе, без правки кода. Выберите папку: каждый *.md в ней станет узлом.', wpick: 'Выбрать папку…', recent: 'Недавние',
    edit: 'Править…', insideNew: 'Внутрь: новый узел', partName: 'Название части', create: 'Создать', putIn: 'Положить внутрь существующий… (клик по узлу)', expand: 'Развернуть ветку', collapse: 'Свернуть ветку', takeOut: 'Вынуть из «{0}»', refTo: 'Сослаться на… (клик по узлу)', dropRef: 'Убрать ссылку', del: 'Удалить узел', newNode: 'Новый узел', name: 'Название', inside: '{0} внутри «{1}»', out: 'Вынуть',
    refGone: 'Ссылка убрана', taken: '«{0}» вынут из «{1}»', deleted: '«{0}» удалён (файл — в .canon/trash/)', orphans: '; его части ({0}) остались без родителя', saved: 'Сохранено',
    cntTip: 'Ссылок у узла: {0} — кликни, чтобы увидеть', portTip: 'Потяни на другой узел — он ляжет внутрь этого', tgOpen: 'Развернуть', tgClose: 'Свернуть', within: 'внутри: {0}',
    close: 'Закрыть', save: 'Сохранить', ext: 'Во внешнем редакторе', extTip: 'Открыть файл узла в программе для .md',
    hint: 'Первая строка — <code># Название</code>. Раздел <code>## Состоит из</code> со списком <code>- [[Узел]]</code> — то, что лежит внутри. Любая другая <code>[[Название]]</code> — ссылка: после <code>[[</code> появится список узлов, Ctrl+клик по ссылке открывает узел. Ctrl+Enter — сохранить.',
  },
  en: {
    info: '{0} nodes · the tree is always visible · references: {1} — click a node to see its own', pickRef: 'Reference from “{0}”: click a node · Esc cancels', pickIn: 'Put inside “{0}”: click a node · Esc cancels',
    all: 'All references', allTip: 'Show every reference at once (grey)', lr: '→ Left to right', td: '↓ Top to bottom', oriTip: 'Change the tree direction and lay it out again', lay: 'Auto-arrange', layTip: 'Lay all nodes out as a tree again (manual placement is reset)', refresh: 'Refresh', refreshTip: 'Reread the folder files from disk', refreshed: 'Refreshed: {0} nodes', fit: 'Fit', dirTip: 'Open another folder',
    empty: 'Empty. Right-click to create the first node.', wtext: 'Rules for your agent as nodes on a canvas — no code editing. Choose a folder: every *.md in it becomes a node.', wpick: 'Choose folder…', recent: 'Recent',
    edit: 'Edit…', insideNew: 'Inside: new node', partName: 'Part title', create: 'Create', putIn: 'Put an existing node inside… (click it)', expand: 'Expand branch', collapse: 'Collapse branch', takeOut: 'Take out of “{0}”', refTo: 'Reference… (click a node)', dropRef: 'Remove reference', del: 'Delete node', newNode: 'New node', name: 'Title', inside: '{0} inside “{1}”', out: 'Take out',
    refGone: 'Reference removed', taken: '“{0}” taken out of “{1}”', deleted: '“{0}” deleted (file is in .canon/trash/)', orphans: '; its parts ({0}) now have no parent', saved: 'Saved',
    cntTip: 'References of this node: {0} — click to see them', portTip: 'Drag onto another node to put it inside this one', tgOpen: 'Expand', tgClose: 'Collapse', within: 'inside: {0}',
    close: 'Close', save: 'Save', ext: 'External editor', extTip: 'Open the node file in the system app for .md',
    hint: 'The first line is <code># Title</code>. A section <code>## Contains</code> with a list of <code>- [[Node]]</code> is what lies inside. Any other <code>[[Title]]</code> is a reference: type <code>[[</code> for a list of nodes, Ctrl+click a link to open it. Ctrl+Enter saves.',
  },
};
let S = { lang: 'en', dir: null, recent: [] };
const t = (k, ...a) => a.reduce((s, v, i) => s.replace(`{${i}}`, v), L[S.lang]?.[k] ?? L.en[k] ?? k);

let G = { nodes: [], links: [], parent: {}, layout: {} }, byId = {}, pos = {}, size = {}, kids = {}, collapsed = new Set(), shown = [];
let view = { x: 0, y: 0, k: 1 }, sel = null, pick = null, editing = null, dirty = false, showAll = false, drag = null, lastTap = {}, ed = null;
let vert = localStorage.getItem('canon-orient') === 'v'; // tree direction: false = left to right, true = top to bottom
const wOf = (title) => Math.max(80, Math.min(320, title.length * 8.2 + 30));
const cv = $('cv'), world = $('world');

// ---------- data ----------
async function call(op, args) { const r = await api.call(op, args); if (r.error) throw new Error(r.error); return r.ok; }
let first = true;
async function load() {
  G = await call('graph'); byId = Object.fromEntries(G.nodes.map((n) => [n.id, n]));
  kids = {}; for (const l of G.links) if (l.kind === 'in') (kids[l.from] ||= []).push(l.to);
  if (first) { for (const [id, p] of Object.entries(G.layout)) if (p.c && byId[id]) collapsed.add(id); }
  let fresh = false, i = 0;
  for (const n of G.nodes) {
    if (pos[n.id]) continue; // this window is the source of truth while it is open
    if (G.layout[n.id]) pos[n.id] = { x: G.layout[n.id].x, y: G.layout[n.id].y };
    else { const c = toWorld(innerWidth / 2, innerHeight / 2); pos[n.id] = { x: c.x - 200 + (i % 4) * 150, y: c.y - 120 + Math.floor(i / 4) * 80 }; i++; fresh = true; }
  }
  for (const id of Object.keys(pos)) if (!byId[id]) { delete pos[id]; collapsed.delete(id); }
  if (sel && !byId[sel]) sel = null;
  if (editing && !byId[editing]) closePanel(true);
  const noLayout = first && G.nodes.length > 1 && !Object.keys(G.layout).length; // a folder never opened before: start from a tidy tree
  render(); if (noLayout) treeLayout(); else if (fresh) saveLayout();
  if (first) { first = false; fit(); }
}
let saveT = null;
function saveLayout() {
  clearTimeout(saveT);
  saveT = setTimeout(() => call('saveLayout', { layout: Object.fromEntries(Object.entries(pos).map(([id, p]) => [id, { ...p, c: collapsed.has(id) ? 1 : 0 }])) }).catch((e) => toast(e.message)), 250);
}
function toast(msg) { const el = $('toast'); el.textContent = msg; el.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => (el.style.display = 'none'), 3600); }

// ---------- tree ----------
const under = (id) => [id, ...(kids[id] || []).flatMap(under)];
const leaf = (id) => !kids[id];
const isHidden = (id) => { for (let p = G.parent[id]; p; p = G.parent[p]) if (collapsed.has(p)) return true; return false; };
const seenAs = (id) => { let v = id; for (let p = G.parent[id]; p; p = G.parent[p]) if (collapsed.has(p)) v = p; return v; }; // a hidden node is represented by its collapsed ancestor
function treeLayout() { // tidy tree along the chosen direction; ignores collapsing so expanding never overlaps
  const D = vert ? 110 : 250, GAP = vert ? 22 : 14; let cur = 0; // D: step between levels; cur: running offset across them
  const span = (id) => (vert ? wOf(byId[id].title) : H);
  const at = (depth, across) => (vert ? { x: across, y: depth * D } : { x: depth * D, y: across });
  const place = (id, depth) => {
    const ch = kids[id] || []; let a;
    if (vert && ch.length && ch.every(leaf)) { // top-down: a node whose parts are all leaves lists them in a column under itself, else the row gets too wide
      const from = cur, pw = span(id);
      ch.forEach((c, i) => (pos[c] = { x: from + 24 + span(c) / 2, y: depth * D + 62 + i * 46 }));
      cur = from + Math.max(pw, 24 + Math.max(...ch.map(span))) + GAP; pos[id] = at(depth, from + pw / 2); return from + pw / 2;
    }
    if (!ch.length) { a = cur + span(id) / 2; cur += span(id) + GAP; }
    else { const from = cur, as = ch.map((c) => place(c, depth + 1)); a = (as[0] + as.at(-1)) / 2; cur = Math.max(cur, from + span(id) + GAP); }
    pos[id] = at(depth, a); return a;
  };
  const roots = G.nodes.filter((n) => !G.parent[n.id]).map((n) => n.id);
  for (const r of roots.filter((r) => kids[r])) { place(r, 0); cur += GAP * 2; }
  let c2 = 0; // nodes outside any tree: a row (or column) before the first level
  for (const r of roots.filter((r) => !kids[r])) { pos[r] = at(-1, c2 + span(r) / 2); c2 += span(r) + GAP; }
  saveLayout(); render(); fit();
}
function setOrient(v) { vert = v; localStorage.setItem('canon-orient', v ? 'v' : 'h'); treeLayout(); }
function fit() {
  const ids = G.nodes.map((n) => n.id).filter((id) => !isHidden(id)); if (!ids.length) return;
  const xs = ids.map((id) => pos[id].x), ys = ids.map((id) => pos[id].y), pad = 110, right = editing ? 460 : 0;
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  const k = Math.max(0.25, Math.min(1, (innerWidth - right) / (x1 - x0), (innerHeight - 40) / (y1 - y0)));
  view = { k, x: (innerWidth - right) / 2 - ((x0 + x1) / 2) * k, y: (innerHeight + 40) / 2 - ((y0 + y1) / 2) * k }; applyView();
}

// ---------- geometry ----------
const toWorld = (sx, sy) => ({ x: (sx - view.x) / view.k, y: (sy - view.y) / view.k });
function applyView() { world.setAttribute('transform', `translate(${view.x},${view.y}) scale(${view.k})`); cv.style.backgroundSize = `${22 * view.k}px ${22 * view.k}px`; cv.style.backgroundPosition = `${view.x}px ${view.y}px`; }
function border(a, p) { // point where the segment centre(a) → p leaves the box of node a
  const c = pos[a], w = size[a] / 2 + 3, h = H / 2 + 3, dx = p.x - c.x, dy = p.y - c.y;
  if (!dx && !dy) return { ...c };
  const k = Math.min(w / Math.abs(dx || 1e-9), h / Math.abs(dy || 1e-9));
  return { x: c.x + dx * k, y: c.y + dy * k };
}
function edgePath(l) {
  const a = pos[l.from], b = pos[l.to];
  if (l.kind === 'in' && vert && b.y - a.y > H && kids[l.from].every(leaf)) { // column of leaves: down the parent's left side, then right into the child
    const x = a.x - size[l.from] / 2 + 12, x2 = b.x - size[l.to] / 2;
    if (x2 > x) return `M${x},${a.y + H / 2} V${b.y} H${x2}`;
  }
  if (l.kind === 'in' && vert && b.y - a.y > H + 20) { // child below: from the bottom edge to the top edge
    const y1 = a.y + H / 2, y2 = b.y - H / 2, m = (y1 + y2) / 2;
    return `M${a.x},${y1} C${a.x},${m} ${b.x},${m} ${b.x},${y2}`;
  }
  if (l.kind === 'in' && !vert && b.x - a.x > (size[l.from] + size[l.to]) / 2 + 20) { // child to the right: a soft elbow from side to side
    const x1 = a.x + size[l.from] / 2, x2 = b.x - size[l.to] / 2, m = (x1 + x2) / 2;
    return `M${x1},${a.y} C${m},${a.y} ${m},${b.y} ${x2},${b.y}`;
  }
  const p1 = border(l.from, b), p2 = border(l.to, a);
  if (l.kind === 'in') return `M${p1.x},${p1.y} L${p2.x},${p2.y}`;
  const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2, dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy) || 1, bend = Math.min(40, len * 0.12); // references arc a little, so they do not lie on tree lines
  return `M${p1.x},${p1.y} Q${mx - (dy / len) * bend},${my + (dx / len) * bend} ${p2.x},${p2.y}`;
}

// ---------- render ----------
function visibleLinks() {
  const out = [], seen = new Set();
  for (const l of G.links) {
    if (l.kind === 'in') { if (!isHidden(l.to)) out.push({ ...l }); continue; }
    const from = seenAs(l.from), to = seenAs(l.to), mine = sel && (from === sel || to === sel);
    if (from === to || (!showAll && !mine) || seen.has(from + '>' + to)) continue;
    seen.add(from + '>' + to); out.push({ from, to, kind: 'ref', real: l, mine, back: mine && to === sel });
  }
  return out;
}
function render() {
  $('empty').style.display = G.nodes.length ? 'none' : 'flex';
  const refs = G.links.filter((l) => l.kind === 'ref');
  $('info').textContent = pick ? t(pick.kind === 'ref' ? 'pickRef' : 'pickIn', byId[pick.id]?.title) : t('info', G.nodes.length, refs.length);
  $('bori').textContent = t(vert ? 'td' : 'lr');
  $('ball').classList.toggle('on', showAll); cv.classList.toggle('pick', !!pick);
  shown = visibleLinks();
  const near = new Set(shown.filter((l) => l.mine).flatMap((l) => [l.from, l.to]));
  const cnt = {}; for (const l of refs) { cnt[l.from] = (cnt[l.from] || 0) + 1; cnt[l.to] = (cnt[l.to] || 0) + 1; }
  $('nodes').innerHTML = G.nodes.filter((n) => !isHidden(n.id)).map((n) => {
    const w = size[n.id] = wOf(n.title), k = kids[n.id]?.length || 0, col = collapsed.has(n.id), all = under(n.id).length - 1;
    const cls = n.id === sel ? 'sel' : near.has(n.id) ? 'near' : sel && near.size > 1 ? 'dim' : '';
    return `<g class="node ${cls}" data-id="${esc(n.id)}" transform="translate(${pos[n.id].x},${pos[n.id].y})"><rect class="box" x="${-w / 2}" y="${-H / 2}" width="${w}" height="${H}" rx="9"/><text text-anchor="middle" dy="5">${esc(n.title.length > 36 ? n.title.slice(0, 35) + '…' : n.title)}</text>` +
      (cnt[n.id] ? `<text class="cnt" x="${w / 2 - 4}" y="${-H / 2 - 4}" text-anchor="end">↗ ${cnt[n.id]}<title>${esc(t('cntTip', cnt[n.id]))}</title></text>` : '') +
      (k ? `<g class="tg" data-tg="${esc(n.id)}" transform="translate(${vert ? -(col ? 17 : 9) : w / 2 + 4},${vert ? H / 2 + 4 : -9})"><rect width="${col ? 34 : 18}" height="18" rx="9"/><text x="${col ? 17 : 9}" y="13" text-anchor="middle">${col ? '▸ ' + all : '▾'}</text><title>${esc(t(col ? 'tgOpen' : 'tgClose'))} (${esc(t('within', all))})</title></g>` : '') +
      `<circle class="port" data-port="${esc(n.id)}" cx="${vert ? w / 2 : 0}" cy="${vert ? 0 : H / 2}" r="6"><title>${esc(t('portTip'))}</title></circle></g>`;
  }).join('');
  $('edges').innerHTML = shown.map((l, i) => `<g class="edge ${l.kind} ${l.kind === 'ref' ? (l.mine ? (l.back ? 'back' : '') : 'all') : sel && near.size > 1 ? 'dim' : ''}" data-edge="${i}"><path class="vis" d="${edgePath(l)}"/><path class="hit" d="${edgePath(l)}"><title>${esc(byId[l.from].title)} ${l.kind === 'in' ? '⊃' : '→'} ${esc(byId[l.to].title)}</title></path></g>`).join('');
}
function moveNodes(ids) { // cheap update while dragging: nodes and their edges follow the pointer
  const set = new Set(ids);
  for (const id of ids) document.querySelector(`.node[data-id="${CSS.escape(id)}"]`)?.setAttribute('transform', `translate(${pos[id].x},${pos[id].y})`);
  shown.forEach((l, i) => { if (set.has(l.from) || set.has(l.to)) document.querySelectorAll(`.edge[data-edge="${i}"] path`).forEach((p) => p.setAttribute('d', edgePath(l))); });
}

// ---------- pointer: drag node (with its subtree) / drag «inside» link / pan ----------
const nodeAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.node')?.dataset.id || null;
cv.addEventListener('pointerdown', (e) => {
  closeMenu(); if (e.button !== 0) return;
  const port = e.target.closest('[data-port]'), tg = e.target.closest('[data-tg]'), node = e.target.closest('.node');
  if (pick) { const to = node?.dataset.id, p = pick; pick = null; if (to && to !== p.id) (p.kind === 'ref' ? link(p.id, to) : putInside(p.id, to)); else render(); return; }
  if (tg) { toggle(tg.dataset.tg); return; }
  const w = toWorld(e.clientX, e.clientY);
  if (port) drag = { kind: 'link', id: port.dataset.port };
  else if (node) { const id = node.dataset.id, ids = under(id); drag = { kind: 'node', id, ids, start: w, from: Object.fromEntries(ids.map((x) => [x, { ...pos[x] }])), moved: false }; }
  else { drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false }; cv.classList.add('pan'); }
  try { cv.setPointerCapture(e.pointerId); } catch {}
});
cv.addEventListener('pointermove', (e) => {
  if (!drag) return; const w = toWorld(e.clientX, e.clientY);
  if (drag.kind === 'node') { const dx = w.x - drag.start.x, dy = w.y - drag.start.y; if (!drag.moved && Math.hypot(dx, dy) * view.k < 3) return; drag.moved = true; for (const id of drag.ids) pos[id] = { x: drag.from[id].x + dx, y: drag.from[id].y + dy }; moveNodes(drag.ids); }
  else if (drag.kind === 'pan') { view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; drag.moved = true; applyView(); }
  else { const a = border(drag.id, w); $('temp').setAttribute('d', `M${a.x},${a.y} L${w.x},${w.y}`); const over = nodeAt(e); document.querySelectorAll('.node.drop').forEach((n) => n.classList.remove('drop')); if (over && over !== drag.id) document.querySelector(`.node[data-id="${CSS.escape(over)}"]`)?.classList.add('drop'); }
});
cv.addEventListener('pointerup', (e) => {
  if (!drag) return; const d = drag; drag = null; cv.classList.remove('pan'); try { cv.releasePointerCapture(e.pointerId); } catch {}
  if (d.kind === 'node') {
    if (d.moved) saveLayout();
    // own double-click: selecting re-renders the node, so the browser's dblclick never arrives
    else if (lastTap.id === d.id && e.timeStamp - lastTap.t < 400) { lastTap = {}; openPanel(d.id); }
    else { lastTap = { id: d.id, t: e.timeStamp }; sel = d.id; render(); }
  } else if (d.kind === 'pan') { if (!d.moved) { if (editing) closePanel(); if (sel) { sel = null; render(); } } } // a click on empty canvas (not a drag) drops the selection and closes the editor; unsaved text is saved first
  else { $('temp').setAttribute('d', ''); const to = nodeAt(e); if (to && to !== d.id) putInside(d.id, to); else render(); }
});
cv.addEventListener('wheel', (e) => {
  e.preventDefault(); const k = Math.min(2.5, Math.max(0.2, view.k * (e.deltaY < 0 ? 1.1 : 1 / 1.1))), w = toWorld(e.clientX, e.clientY);
  view = { k, x: e.clientX - w.x * k, y: e.clientY - w.y * k }; applyView();
}, { passive: false });

// ---------- actions ----------
async function act(fn, ok) { try { await fn(); await load(); if (ok) toast(ok); } catch (e) { toast(e.message); await load().catch(() => {}); } }
const link = (from, to) => act(() => call('addLink', { from, to }));
const unlink = (from, to) => act(() => call('removeLink', { from, to }), t('refGone'));
const putInside = (parent, child) => act(() => call('addChild', { parent, child }));
const takeOut = (parent, child) => act(() => call('removeChild', { parent, child }), t('taken', byId[child].title, byId[parent].title));
function toggle(id) { collapsed.has(id) ? collapsed.delete(id) : collapsed.add(id); if (sel && isHidden(sel)) sel = id; saveLayout(); render(); }
async function createNode(title, p, parent) {
  try {
    const r = parent ? await call('addChild', { parent, title, x: p.x, y: p.y }) : await call('createNode', { title, x: p.x, y: p.y });
    pos[r.id] = { ...p }; if (parent) collapsed.delete(parent); sel = r.id; await load(); return true;
  } catch (e) { toast(e.message); return false; }
}
function removeNode(id) { const title = byId[id].title, k = kids[id]?.length; if (editing === id) closePanel(true); act(() => call('deleteNode', { id }), t('deleted', title) + (k ? t('orphans', k) : '')); }

// ---------- context menu ----------
const menu = $('menu');
function closeMenu() { menu.style.display = 'none'; menu.innerHTML = ''; }
function openMenu(e, html, wire) {
  menu.innerHTML = html; menu.style.display = 'block';
  menu.style.left = Math.max(4, Math.min(e.clientX, innerWidth - menu.offsetWidth - 8)) + 'px'; menu.style.top = Math.max(4, Math.min(e.clientY, innerHeight - menu.offsetHeight - 8)) + 'px';
  wire(); menu.querySelector('input')?.focus();
}
const on = (q, fn) => menu.querySelectorAll(q).forEach((b) => b.addEventListener('click', () => { const d = b.dataset; closeMenu(); fn(d); }));
const newForm = (ph) => `<form><input placeholder="${esc(ph)}" maxlength="80"><button>${esc(t('create'))}</button></form>`;
cv.addEventListener('contextmenu', (e) => {
  e.preventDefault(); const node = e.target.closest('.node'), edge = e.target.closest('.edge'), w = toWorld(e.clientX, e.clientY);
  if (node) {
    const id = node.dataset.id, par = G.parent[id]; sel = id; render();
    const refs = G.links.filter((l) => l.kind === 'ref' && (l.from === id || l.to === id));
    openMenu(e, `<div class="h">${esc(byId[id].title)}</div><button data-a="edit">${esc(t('edit'))}</button>` +
      `<hr><div class="h">${esc(t('insideNew'))}</div>${newForm(t('partName'))}` +
      `<button data-a="pin">${esc(t('putIn'))}</button>` +
      (kids[id] ? `<button data-a="tg">${esc(t(collapsed.has(id) ? 'expand' : 'collapse'))}</button>` : '') +
      (par ? `<button data-a="out">${esc(t('takeOut', byId[par].title))}</button>` : '') +
      `<hr><button data-a="pref">${esc(t('refTo'))}</button>` +
      (refs.length ? `<div class="h">${esc(t('dropRef'))}</div>` : '') +
      refs.map((l) => `<button data-a="un" data-from="${esc(l.from)}" data-to="${esc(l.to)}">${l.from === id ? '→ ' + esc(byId[l.to].title) : '← ' + esc(byId[l.from].title)}</button>`).join('') +
      `<hr><button class="d" data-a="del">${esc(t('del'))}</button>`, () => {
      on('[data-a=edit]', () => openPanel(id)); on('[data-a=tg]', () => toggle(id)); on('[data-a=out]', () => takeOut(par, id));
      on('[data-a=pin]', () => { pick = { id, kind: 'in' }; render(); }); on('[data-a=pref]', () => { pick = { id, kind: 'ref' }; render(); });
      on('[data-a=un]', (d) => unlink(d.from, d.to)); on('[data-a=del]', () => removeNode(id));
      menu.querySelector('form').addEventListener('submit', async (ev) => {
        ev.preventDefault(); const title = menu.querySelector('input').value.trim(), n = (kids[id] || []).length; if (!title) return;
        const p = vert ? { x: pos[id].x - size[id] / 2 + 24 + wOf(title) / 2, y: pos[id].y + 62 + n * 46 } : { x: pos[id].x + 250, y: pos[id].y + n * 52 };
        if (await createNode(title, p, id)) closeMenu();
      });
    });
  } else if (edge) {
    const l = shown[+edge.dataset.edge];
    if (l.kind === 'in') openMenu(e, `<div class="h">${esc(t('inside', byId[l.to].title, byId[l.from].title))}</div><button class="d" data-a="out">${esc(t('out'))}</button>`, () => on('[data-a=out]', () => takeOut(l.from, l.to)));
    else openMenu(e, `<div class="h">${esc(byId[l.real.from].title)} → ${esc(byId[l.real.to].title)}</div><button class="d" data-a="un">${esc(t('dropRef'))}</button>`, () => on('[data-a=un]', () => unlink(l.real.from, l.real.to)));
  } else {
    openMenu(e, `<div class="h">${esc(t('newNode'))}</div>${newForm(t('name'))}`, () => {
      menu.querySelector('form').addEventListener('submit', async (ev) => { ev.preventDefault(); const title = menu.querySelector('input').value.trim(); if (title && await createNode(title, w)) closeMenu(); });
    });
  }
});
document.addEventListener('pointerdown', (e) => { if (menu.style.display === 'block' && !menu.contains(e.target) && !cv.contains(e.target)) closeMenu(); });

// ---------- node editor ----------
function editor() {
  return ed ||= window.CanonEditor.create($('pedit'), {
    titles: () => G.nodes.map((n) => n.title), self: () => byId[editing]?.title,
    onChange: () => { dirty = true; }, onSave: savePanel,
    onLink: (title) => { const n = G.nodes.find((x) => x.title.toLowerCase() === title.toLowerCase()); if (n) openPanel(n.id); },
  });
}
async function openPanel(id) {
  if (editing && editing !== id && dirty && !(await savePanel())) return; // unsaved text is saved before switching; on an error we stay
  if (!byId[id]) return;
  openSeq++; editing = id; sel = id; $('ptitle').textContent = byId[id].title; editor().set(byId[id].text); dirty = false; $('err').textContent = ''; $('panel').classList.add('open'); render(); editor().focus();
}
let openSeq = 0; // a late «save, then close» must not close a panel opened meanwhile
function closePanel(force) { if (!force && dirty) { const seq = openSeq; savePanel().then((ok) => ok && seq === openSeq && closePanel(true)); return; } editing = null; dirty = false; $('panel').classList.remove('open'); }
async function savePanel() {
  try {
    const was = editing, r = await call('saveNode', { id: was, text: editor().get() });
    if (pos[was] && r.id !== was) { pos[r.id] = pos[was]; if (collapsed.delete(was)) collapsed.add(r.id); }
    if (editing === was) editing = r.id; if (sel === was) sel = r.id;
    dirty = false; await load(); $('ptitle').textContent = byId[editing]?.title || ''; $('err').textContent = ''; saveLayout(); toast(t('saved')); return true;
  } catch (e) { $('err').textContent = e.message; return false; }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !e.defaultPrevented) { if (menu.style.display === 'block') closeMenu(); else if (pick) { pick = null; render(); } else if (editing) closePanel(); }
});
window.addEventListener('focus', () => { if (S.dir && !drag) load().catch(() => {}); }); // files may have been edited outside

// ---------- start ----------
async function init() {
  S = await api.state(); document.documentElement.lang = S.lang;
  const text = { bref: 'refresh', ball: 'all', blay: 'lay', bfit: 'fit', empty: 'empty', wtext: 'wtext', wpick: 'wpick', pclose: 'close', psave: 'save', pext: 'ext' };
  for (const [id, k] of Object.entries(text)) $(id).textContent = t(k);
  for (const [id, k] of Object.entries({ bref: 'refreshTip', ball: 'allTip', bori: 'oriTip', blay: 'layTip', bdir: 'dirTip', pext: 'extTip' })) $(id).title = t(k);
  $('phint').innerHTML = t('hint');
  $('ball').addEventListener('click', () => { showAll = !showAll; render(); });
  $('bori').addEventListener('click', () => setOrient(!vert)); $('blay').addEventListener('click', treeLayout); $('bfit').addEventListener('click', fit);
  $('bref').addEventListener('click', () => load().then(() => toast(t('refreshed', G.nodes.length)), (e) => toast(e.message)));
  $('bdir').addEventListener('click', () => api.pick()); $('wpick').addEventListener('click', () => api.pick());
  $('pclose').addEventListener('click', () => closePanel()); $('psave').addEventListener('click', savePanel); $('pext').addEventListener('click', () => editing && api.openFile(editing));
  if (!S.dir) {
    $('welcome').style.display = 'flex';
    $('wrecent').innerHTML = S.recent.length ? `<div class="h">${esc(t('recent'))}</div>` + S.recent.map((d, i) => `<button data-i="${i}">${esc(d)}</button>`).join('') : '';
    $('wrecent').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => api.openDir(S.recent[+b.dataset.i])));
    return;
  }
  $('bdir').textContent = '📁 ' + S.dir.split(/[\\/]/).filter(Boolean).pop();
  view = { x: innerWidth / 2, y: innerHeight / 2, k: 1 }; applyView(); await load();
}
const ready = init().catch((e) => toast(e.message));

// self-check used by scripts/smoke.mjs (never called in normal use)
window.__smoke = async () => {
  await ready; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = { nodes: G.nodes.length, tree: G.links.filter((l) => l.kind === 'in').length, refs: G.links.filter((l) => l.kind === 'ref').length, drawn: document.querySelectorAll('.node').length };
  const outRefs = (id) => G.links.filter((l) => l.kind === 'ref' && l.from === id).length;
  const withRef = G.nodes.map((n) => n.id).sort((a, b) => outRefs(b) - outRefs(a))[0]; // the node with most references
  await openPanel(withRef); await wait(300);
  out.editor = { title: $('ptitle').textContent, lines: document.querySelectorAll('.cm-line').length, links: document.querySelectorAll('.cm-wl').length, headings: document.querySelectorAll('.cm-line span[class]').length, sameText: editor().get() === byId[withRef].text };
  out.refsShown = shown.filter((l) => l.mine).length;
  $('ptitle').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); out.staysOnInsideClick = !!editing;
  const ev = (type, x) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: 700 }));
  ev('pointerdown', 30); ev('pointermove', 90); ev('pointerup', 90); out.staysOnCanvasDrag = !!editing; // dragging the canvas keeps the editor
  ev('pointerdown', 30); ev('pointerup', 30); out.closesOnCanvasClick = !editing && !$('panel').classList.contains('open') && !sel;
  $('bref').click(); await wait(200); out.buttons = ['bref', 'blay'].map((id) => $(id).textContent);
  setOrient(!vert); out.flipped = vert; setOrient(!vert); fit(); await wait(400);
  return out;
};
