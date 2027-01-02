# Flat-panel coverage matrix (Dec 20, pilot build)

Generated from `CATALOG` x `uvBakedAssetFor(..., pilot=true)`. PANEL = opens the Flat Panel Editor from a baked GLB asset; classic = falls back to the classic 2D editor (no baked asset). 3D column = catalogue status.

| Garment | Category | 3D | Style/fit: editor |
|---|---|---|---|
| Polo Shirt | School Uniform | 3D partial | Short/male:PANEL; Short/female:PANEL; Short/unisex:PANEL; Long/male:classic; Long/female:classic; Long/unisex:classic |
| Round Neck | School Uniform | 3D partial | Short/female:PANEL; Long/female:PANEL |
| Pants | School Uniform | 3D supported | -/unisex:PANEL |
| Shorts | School Uniform | 3D partial | -/unisex:PANEL |
| Skirt | School Uniform | 3D partial | -/unisex:PANEL |
| Pleated Skirt | School Uniform | 3D partial | -/unisex:PANEL |
| Button-Down | Corporate | 3D partial | Short/unisex:classic; Short/female:classic; Long/unisex:classic; Long/female:PANEL |
| Blouse | Corporate | 3D partial | Short/female:PANEL |
| Blazer | Corporate | 3D partial | Long/female:PANEL; 3/4/female:PANEL |
| Collarless Blazer | Corporate | 3D partial | Long/female:PANEL; Short/female:PANEL |
| Mandarin Collar | Corporate | 3D partial | Short/female:PANEL; Short/male:PANEL; Long/female:classic; Long/male:PANEL |
| T-Shirt | Corporate | 3D supported | Short/male:PANEL; Short/female:PANEL |
| Dress | Corporate | 3D partial | Short/female:PANEL |
| Pantsuit Trousers | Corporate | 3D none | -/-:PANEL |
| Men's Slacks | Corporate | 3D none | -/-:PANEL |
| Creased Trousers | Corporate | 3D none | -/-:PANEL |
| Midi Pencil Skirt | Corporate | 3D none | -/-:PANEL |
| Short-Sleeve Notch Jacket | Corporate | 3D none | Short/-:PANEL |
| Peplum Top | Corporate | 3D none | Short/-:PANEL |
| Barong Shirt | Corporate | 3D none | Short/-:PANEL; Long/-:PANEL |
| Open-Front Blazer | Corporate | 3D partial | -/female:classic |
| Asymmetric Collar Blouse | Corporate | 3D partial | -/female:PANEL |
| Belted Tunic Blouse | Corporate | 3D partial | -/female:classic |
| Belted Shift Dress | Corporate | 3D partial | -/female:classic |
| Maternity Tunic Dress | Corporate | 3D partial | -/female:PANEL |
| Two-Tone Shirt | Corporate | 3D partial | -/male:PANEL |
| Scrub Top | Medical / Scrubs | 3D partial | Short/female:PANEL; Short/male:PANEL; Short/unisex:PANEL; 3/4/female:PANEL; 3/4/male:classic; 3/4/unisex:classic |
| Jogger Scrub Pants | Medical / Scrubs | 3D supported | -/unisex:PANEL |
| Lab Coat | Medical / Scrubs | 3D partial | Long/unisex:PANEL |
| Lab Coverall | Medical / Scrubs | 3D partial | Long/unisex:PANEL |
| Mandarin Blouse | Hospitality / Service | 3D none | Short/-:classic; Long/-:classic |
| Jack Shirt | Industrial / Work | 3D partial | -/male:PANEL |

## Gaps (14 style/fit combinations open the classic editor)
Polo Shirt Long (male/female/unisex), Button-Down Short (unisex/female) and Long (unisex), Mandarin Collar Long female, Open-Front Blazer, Belted Tunic Blouse, Belted Shift Dress, Scrub Top 3/4 (male/unisex), Mandarin Blouse (Short/Long).

## Why they are not baked (no invented geometry)
- No usable garment-only GLB exists in `v2zip` for: Polo Long, Button-Down Short, Mandarin Collar Long female, Scrub Top 3/4 male/unisex, Mandarin Blouse, Belted Tunic Blouse.
- Rejected sources: Open-Front Blazer (open front), Belted Shift Dress (belt notches).
- Fix path: provide a garment-only GLB per gap (owner approval needed for any new Meshy generation), or approve a design-only panel tier (see `docs/ADR_DESIGN_ONLY_PANELS.md`).

## Collars (recut Dec 22)
- Collar panel + swatch: Polo (unisex/male/female), Mandarin (male short/long, female short), Barong (short/long), Jack, Two-Tone, Notch Jacket (collar and lapel as one piece), Lab Coverall.
- No collar: Round Neck, T-Shirt, Blouse, Peplum, Dress, Collarless Blazer. V-neck scrubs have an "Inside neck" piece, not a collar.
- Method: a per-garment front outline and back seam height in `tools/bake/bake-asset.mjs`; triangles are split along the outline, so the edge is straight and nothing is invented. In 3D the collar sits on the garment; in the flat view it is laid above the body.
- Limits: the cut comes from one fused AI mesh, so it is not a manufacturing pattern. Outlines are mirrored; Polo male has slightly uneven leaves, so its right tip can be a little short.

## Sleeves
- Lab Coverall: Front and Back sleeve panels (arms hang free). Other tops: outer face only.
- Lab Coverall, Mandarin long, Collarless Blazer long and Scrub Top 3/4 are cut along the arm-torso gap.
- Limits: the sleeve edge can look ragged from the side (seen on Polo female and Mandarin long); inside a short sleeve opening the body colour is visible.
