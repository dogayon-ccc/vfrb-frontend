import axios from 'axios';

export type DocKind = 'invoice' | 'receipt';

// The server renders the PDF; the portal only views, saves or prints those exact bytes.
export async function fetchDocument(kind: DocKind, id: number): Promise<Blob> {
  const res = await axios.get(`/api/customer/${kind}s/${id}/document`, { params: { format: 'pdf' }, responseType: 'blob' });
  return res.data as Blob;
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// Open in a new tab. The tab is opened by the click itself (before the request) so the popup blocker allows it.
export function openBlobIn(tab: Window | null, blob: Blob): boolean {
  if (!tab || tab.closed) return false;
  const url = URL.createObjectURL(blob);
  tab.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
