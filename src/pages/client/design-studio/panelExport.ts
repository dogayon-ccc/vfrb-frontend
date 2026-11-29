// Every visible garment piece as its own PNG with a dashed cut line, in one ZIP. Nothing here is calibrated to a real size.
import { frameSize, bboxOf, type PanelSide, PART_LABEL } from './pilotPanels';
import { loadPanels, paintParts, renderArtLayer, partHidden } from './panelFlat';
import { makeZip } from './print/zipStore';
import type { UvBakedAsset, PanelArt } from './studioAssets';

const SHEET_W = 4096, PAD = 24;
export const NOT_CALIBRATED = 'NOT CALIBRATED: these pieces have no real-world size, DPI, seam allowance or bleed. Do not cut or print production fabric from them.';

const png = (c: HTMLCanvasElement) => new Promise<Uint8Array>((ok, no) => c.toBlob(b => (b ? b.arrayBuffer().then(a => ok(new Uint8Array(a)), no) : no(new Error('png'))), 'image/png'));

export async function panelPiecesZip(asset: UvBakedAsset, colors: Record<string, string>, details: Record<string, { show?: boolean }>, art: PanelArt | null, mirror: boolean): Promise<Blob> {
  const panels = await loadPanels(asset), files: { name: string; data: Uint8Array }[] = [];
  for (const side of ['front', 'back'] as PanelSide[]) {
    const f = asset.frames[side], k = SHEET_W / frameSize(f).w;
    const sheet = document.createElement('canvas'); sheet.width = SHEET_W; sheet.height = Math.round(frameSize(f).h * k);
    const ctx = sheet.getContext('2d')!;
    paintParts(ctx, SHEET_W, { asset, colors, details, panels: panels[side], side });
    const layer = await renderArtLayer(asset, art, side, SHEET_W / 1024);
    if (layer) ctx.drawImage(layer, 0, 0, sheet.width, sheet.height);
    for (const piece of panels[side]) {
      const b = bboxOf(piece.d);
      if (!b || partHidden(asset, details, piece.part)) continue;
      // Sheet pixels: x mirrored from the frame's right edge, y down from its top.
      const x = (f.x1 - b.x1) * k - PAD, y = (b.y0 - f.y0) * k - PAD, w = Math.ceil((b.x1 - b.x0) * k + PAD * 2), h = Math.ceil((b.y1 - b.y0) * k + PAD * 2);
      const out = document.createElement('canvas'); out.width = w; out.height = h;
      const o = out.getContext('2d')!;
      if (mirror) { o.translate(w, 0); o.scale(-1, 1); }
      const place = () => { o.translate(-x, -y); o.scale(k, k); o.translate(f.x1, f.y1); o.scale(-1, 1); };
      const path = new Path2D(piece.d);
      o.save(); place(); o.clip(path); o.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? w : 0, 0); o.drawImage(sheet, -x, -y); o.restore();
      o.save(); place(); o.setLineDash([18 / k, 12 / k]); o.lineWidth = 4 / k; o.strokeStyle = '#111111'; o.stroke(path); o.restore();
      files.push({ name: `${side}-${(PART_LABEL[piece.part] ?? piece.part).toLowerCase().replace(/\s+/g, '-')}${mirror ? '-mirrored' : ''}.png`, data: await png(out) });
    }
  }
  files.push({ name: 'READ-ME.txt', data: new TextEncoder().encode(`${NOT_CALIBRATED}\n\nGarment: ${asset.slug} (${asset.id} ${asset.version})\nThe dashed line is the edge of the preview piece.${mirror ? '\nArtwork is mirrored, as for transfer printing.' : ''}\n`) });
  return new Blob([makeZip(files) as BlobPart], { type: 'application/zip' });
}
