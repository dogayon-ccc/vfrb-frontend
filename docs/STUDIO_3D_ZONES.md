# 3D sleeve and collar colours on fused scans

Twelve scanned models are one welded mesh with no UVs or separate parts, so they showed one body colour.
`scanZones.ts` now traces each model's sleeve seam (shoulder to hem, using the arm/torso gap) and collar outline.

| Model | 3D zones added |
| --- | --- |
| Blazer Long, Blazer 3/4, notch Blouse, collared Dress | sleeve, collar |
| Lab Coat, Lab Coverall, male Mandarin shirt, unisex Polo, women's 3/4 Scrub Top | sleeve, collar |
| Collarless Blazer Long and Short | sleeve (2D collar colour stays 2D only) |
| Mandarin tunic | collar (2D offers no sleeve colour) |

## What this is and is not
- Approximate. Edges follow traced lines, not stitched panels, and look slightly uneven up close.
- No model is marked verified. Pockets, tipping and trim are still not shown on these scans.
- Boundaries are in each file's own units. Replacing a GLB means tracing it again.

## Checks
- `node tools/scan-zone-checks.mjs`: seam order, known points front and back, declared zones.
- Sandbox run, 2026-12-01: all 12 showed their zones from front and back in the running app (software WebGL, mock API,
  local copies of the models). Not yet checked with the Cloudinary-served files, a real phone or the live backend.
- To add a model: render it with a grid, trace the rows, add the entry, then compare front and back renders.
