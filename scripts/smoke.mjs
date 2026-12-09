// Self-check of the real app: opens a sample graph in a hidden window, exercises canvas + editor, saves a screenshot.
// Usage: npm run smoke   → smoke-out.json, smoke-out.png in the OS temp folder (paths are printed)
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openStore } from '../src/store.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canon-smoke-')), out = path.join(dir, 'smoke-out');
const s = openStore(dir, 'en'), id = {};
const add = (title, parent) => (id[title] = parent ? s.addChild({ parent: id[parent], title }).id : s.createNode({ title }).id);
add('Shop'); add('Pages', 'Shop'); add('Components', 'Shop'); add('Rules', 'Shop');
for (const p of ['Home', 'Product page', 'Cart page', 'Checkout']) add(p, 'Pages');
for (const c of ['Header', 'Product card']) add(c, 'Components');
for (const r of ['Cart', 'Promo code', 'Payment', 'Delivery']) add(r, 'Rules');
s.saveNode({ id: id['Cart page'], text: '# Cart page\n\nWhat the buyer sees before checkout.\n\n## Rules\n- Shows the [[Header]] on top.\n- **Total** follows [[Cart]] and [[Promo code]].\n- Check: an unknown [[Coupon]] shows an error.\n' });
for (const [a, b] of [['Home', 'Header'], ['Home', 'Product card'], ['Checkout', 'Payment'], ['Checkout', 'Delivery'], ['Product page', 'Cart']]) s.addLink({ from: id[a], to: id[b] });

const electron = createRequire(import.meta.url)('electron'); // path to the binary
const r = spawnSync(electron, ['.'], { cwd: path.resolve(import.meta.dirname, '..'), env: { ...process.env, CANON_SMOKE_DIR: dir, CANON_SMOKE_OUT: out }, stdio: 'inherit', timeout: 60000 });
const res = fs.existsSync(out + '.json') ? JSON.parse(fs.readFileSync(out + '.json', 'utf8')) : { error: 'no result (exit ' + r.status + ')' };
console.log(JSON.stringify(res, null, 1)); console.log(out + '.png');
const ok = !res.error && res.nodes === 14 && res.tree === 13 && res.refs === 8 && res.drawn === 14 && res.editor.sameText && res.editor.links === 4 && res.refsShown >= 3 && res.staysOnInsideClick && res.staysOnCanvasDrag && res.closesOnCanvasClick && res.flipped !== undefined;
if (!ok) { console.error('SMOKE FAILED'); process.exit(1); }
console.log('smoke ok');
