// 3D snapshot and turntable video, composed over the chosen backdrop. Runs only in the browser, on the live viewer.
import { paintBackdrop } from './previewLook';

export const VIDEO_SHAPES = { portrait: { label: '9:16 portrait', w: 720, h: 1280 }, feed: { label: '4:5 feed', w: 864, h: 1080 }, square: { label: '1:1 square', w: 1080, h: 1080 } } as const;
export type VideoShape = keyof typeof VIDEO_SHAPES;
export const VIDEO_SECONDS = [6, 8, 10] as const;

export interface Viewer3D {
  snapshot: (backdrop: string) => string;
  record: (opts: { shape: VideoShape; seconds: number; backdrop: string; onProgress: (p: number) => void; signal: AbortSignal }) => Promise<{ blob: Blob; ext: 'mp4' | 'webm' }>;
}

// The garment fills about 62% of the viewer's height, so the crop keeps at least 74% of that height in width.
export function composite(ctx: CanvasRenderingContext2D, w: number, h: number, source: HTMLCanvasElement, backdrop: string) {
  paintBackdrop(ctx, w, h, backdrop);
  const k = Math.min(h / source.height, w / (source.height * 0.74)), dw = source.width * k, dh = source.height * k;
  ctx.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

export const videoType = (): { mime: string; ext: 'mp4' | 'webm' } | null => {
  if (typeof MediaRecorder === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype)) return null;
  const mime = ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
  return mime ? { mime, ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' } : null;
};

export function download(url: string, name: string) {
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
}
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob); download(url, name); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
