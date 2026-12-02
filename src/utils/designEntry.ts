// The one customer-side way into a new design: the Design Studio, which offers its own start paths.
import { setStudioLock } from './studioLock';

export const startBlankStudio = (nav: (to: string) => void) => {
  try { sessionStorage.removeItem('studio_config'); } catch { /* storage blocked: the Studio opens on its picker anyway */ }
  setStudioLock(null);
  nav('/design-studio');
};
