// Studio GLBs and mapping manifests on Cloudinary. Usage: node tools/cloud/studio-assets.mjs [list|upload|verify]
// upload needs CLOUDINARY_URL=cloudinary://KEY:SECRET@CLOUD in the shell only (never in a file in git); it never overwrites or deletes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PREFIX = 'models-v3/studio-assets', CLOUD = process.env.CLOUDINARY_CLOUD || 'jh4fru9j';
const BASE = process.env.STUDIO_BASE || `https://res.cloudinary.com/${CLOUD}/raw/upload/${PREFIX}`;
const CSV = path.join(ROOT, 'docs', 'CLOUDINARY_ASSET_MIGRATION.csv'), LIMIT = 10 * 1024 * 1024;
const sha = (b, alg = 'sha256') => crypto.createHash(alg).update(b).digest('hex');

const dir = path.join(ROOT, 'public', 'studio-assets');
const registry = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'client', 'design-studio', 'studioAssets.ts'), 'utf8');
const files = fs.readdirSync(dir, { recursive: true }).map(f => f.replaceAll('\\', '/'))
  .filter(f => /\.glb$|mapping_manifest\.json$/i.test(f) && !f.startsWith('model-thumbs/')).sort()
  .map(f => { const buf = fs.readFileSync(path.join(dir, f)); return { f, buf, bytes: buf.length, sha: sha(buf), url: `${BASE}/${f}` }; });

const [cmd = 'list'] = process.argv.slice(2);
const pinned = files.filter(x => registry.includes(x.sha)), tooBig = files.filter(x => x.bytes > LIMIT);
console.log(`${files.length} files, ${(files.reduce((n, x) => n + x.bytes, 0) / 1048576).toFixed(1)} MB; ${pinned.length} match a registry hash; ${tooBig.length} over 10 MB`);
tooBig.forEach(x => console.log('TOO BIG', x.f, x.bytes));

if (cmd === 'list') {
  fs.writeFileSync(CSV, ['path,bytes,sha256,public_id,url,in_registry', ...files.map(x => [`public/studio-assets/${x.f}`, x.bytes, x.sha, `${PREFIX}/${x.f}`, x.url, registry.includes(x.sha)].join(','))].join('\n') + '\n');
  console.log('wrote docs/CLOUDINARY_ASSET_MIGRATION.csv');
} else if (cmd === 'upload') {
  const m = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(process.env.CLOUDINARY_URL || '');
  if (!m) { console.error('Set CLOUDINARY_URL first (Cloudinary console: API Keys).'); process.exit(2); }
  const [, key, secret, cloud] = m;
  let failed = 0;
  for (const x of files) {
    const p = { asset_folder: path.posix.dirname(`${PREFIX}/${x.f}`), overwrite: 'false', public_id: `${PREFIX}/${x.f}`, timestamp: String(Math.floor(Date.now() / 1000)) };
    const body = new FormData();
    Object.entries(p).forEach(([k, v]) => body.append(k, v));
    body.append('api_key', key);
    body.append('signature', sha(Object.keys(p).sort().map(k => `${k}=${p[k]}`).join('&') + secret, 'sha1'));
    body.append('file', new Blob([x.buf]), path.posix.basename(x.f));
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/raw/upload`, { method: 'POST', body }), out = await res.json().catch(() => ({}));
    if (!res.ok) failed++;
    console.log(res.ok ? (out.existing ? 'KEPT ' : 'UP   ') : 'FAIL ', x.f, res.ok ? '' : out.error?.message ?? res.status);
  }
  console.log(failed ? `${failed} failed` : 'all uploaded; now run: verify');
  process.exit(failed ? 1 : 0);
} else if (cmd === 'verify') {
  let bad = 0;
  for (const x of files) {
    const res = await fetch(x.url, { headers: { Origin: 'http://localhost:5173' } }).catch(() => null);
    const why = !res ? 'no response' : !res.ok ? `HTTP ${res.status}` : sha(Buffer.from(await res.arrayBuffer())) !== x.sha ? 'different bytes'
      : !res.headers.get('access-control-allow-origin') ? 'no CORS header' : '';
    if (why) { bad++; console.log('BAD', x.f, why); }
  }
  console.log(bad ? `${bad} of ${files.length} not ready: do NOT switch the app over` : `all ${files.length} verified (bytes and CORS)`);
  process.exit(bad ? 1 : 0);
} else { console.error('usage: list | upload | verify'); process.exit(2); }
