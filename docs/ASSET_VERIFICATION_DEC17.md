# Asset verification, Dec 17 (Account 7)

## Pants set (Dave's browser screenshots, Dec 16 22:40 = BROWSER-VERIFIED)
| Garment | Source | Silhouette | Status |
|---|---|---|---|
| Men's Slacks | Navy Dress Pants | straight, tapered | OK |
| Jogger Scrub Pants | Black Drawstring Jogger | tapered, cuffs, drawstring | OK: waistband, 2 legs, cuffs separate; pockets and drawstring stay in the leg panels |
| Pantsuit Trousers | Black Wide Leg | flared | FIXED here: crotch spike |
| Creased Trousers | Mustard creased GLB | straight, no taper | weak, panels look like leggings; candidate for a better source |
| Pants (classic) | pants.glb | straight block | OK |

Pantsuit crotch cause = BAKING, not source or camera. The mesh centre gap sits at x = +0.015..+0.03 (measured per height), but the baker split legs at x = 0, so the left leg panel took a sliver of the right inner leg. Fix: `xAt: 0.025` split offset (new `derive` option in `derive-single-mesh.mjs`). Sandbox render (not browser): legs are symmetric, no spike. Dave must hard-refresh to BROWSER-VERIFY.
Jogger thumbnail: model-thumbs are made only for entries in the 3D model library (`modelLibrary()`); the Meshy jogger is a flat-panel asset, not a library card, so none is generated. Template cards use the panel render.

## GLB audit classes
- Garment-only, usable and baked: 35 sources (see `tools/pants-bake-checks.mjs` SRC).
- Garment-only, needs rebake: none pending.
- Duplicate or superseded: `pantsuit-trousers-gray`, `slacks-male-tailored` (two pairs), `pencil-skirt-navy`, `processed/pants-trousers`, `processed/skirt-pencil`, `processed/shorts-textured`.
- Mannequin or human geometry: `lab-coverall.glb` (`lab-coverall-garment` is garment-only, baked Dec 20), Sapphire dress and tracksuit sets.
- Fused or unsuitable: Black Dress Pants with Belt (floating block), Black Leather Trousers (two flat pants), Open-Front Blazer (open front), Belted Shift Dress (belt notches).
- No catalog family: Black Dress Pants (flared), Filipiniana Blouse, `shirt-mandarin-long-male`, `shirt-utility-beige-long`, `work-shirt` variants.
- Rights: every Meshy asset is `rights_pending`; no licence is recorded.

## Lab Coverall: still incomplete (no GLB)
Meshy brief for Dave (do not use any current fused figure): "A single lab coverall garment only, floating, no human body, no head, no hands, no hood, A-pose sleeves slightly away from torso, legs slightly apart, front zipper closed, collar, plain solid colour, symmetric, clean topology."
Reference photo: one coverall, full front view, flat plain background, no model or mannequin, sleeves and legs visible and separated, even light, no cropping.

## Belted Shift Dress vs Maternity Tunic Dress
They are different garments: Belted Shift Dress is short-sleeve, fitted with a belt; Maternity Tunic Dress is 3/4 sleeve, loose empire cut. The Dress category in the template grid (2D + approx. 3D) is a separate, generic family. Recommendation: keep both in the traced gallery for now, but give them distinct labels ("Belted shift, short sleeve" / "Maternity tunic, 3/4 sleeve") so they stop reading as duplicates. Hiding both would remove the only maternity option. Handoff to Account 1 (owner of GarmentPicker.tsx): relabel only, no removal. "Start from a 3D model" stays as is (Dave's decision).

## How it works (short)
- A GLB is a binary glTF file: triangle meshes (vertices, triangles, normals, UVs), materials and a node tree.
- The baker (`tools/bake/bake-asset.mjs`) reads the triangles, clips them with planes (sleeve armhole line, collar line, leg split, waistband height), projects each piece to the front and back view, traces the outline to SVG, and renders a shade PNG from the mesh lighting.
- Connected mesh components are not sewing pieces: a scan is one surface, so pieces are cut by geometry rules, and the result is a visual panel, not a production pattern. Hence the editor stays "Not calibrated".
- Automated checks prove files, hashes, frames, framing and registry consistency. Only a real browser proves the GLB loads, the panels render and colours map to the right zone.
