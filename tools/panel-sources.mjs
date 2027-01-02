// The flat-panel editor is one feature split across several modules; source checks read them together.
import fs from 'node:fs';
const dir = new URL('../src/pages/client/design-studio/', import.meta.url);
export const PANEL_MODULES = ['PanelWorkspace.tsx', 'panelCommon.ts', 'usePanelCanvases.ts', 'usePanelArtActions.ts', 'panelBlocks.tsx', 'PanelOutline.tsx', 'usePanelPan.ts'];
export const panelSources = () => PANEL_MODULES.map(f => fs.readFileSync(new URL(f, dir), 'utf8').replace(/\r\n/g, '\n')).join('\n');
