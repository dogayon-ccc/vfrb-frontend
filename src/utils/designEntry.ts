// Customer-side ways into a new design. Each option is a route or handoff that already exists; the Studio itself is not touched here.
import { setStudioLock } from './studioLock';

export const startBlankStudio = (nav: (to: string) => void) => {
  try { sessionStorage.removeItem('studio_config'); } catch { /* storage blocked: the Studio opens on its picker anyway */ }
  setStudioLock(null);
  nav('/design-studio');
};

export type EntryId = 'studio' | 'template' | 'reference';
export const ENTRY_OPTIONS: { id: EntryId; title: string; body: string; to?: string }[] = [
  { id: 'studio', title: 'Design in the Studio', body: 'Pick a garment, then set colours, logo, text and layout on it.' },
  { id: 'template', title: 'Use a template', body: 'Start from a VFRB starter design and change what you need.', to: '/my-designs?tab=inspo' },
  { id: 'reference', title: 'Start from a reference', body: 'Upload a picture or drawing of the full uniform. VFRB checks it before you add sizes.', to: '/order/create' },
];
// Templates exist only when the account has starter rows; the option is hidden otherwise.
export const entryOptions = (hasTemplates: boolean) => ENTRY_OPTIONS.filter(o => o.id !== 'template' || hasTemplates);
