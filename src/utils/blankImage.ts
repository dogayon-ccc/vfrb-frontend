// A saved render that loads fine but shows nothing (an empty canvas exported as PNG) is as unusable as a 404.

/** Blank = every pixel transparent, or every pixel opaque in one identical colour. A shape on a transparent ground is not blank. Empty input is not blank. */
export function isBlankPixels(d: ArrayLike<number>): boolean {
  if (!d.length) return false;
  let opaque = 0, pixels = 0, uniform = true;
  for (let i = 0; i < d.length; i += 4) {
    pixels++;
    if (d[i + 3] > 8) opaque++;
    if (uniform) for (let j = 0; j < 4; j++) if (Math.abs(d[i + j] - d[j]) > 4) { uniform = false; break; }
  }
  return opaque === 0 || (opaque === pixels && uniform);
}

/**
 * Probes the image on a separate request with CORS so the page can read pixels. Any failure (no CORS header on the
 * storage host, tainted canvas, load error) answers false: an image that cannot be inspected is shown as saved.
 */
export function probeBlank(src: string, size = 24): Promise<boolean> {
  return new Promise(resolve => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = size; c.height = size;
          const ctx = c.getContext('2d');
          if (!ctx) return resolve(false);
          ctx.drawImage(img, 0, 0, size, size);
          resolve(isBlankPixels(ctx.getImageData(0, 0, size, size).data));
        } catch { resolve(false); }
      };
      img.onerror = () => resolve(false);
      img.src = src;
    } catch { resolve(false); }
  });
}
