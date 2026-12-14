import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(`src/pages/client/design-studio/${f}`, 'utf8');
// Customer-visible text lives in code, not in comments: whole-line comments are dropped before looking for old wording.
const code = (f: string) => read(f).split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

describe('customer wording for the two editors', () => {
  it('the picker chip and the top bar chip say "Panel editor", never "Flat-panel editor" or a bare "Flat panels" chip', () => {
    expect(read('GarmentPicker.tsx')).toMatch(/className="ds-pick-panels"[^>]*>Panel editor</);
    expect(read('TopBar.tsx')).toMatch(/<span>Panel editor<\/span>/);
    for (const f of ['GarmentPicker.tsx', 'TopBar.tsx', 'studioAssets.ts']) expect(code(f)).not.toMatch(/Flat-panel editor|flat-panel editor|<span>Flat panels<\/span>/);
  });
  it('the inspector tab is "Scene & export" and nothing in the panel editor still says "Scene and export"', () => {
    expect(read('PanelWorkspace.tsx')).toMatch(/Scene &amp; export/);
    expect(read('PanelWorkspace.tsx')).not.toMatch(/Scene and export/);
  });
});
