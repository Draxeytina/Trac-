// Compares the instructions in help.js with the app: every “button name” must be in the app's text, and every
// “Take me there” button must lead somewhere. Run: node tools/check-help.mjs
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), plain = s => s.replace(/~/g, '');
globalThis.window = {}; new Function('window', read('help.js'))(window);
const { TOPICS } = window.HELP;
const app = plain(read('app.js') + read('cloud.js') + read('update.js') + read('pocket.js')), js = read('app.js'), bad = [], seen = new Set();
// Quoted words that are not in the app: Chrome's own menu, and the word the name comes from.
const NOT_OURS = ['Add to Home screen', 'trace'];
for (const [, , L] of TOPICS) for (const x of L) {
  if (seen.has(x)) continue; seen.add(x);
  if (!x.a && !x.s) bad.push(`${x.q}: no answer`);
  for (const [, w] of [x.q, x.a, ...(x.s || []), x.n].join(' ').matchAll(/“([^”]+)”/g)) if (!NOT_OURS.includes(w) && !app.includes(plain(w).replace(/[.,]$/, ''))) bad.push(`${x.q}: the app has no “${w}”`);
  if (x.go) { const [k, v] = x.go.split(':'), has = { home: () => 1, money: () => 1, todo: () => 1, list: () => 1, year: () => /^(look|spend|budget)$/.test(v), set: () => js.includes(`  ['${v}','`) || js.includes(`[['${v}','`), plans: () => v === 'need' || js.includes(`['${v}','`), act: () => new RegExp(`[ ,{]${v}:`).test(js.slice(js.indexOf('const act={'))) }[k]; if (!has?.()) bad.push(`${x.q}: “Take me there” leads nowhere (${x.go})`) }
}
// The answers for someone with a pocket name the buttons of their own page.
const pocket = read('pocket.js'), answers = pocket.slice(pocket.indexOf('const HELP = ['), pocket.indexOf('function answers()')), pages = pocket.replace(answers, '');
for (const [, w] of answers.matchAll(/“([^”]+)”/g)) if (!NOT_OURS.includes(w) && !pages.includes(w)) bad.push(`pocket.js: the page has no “${w}”`);
console.log(bad.length ? bad.join('\n') : `${seen.size} instructions agree with the app`);
process.exit(bad.length ? 1 : 0);
