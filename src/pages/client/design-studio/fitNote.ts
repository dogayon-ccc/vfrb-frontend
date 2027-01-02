// What choosing a fit really changes, read from the same lookup that picks the 3D model, so the note can never contradict the preview.
export type FitModel = { id?: string } | null | undefined;

export function fitNote(fits: readonly string[], current: string, modelOf: (fit: string) => FitModel): string {
  if (fits.length < 2) return '';
  const ids = fits.map(f => modelOf(f)?.id ?? null);
  if (ids.every(id => id === null)) return 'sizing only; no 3D preview for this garment';
  if (new Set(ids).size === 1) return 'sizing only; every fit shares one 3D preview';
  return modelOf(current) ? 'each fit has its own pattern and 3D preview' : 'each fit has its own pattern; this fit has no 3D preview';
}
