const BASE = (import.meta.env.VITE_MODEL_BASE_URL || '').replace(/\/$/, '');

if (!BASE) console.error('VITE_MODEL_BASE_URL is not set: GLB models will 404. Set it in .env.local (restart Vite) or in Vercel env vars (redeploy).');

// Baked Studio meshes and mapping manifests move to external hosting when this is set; unset serves them from the app (the rollback).
const STUDIO = (import.meta.env.VITE_STUDIO_ASSET_BASE_URL || '').replace(/\/$/, '');

// '/models/vfrb-staged/pants.glb' -> Cloudinary URL; non-GLB paths pass through
export function modelUrl(path) {
  if (typeof path === 'string' && STUDIO && /^\/studio-assets\/.+(\.glb|\/mapping_manifest\.json)$/i.test(path)) return STUDIO + path.slice('/studio-assets'.length);
  if (!BASE || typeof path !== 'string') return path;
  if (!path.startsWith('/models/') || !path.toLowerCase().endsWith('.glb')) return path;
  return BASE + decodeURI(path.slice('/models'.length)).replace(/ /g, '-');
}
