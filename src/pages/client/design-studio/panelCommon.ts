// Constants and small helpers shared by the flat-panel workspace modules.
import type { FabricObject } from 'fabric';
import type { PanelSide } from './pilotPanels';

export const SIDES: PanelSide[] = ['front', 'back'];
export const HEX = /^#[0-9a-f]{6}$/i;
export const PALETTE: [string, string][] = [
  ['Navy', '#1B2A4A'], ['Royal blue', '#2A52A8'], ['Sky blue', '#87CEEB'], ['Forest green', '#006B54'], ['Maroon', '#7A0000'], ['Grey', '#808080'], ['Black', '#111111'],
  ['White', '#FFFFFF'], ['Red', '#C8102E'], ['Yellow', '#FFD100'], ['Orange', '#F57C00'], ['Purple', '#6A1B9A'], ['Teal', '#028090'], ['Pink', '#FFB6C1'],
];
export const MAX_UPLOAD = 4 * 1024 * 1024, UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const TEX_W = 1024;

// A locked piece stays visible and saves, but cannot be picked or dragged on the canvas; the layers list and the bar unlock it.
export const isLocked = (o: unknown): boolean => (o as { locked?: boolean } | null)?.locked === true;
export const lockProps = (locked: boolean) => ({ selectable: !locked, evented: !locked, hasControls: !locked });
export const PANEL_PROPS = ['locked', 'trim', 'layerName'];

export const styleControls = (o: FabricObject) => { o.set({ transparentCorners: false, cornerColor: '#016a77', cornerStrokeColor: '#ffffff', cornerStyle: 'rect', cornerSize: 22, touchCornerSize: 44, borderColor: '#016a77', borderDashArray: [6, 4], padding: 4, snapAngle: 15, snapThreshold: 4 }); o.set(lockProps(isLocked(o))); };

export async function downscaleToDataUrl(file: File, max = 1024): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('unreadable')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}
