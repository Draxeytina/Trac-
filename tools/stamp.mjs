// Gives sw.js a new version made from the files' contents, so phones pick up a change. Run: node tools/stamp.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8');
const files = [...sw.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1] === './' ? 'index.html' : m[1]);
const h = createHash('sha256');
for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
h.update(sw.replace(/VERSION = '[^']*'/, ''));
const v = h.digest('hex').slice(0, 10);
writeFileSync(new URL('sw.js', root), sw.replace(/VERSION = '[^']*'/, `VERSION = '${v}'`));
console.log('version', v);
