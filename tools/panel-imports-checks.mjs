// Walks every relative import reachable from PanelWorkspace.tsx and fails on what breaks on another machine or in Vite:
// a path that does not exist, a filename whose letter case differs (Windows hides it, Linux and Railway do not), a name that exists as both .ts and .tsx (Vite silently picks .ts),
// and a named or default import the target file never exports. Run: node tools/panel-imports-checks.mjs [entry.tsx]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const entry = path.resolve(root, process.argv[2] ?? 'src/pages/client/design-studio/PanelWorkspace.tsx');
const EXT = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.css', '.json'];

let pass = 0, fail = 0;
const t = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); };
const rel = p => path.relative(root, p).split(path.sep).join('/');
const src = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

// Case-exact existence: readdir returns the real name on every platform.
const exactFile = p => { try { return fs.readdirSync(path.dirname(p)).includes(path.basename(p)) && fs.statSync(p).isFile(); } catch { return false; } };
const exactDir = p => { try { return fs.readdirSync(path.dirname(p)).includes(path.basename(p)) && fs.statSync(p).isDirectory(); } catch { return false; } };

function resolveSpec(from, spec) {
  const base = path.resolve(path.dirname(from), spec), hits = [];
  if (/\.[a-z]+$/i.test(spec) && EXT.includes(path.extname(spec).toLowerCase())) return { exact: exactFile(base) ? [base] : [], any: fs.existsSync(base) ? [base] : [] };
  for (const e of EXT) { if (exactFile(base + e)) hits.push(base + e); }
  if (!hits.length && exactDir(base)) for (const e of EXT) if (exactFile(path.join(base, 'index' + e))) hits.push(path.join(base, 'index' + e));
  const any = EXT.map(e => base + e).filter(p => fs.existsSync(p));
  return { exact: hits, any };
}

const exportsOf = text => {
  const names = new Set(); let def = false;
  for (const m of text.matchAll(/^export\s+(?:declare\s+)?(?:async\s+)?(?:const|let|var|function\*?|class|type|interface|enum)\s+([A-Za-z0-9_$]+)/gm)) names.add(m[1]);
  // export const A = 1, B = [2, 3]; : every top-level declarator, not only the first
  for (const m of text.matchAll(/^export\s+(?:const|let|var)\s+/gm)) {
    let depth = 0, quote = '', i = m.index + m[0].length, start = i;
    for (; i < text.length; i++) {
      const c = text[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
      if (c === '"' || c === "'" || c === '`') quote = c;
      else if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) depth--;
      else if (depth === 0 && (c === ';' || (c === '\n' && /[;)}\]]\s*$/.test(text.slice(start, i)) ))) break;
      else if (depth === 0 && c === ',') { const nm = text.slice(i + 1).match(/^\s*([A-Za-z0-9_$]+)\s*(?::[^=,;]+)?=/); if (nm) names.add(nm[1]); }
    }
  }
  for (const m of text.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/).pop().trim(); if (n === 'default') def = true; else if (n) names.add(n); }
  if (/^export\s+default\b/m.test(text)) def = true;
  return { names, def, star: /^export\s*\*\s*from/m.test(text) };
};

const importsOf = text => {
  const out = [];
  for (const m of text.matchAll(/(?:^|\n)\s*(import|export)\s+(type\s+)?([^'";]*?)\s+from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
    if (m[1] === 'export' && !/^[{*]/.test(m[3].trim())) continue;
    const clause = m[3].trim(), named = (clause.match(/\{([\s\S]*?)\}/)?.[1] ?? '').split(',').map(s => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()).filter(Boolean);
    const defaultName = m[1] === 'import' && !m[2] ? clause.replace(/\{[\s\S]*\}/, '').replace(/,/g, '').trim() : '';
    out.push({ spec: m[4], named: m[2] ? [] : named, wantsDefault: !!defaultName && !defaultName.startsWith('*'), typeOnly: !!m[2] });
  }
  for (const m of text.matchAll(/(?:^|\n)\s*import\s+['"](\.{1,2}\/[^'"]+)['"]/g)) out.push({ spec: m[1], named: [], wantsDefault: false, typeOnly: false });
  for (const m of text.matchAll(/import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) out.push({ spec: m[1], named: [], wantsDefault: false, typeOnly: false, dynamic: true });
  return out;
};

const seen = new Set(), queue = [entry], problems = [];
let edges = 0;
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  if (!/\.(tsx?|jsx?|mjs)$/.test(file)) continue;
  const text = src(file);
  for (const imp of importsOf(text)) {
    edges++;
    const { exact, any } = resolveSpec(file, imp.spec), where = `${rel(file)} imports '${imp.spec}'`;
    if (!exact.length) { problems.push(any.length ? `${where}: the file exists with different letter case (${any.map(rel).join(', ')}); this resolves on Windows and fails on Linux` : `${where}: no such file`); continue; }
    if (!/\.[a-z]+$/i.test(imp.spec) && exact.filter(p => /\.(ts|tsx|js|jsx)$/.test(p)).length > 1) { problems.push(`${where}: matches both ${exact.map(rel).join(' and ')}; Vite takes the first one`); }
    const target = exact[0];
    if (/\.(tsx?|jsx?|mjs)$/.test(target)) {
      queue.push(target);
      const ex = exportsOf(src(target));
      if (!ex.star) {
        const miss = imp.named.filter(n => !ex.names.has(n));
        if (miss.length) problems.push(`${where}: ${rel(target)} does not export ${miss.join(', ')}`);
        if (imp.wantsDefault && !ex.def) problems.push(`${where}: ${rel(target)} has no default export`);
      }
    }
  }
}
t(`import graph from ${rel(entry)}: ${seen.size} files, ${edges} relative imports`, seen.size > 10 && edges > 20);
t('every relative import resolves to a file with the exact letter case', !problems.some(p => /no such file|letter case/.test(p)), '\n  ' + problems.filter(p => /no such file|letter case/.test(p)).join('\n  '));
t('no extensionless import is ambiguous between .ts and .tsx (the ModelLibrary bug class)', !problems.some(p => /matches both/.test(p)), '\n  ' + problems.filter(p => /matches both/.test(p)).join('\n  '));
t('every named and default import exists in the file it comes from', !problems.some(p => /does not export|no default export/.test(p)), '\n  ' + problems.filter(p => /does not export|no default export/.test(p)).join('\n  '));
const markers = [...seen].filter(f => /^(<<<<<<<|=======|>>>>>>>)( |$)/m.test(src(f)));
t('no conflict markers in any file of the graph', markers.length === 0, markers.map(rel).join(', '));
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
