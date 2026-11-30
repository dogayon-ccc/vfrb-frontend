// Picker and docked-panel guarantees. Run: node tools/studio-picker-checks.mjs
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../src/pages/client/design-studio/' + f, import.meta.url), 'utf8');
const picker = read('GarmentPicker.tsx'), drawer = read('ToolDrawer.tsx'), dock = read('studioDock.css');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const short = picker.match(/const TIER_SHORT[^;]*;/)[0];
ok(/'2d-3d-approx': '[^']*approx/i.test(short), 'a card with an approximate model says approximate');
ok((short.match(/'2d-3d': '([^']*)'/)?.[1] ?? '').indexOf('approx') < 0, 'the verified tier has its own label');
ok(/bakedSleevesFor\(fam\.id\)\.length > 0/.test(picker), 'the flat-panel mark follows the real asset list');
ok(/layers=\{split \? null : layersList\(\)\}/.test(drawer), 'desktop shows one Layers list');
ok(/\.ds-bar-save-btn > span:not\(\.ds-spin\) \{ position: absolute/.test(dock), 'the compact Save button keeps its accessible name');
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
