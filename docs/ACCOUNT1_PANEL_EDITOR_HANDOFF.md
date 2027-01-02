# Account 1 handoff — what the new garment parts support (Dec 18)

Owner of `PanelWorkspace.tsx`, `PanelCanvasBar.tsx`, `pilotStudio.css`, `usePanel*`. Nothing here edits them.

## Parts and mappings now available (`VITE_STUDIO_PILOT=1`)
- Barong Short / Mandarin Short (men): `body`, `collar`, `sleeve_l`, `sleeve_r`, plus `buttons` (5 / 6 real mesh clusters, `colorKey 'buttons'`, falls back to `body`). `buttons` is a front-only surface panel; no `detail` id, so it has no show/hide toggle.
- Barong Long (men), Round Neck Long, Mandarin Long, Collarless Blazer (Short, Long): body + sleeves (+ collar where the garment has one).
- Every panel triangle is a source triangle; the 2D↔3D map is the exact affine xy→uv per triangle (`studioMapping.ts`, `uvBake.ts`). Sleeve/body front-back boundary is now a single straight plane cut, so artwork crossing it meets cleanly at the side seam.

## What each Account 1 feature can rely on
- Fabric / woven pattern fills per part: paint into the part's panel canvas region (front/back); the bake samples that canvas, so any 2D fill reaches 3D with no extra shader. Part names above are the keys.
- Brush/eraser/pen/line/layouts/print export: operate on `panels_front.svg`/`panels_back.svg` frames; export size = `frames` w×h from the manifest. Buttons panel is small — clip fills to its outline.
- Not supported by the data: pockets (no coherent mesh feature yet), true sewing-pattern accuracy (editor stays "Not calibrated"), collar artwork on Barong (folded collar geometry: 3–52% reversed projection).
- Keep `rights_pending` gating; do not expose these without the pilot flag.
