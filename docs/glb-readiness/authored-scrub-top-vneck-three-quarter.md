# authored/scrub-top-vneck-three-quarter.glb

**Class: catalog path, bytes unconfirmed.** the Studio opens this path, but the recorded served hash is missing: compare with the hosted file before replacing it.

| Fact | Value |
|---|---|
| SHA-256 | `68b796f1232624c25edb3471fc0d1fada870db53746c0a2611f1cf8c60fece86` |
| Bytes | 756,528 |
| Generator | https://github.com/mikedh/trimesh |
| In the previous inventory | yes |
| Served by the Studio as | not matched |
| Catalog garments | Scrub Top |
| Nodes | 6: body, sleeve_l, sleeve_r, neck_band, chest_pocket, lower_pockets |
| Meshes / primitives | 6 / 6 |
| Triangles | 27,838 |
| Material slots | body, sleeve_l, sleeve_r, neck_band, chest_pocket, lower_pockets |
| UV channels | TEXCOORD_0 |
| Textures | none |
| Connected pieces (over 1%) | 7 |
| Extensions | none |
| Bounds (mesh space) | (-1.088, -0.950, -0.330) to (1.088, 0.936, 0.338) |
| Earlier audit (same bytes) | watertight False, open edges 1360, degenerate faces 652 |

## Primitives

| Mesh | Material | Triangles | Vertices | UV | Normals |
|---|---|---:|---:|---|---|
| body | body | 18,176 | 9,288 | TEXCOORD_0 | yes |
| sleeve_l | sleeve_l | 3,200 | 1,690 | TEXCOORD_0 | yes |
| sleeve_r | sleeve_r | 3,200 | 1,690 | TEXCOORD_0 | yes |
| neck_band | neck_band | 2,560 | 1,419 | TEXCOORD_0 | yes |
| chest_pocket | chest_pocket | 234 | 174 | TEXCOORD_0 | yes |
| lower_pockets | lower_pockets | 468 | 348 | TEXCOORD_0 | yes |

## Checklist

| Section | Box | Result | Evidence |
|---|---|---|---|
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Garment only: no fused body, head, hands or mannequin. No skin or armature. | UNVERIFIED | no skin or armature; a fused body needs a visual check |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Each mesh at or under 20,000 triangles; whole file at a size the host can serve (see hosting audit). | UNVERIFIED | largest mesh 18,176 triangles passes; hosting size needs the hosting audit |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Source and licence recorded (who made it, where from, licence text or purchase, date). No record, no use. | UNVERIFIED | no sign-off record with source and licence for this file (see docs/glb-register.md) |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Hosted at an allowed path; the registry check lists it once, no duplicate by hash. | UNVERIFIED | not identical to any served file |
| 2. Panel structure | Separate named meshes per cut piece: front, back, left sleeve, right sleeve, collar, plus pockets or cuffs where the garment has them. | UNVERIFIED | separate meshes: body, chest_pocket, lower_pockets, neck_band, sleeve_l, sleeve_r; front and back panels need a human check |
| 2. Panel structure | Mesh names match the zone names the 2D editor already uses (body, sleeveL, sleeveR, collar, pocket, waistband). A mapping table is acceptable only if written down beside the model. | UNVERIFIED | needs a written mapping table: body -> body, chest_pocket -> pocket, lower_pockets -> pocket, neck_band -> collar, sleeve_l -> sleeveL, sleeve_r -> sleeveR |
| 2. Panel structure | Every panel has a non-overlapping UV island in 0..1 with no flipped faces and even texel density between pieces. | UNVERIFIED | UVs present; overlap, flips and texel density need tools/uv-overlap-checks.mjs |
| 2. Panel structure | Seam and hem lines sit on island edges, so artwork cannot run across a seam by accident. | UNVERIFIED | needs visual or renderer evidence |
| 3. Orientation, scale, pivot | Front faces +Z, up is +Y, units in metres, origin at the centre of the hem. | UNVERIFIED | needs visual or renderer evidence |
| 3. Orientation, scale, pivot | Left and right sleeves are mirrors, or both are present as separate meshes. | UNVERIFIED | needs visual or renderer evidence |
| 3. Orientation, scale, pivot | Size is consistent with sibling garments in the same family so the fit switch does not jump. | UNVERIFIED | needs visual or renderer evidence |
| 4. Renderer evidence (tools/browser) | Loads in the real renderer with no console error and no model-load notice. | UNVERIFIED | needs visual or renderer evidence |
| 4. Renderer evidence (tools/browser) | artwork-3d.py: front and back test marks both appear (more than 40 pixels), no mark in the wrong place (under 8), no page errors. | UNVERIFIED | needs visual or renderer evidence |
| 4. Renderer evidence (tools/browser) | Colour on each zone changes only that panel. | UNVERIFIED | needs visual or renderer evidence |
| 4. Renderer evidence (tools/browser) | Frame time on a mid-range phone profile is acceptable; recorded, not guessed. | UNVERIFIED | needs visual or renderer evidence |
| 5. 2D to 3D parity | The flat panel outline derived from the GLB matches the 2D template for that garment within tolerance, or the template is replaced by the derived outline. | UNVERIFIED | needs visual or renderer evidence |
| 5. 2D to 3D parity | A design saved in 2D restores identically in 3D and back (zones, layer order, front/back). | UNVERIFIED | needs visual or renderer evidence |
| 6. Honesty labels | Until sections 1 to 5 are all ticked, the card keeps its current label ("3D preview only"). Never present an unticked model as editable 3D. | UNVERIFIED | needs visual or renderer evidence |
| 6. Honesty labels | Limitations are listed on the card in plain words (for example, "no collar panel"). | UNVERIFIED | needs visual or renderer evidence |

## Gaps

- 2D zones with no matching mesh: none
- Meshes with no zone: none
- Missing evidence: licence and source sign-off record, renderer evidence for this file
<!-- generated by tools/glb_readiness.py -->
