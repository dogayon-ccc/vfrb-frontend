// One reference picture from the customer's file: the shared upload checks, then a smaller copy for this tab. Nothing is sent.
import { prepareUpload, fitForCanvas } from './uploadGuard';

export const REFERENCE_ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml';

const readDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result as string);
  r.onerror = () => reject(r.error ?? new Error('Could not read the file.'));
  r.readAsDataURL(file);
});

export interface Reference { ok: boolean; src?: string; name?: string; message?: string }

export async function readReference(file: File): Promise<Reference> {
  try {
    const prep: any = await prepareUpload(file, 'artwork');
    if (!prep.ok) return { ok: false, message: prep.message };
    return { ok: true, src: await readDataUrl(await fitForCanvas(prep.file, 'logo')), name: file.name };
  } catch { return { ok: false, message: 'Could not read that image. Try another file.' }; }
}
