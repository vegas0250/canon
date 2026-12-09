import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openStore } from '../src/store.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'canon-'));
const text = (dir, id) => fs.readFileSync(path.join(dir, id), 'utf8');

test('nodes, tree, references', () => {
  const dir = tmp(), s = openStore(dir, 'en');
  const shop = s.createNode({ title: 'Shop' }).id, pages = s.addChild({ parent: shop, title: 'Pages' }).id;
  const home = s.addChild({ parent: pages, title: 'Home' }).id, header = s.addChild({ parent: shop, title: 'Header' }).id;
  s.addLink({ from: home, to: header });
  assert.equal(text(dir, home), '# Home\n\n## Links\n- [[Header]]\n');
  assert.equal(text(dir, shop), '# Shop\n\n## Contains\n- [[Pages]]\n- [[Header]]\n');
  const g = s.graph();
  assert.deepEqual(g.parent, { [pages]: shop, [home]: pages, [header]: shop });
  assert.deepEqual(g.links.filter((l) => l.kind === 'ref'), [{ from: home, to: header, kind: 'ref' }]);

  assert.throws(() => s.addChild({ parent: pages, child: header }), /one parent/); // second parent
  assert.throws(() => s.addChild({ parent: home, child: shop }), /loop/); // cycle
  assert.throws(() => s.createNode({ title: 'home' }), /already exists/);
  assert.throws(() => s.saveNode({ id: '../x.md', text: '# x' }), /No such node/);

  // rename: the file is renamed and links follow
  const top = s.saveNode({ id: header, text: '# Top bar\n\nLogo and cart.\n' }).id;
  assert.equal(top, 'top-bar.md');
  assert.match(text(dir, home), /\[\[Top bar\]\]/);
  assert.match(text(dir, shop), /- \[\[Top bar\]\]/);

  // reference → child: the weaker link is replaced
  s.removeChild({ parent: shop, child: top });
  s.addChild({ parent: home, child: top });
  assert.equal(text(dir, home), '# Home\n\n## Contains\n- [[Top bar]]\n');

  // delete: file goes to trash, links are cleaned
  s.deleteNode({ id: top });
  assert.equal(text(dir, home), '# Home\n');
  assert.equal(fs.readdirSync(path.join(dir, '.canon', 'trash')).length, 1);
  assert.equal(s.graph().nodes.length, 3);
});

test('Russian headings and hand-written files', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'a.md'), '# Магазин\r\n\r\nСм. [[Гость]].\r\n\r\n## Состоит из\r\n- [[Страницы]]\r\n');
  fs.writeFileSync(path.join(dir, 'b.md'), '# Страницы\n');
  fs.writeFileSync(path.join(dir, 'c.md'), '# Гость\n');
  fs.writeFileSync(path.join(dir, 'README.md'), '# not a node\n');
  const s = openStore(dir, 'ru'), g = s.graph();
  assert.equal(g.nodes.length, 3);
  assert.deepEqual(g.links, [{ from: 'a.md', to: 'b.md', kind: 'in' }, { from: 'a.md', to: 'c.md', kind: 'ref' }]);
  s.addChild({ parent: 'a.md', title: 'Правила' });
  assert.match(text(dir, 'a.md'), /## Состоит из\n- \[\[Страницы\]\]\n- \[\[Правила\]\]\n$/);
  s.removeLink({ from: 'a.md', to: 'c.md' });
  assert.match(text(dir, 'a.md'), /См\. Гость\./);
  s.saveLayout({ layout: { 'a.md': { x: 1.4, y: 2, c: 1 }, '../evil.md': { x: 0, y: 0 } } });
  assert.deepEqual(s.graph().layout, { 'a.md': { x: 1, y: 2, c: 1 } });
});
