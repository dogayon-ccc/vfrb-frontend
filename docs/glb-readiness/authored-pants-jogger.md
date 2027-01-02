# authored/pants-jogger.glb

**Class: catalog path, bytes unconfirmed.** the Studio opens this path, but the recorded served hash is missing: compare with the hosted file before replacing it.

| Fact | Value |
|---|---|
| SHA-256 | `8229b48bf5cc80acc94789ba3536af41b8629a232eb85e63a41b4b8b745ed030` |
| Bytes | 67,056 |
| Generator | glTF-Transform v4.5.1 |
| In the previous inventory | yes |
| Served by the Studio as | not matched |
| Catalog garments | Jogger Scrub Pants |
| Nodes | 6: leg_l, leg_r, waistband, side_pockets, cuffs, drawstring |
| Meshes / primitives | 6 / 6 |
| Triangles | 32,128 |
| Material slots | leg_l, leg_r, waistband, side_pockets, cuffs, drawstring |
| UV channels | TEXCOORD_0 |
| Textures | none |
| Connected pieces (over 1%) | 9 |
| Extensions | KHR_draco_mesh_compression |
| Bounds (mesh space) | (-0.445, -0.880, -0.352) to (0.445, 0.950, 0.309) |
| Earlier audit (same bytes) | watertight False, open edges 1300, degenerate faces 0 |

## Primitives

| Mesh | Material | Triangles | Vertices | UV | Normals |
|---|---|---:|---:|---|---|
| leg_l | leg_l | 13,632 | 6,984 | TEXCOORD_0 | yes |
| leg_r | leg_r | 13,632 | 6,984 | TEXCOORD_0 | yes |
| waistband | waistband | 2,304 | 1,261 | TEXCOORD_0 | yes |
| side_pockets | side_pockets | 480 | 288 | TEXCOORD_0 | yes |
| cuffs | cuffs | 1,536 | 882 | TEXCOORD_0 | yes |
| drawstring | drawstring | 544 | 324 | TEXCOORD_0 | yes |

## Checklist

| Section | Box | Result | Evidence |
|---|---|---|---|
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Garment only: no fused body, head, hands or mannequin. No skin or armature. | UNVERIFIED | no skin or armature; a fused body needs a visual check |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Each mesh at or under 20,000 triangles; whole file at a size the host can serve (see hosting audit). | UNVERIFIED | largest mesh 13,632 triangles passes; hosting size needs the hosting audit |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Source and licence recorded (who made it, where from, licence text or purchase, date). No record, no use. | UNVERIFIED | no sign-off record with source and licence for this file (see docs/glb-register.md) |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Hosted at an allowed path; the registry check lists it once, no duplicate by hash. | UNVERIFIED | not identical to any served file |
| 2. Panel structure | Separate named meshes per cut piece: front, back, left sleeve, right sleeve, collar, plus pockets or cuffs where the garment has them. | UNVERIFIED | separate meshes: cuffs, drawstring, leg_l, leg_r, side_pockets, waistband; front and back panels need a human check |
| 2. Panel structure | Mesh names match the zone names the 2D editor already uses (body, sleeveL, sleeveR, collar, pocket, waistband). A mapping table is acceptable only if written down beside the model. | UNVERIFIED | needs a written mapping table: cuffs -> no zone, drawstring -> no zone, leg_l -> no zone, leg_r -> no zone, side_pockets -> pocket, waistband -> waistband |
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

- 2D zones with no matching mesh: body
- Meshes with no zone: cuffs, drawstring, leg_l, leg_r
- Missing evidence: licence and source sign-off record, renderer evidence for this file
<!-- generated by tools/glb_readiness.py -->
