import { SHADE_OPACITY } from './studioAssets';
// Picker thumbnail drawn from the asset's own baked flat panels (pieces, colours and relief shade), the same pieces the flat-panel editor opens with.
// Rendered once to an image, so it sizes like every other thumbnail (object-fit) and costs no live SVG per card.
import { useEffect, useState } from 'react';
import { frameSize, type SvgPanel } from './pilotPanels';
import { loadPanels, paintParts, partColorOf } from './panelFlat';
import type { UvBakedAsset } from './studioAssets';

const W = 360, PAD = 28, panelCache = new Map<string, Promise<SvgPanel[]>>(), urlCache = new Map<string, string>();
const front = (a: UvBakedAsset) => { if (!panelCache.has(a.id)) panelCache.set(a.id, loadPanels(a).then(p => p.front)); return panelCache.get(a.id)!; };
const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const canvasOf = (h: number) => Object.assign(document.createElement('canvas'), { width: W + 2 * PAD, height: h + 2 * PAD });

async function render(asset: UvBakedAsset, colors: Record<string, string>): Promise<string> {
  const panels = await front(asset), { w, h } = frameSize(asset.frames.front), H = Math.round((W * h) / w);
  const flat = canvasOf(H), ctx = flat.getContext('2d')!;
  ctx.translate(PAD, PAD);
  paintParts(ctx, W, { asset, colors, details: {}, panels, side: 'front' });
  const shade = asset.shade?.front;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!shade) return flat.toDataURL();
  // Shade multiplied over the colours, then kept only where a piece is painted.
  const out = canvasOf(H), o = out.getContext('2d')!;
  o.drawImage(flat, 0, 0); o.globalCompositeOperation = 'multiply'; o.globalAlpha = SHADE_OPACITY; o.drawImage(await loadImg(shade), PAD, PAD, W, H); o.globalAlpha = 1;
  o.globalCompositeOperation = 'destination-in'; o.drawImage(flat, 0, 0);
  return out.toDataURL();
}

export default function PanelThumb({ asset, colors, fallback }: { asset: UvBakedAsset; colors: Record<string, string>; fallback: React.ReactNode }) {
  const key = `${asset.id}|${[...new Set(asset.parts.map(p => partColorOf(asset, colors, p.node)))].join()}`, [url, setUrl] = useState<string | null>(urlCache.get(key) ?? null);
  useEffect(() => {
    let live = true; const hit = urlCache.get(key); if (hit) { setUrl(hit); return; }
    setUrl(null);
    render(asset, colors).then(u => { urlCache.set(key, u); if (live) setUrl(u); }, () => { panelCache.delete(asset.id); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return url ? <img className="ds-panel-img" src={url} alt="" decoding="async" draggable={false} /> : <>{fallback}</>;
}
