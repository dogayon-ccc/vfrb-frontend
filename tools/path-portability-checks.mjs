// Windows and Linux file-URL handling in the tool chain behind logic-checks.mjs. Run: node tools/path-portability-checks.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const rd = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
let pass = 0, fail = 0;
const t = (n, ok) => { ok ? pass++ : (fail++, console.log('FAIL', n)); };

const old = u => new URL(u).pathname.replace(/^\/([A-Z]:)/, '$1');
const cases = [
  ['plain drive path', 'file:///C:/Users/Dave/Projects/VFRB/tools/modelFiles.mjs', 'C:\\Users\\Dave\\Projects\\VFRB\\tools\\modelFiles.mjs'],
  ['space in a folder name', 'file:///C:/Users/Dave%20Mark/Projects/VFRB/tools/modelFiles.mjs', 'C:\\Users\\Dave Mark\\Projects\\VFRB\\tools\\modelFiles.mjs'],
  ['lowercase drive letter', 'file:///c:/Users/Dave/Projects/VFRB/tools/modelFiles.mjs', 'c:\\Users\\Dave\\Projects\\VFRB\\tools\\modelFiles.mjs'],
];
for (const [name, url, want] of cases) t(`fileURLToPath resolves ${name} on Windows`, fileURLToPath(url, { windows: true }) === want);
t('the old pathname/regex form was wrong for a space and a lowercase drive (why it was replaced)', old(cases[1][1]).includes('%20') && old(cases[2][1]).startsWith('/c:'));
t('POSIX paths are unchanged', fileURLToPath('file:///home/dave/vfrb/tools/x.mjs', { windows: false }) === '/home/dave/vfrb/tools/x.mjs');

for (const f of ['modelFiles.mjs', 'asset-audit.mjs', 'customer-account3-checks.mjs']) {
  const src = rd(f);
  t(`${f}: no .pathname regex path hacks`, !/\.pathname\.replace\(/.test(src) && !/import\.meta\.url\)\.pathname/.test(src));
  t(`${f}: uses fileURLToPath`, /fileURLToPath/.test(src));
}
t('customer checks import their bundled output through a file URL (Windows rejects bare C:\\ specifiers)', /import\(pathToFileURL\(out\)\.href\)/.test(rd('customer-account3-checks.mjs')));
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
