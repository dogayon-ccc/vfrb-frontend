// The one customer-side way into a new design: the Design Studio, which offers its own start paths.
import { setStudioLock } from './studioLock';
import { clearStudioHandoff } from './studioHandoff';
import { clearStudioCategory } from './studioIntent';
import { writeTrace } from '../pages/client/design-studio/traceGuide';

export const startBlankStudio = (nav: (to: string) => void) => {
  clearStudioHandoff(); // design, preview and the earlier design's reference photo for VFRB
  writeTrace(null);     // tracing guide
  clearStudioCategory();
  setStudioLock(null);
  nav('/design-studio');
};
