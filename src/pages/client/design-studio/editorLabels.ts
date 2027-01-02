// One vocabulary for "which editor opens and what 3D it has": every card, chip, note and routing row reads from here.
export const EDITOR_LABEL = {
  panels: 'Flat-panel editor with matching 3D',
  classic3d: '2D editor with approximate 3D',
  classic: '2D editor only',
  model: '3D preview only',
  reference: 'Reference photo only',
} as const;
export const CHIP_LABEL = { panels: 'Flat panels', classic: '2D editor', approx3d: 'Approximate 3D', no3d: 'No 3D' } as const;
