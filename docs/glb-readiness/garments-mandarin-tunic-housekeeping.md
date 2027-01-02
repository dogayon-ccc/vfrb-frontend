# garments/mandarin-tunic-housekeeping.glb

**Class: catalog path, bytes unconfirmed.** the Studio opens this path, but the recorded served hash is missing: compare with the hosted file before replacing it.

| Fact | Value |
|---|---|
| SHA-256 | `bec3ddb13fe124a92fed5bd1734492b5468430a112dc5ff94576a9752fccfa7c` |
| Bytes | 144,148 |
| Generator | glTF-Transform v4.5.1 |
| In the previous inventory | no (new) |
| Served by the Studio as | not matched |
| Catalog garments | Mandarin Collar |
| Nodes | 1: mesh_node |
| Meshes / primitives | 1 / 1 |
| Triangles | 50,000 |
| Material slots | none |
| UV channels | none |
| Textures | none |
| Connected pieces (over 1%) | 1 |
| Extensions | KHR_draco_mesh_compression |
| Bounds (mesh space) | (-0.505, -0.620, -0.233) to (0.505, 0.619, 0.233) |
| Slimmed from SHA-256 | `3b2894269a4d81ab74d3badd9c84bdb4be12895519e104e3dc71269ec65c75eb` |

## Primitives

| Mesh | Material | Triangles | Vertices | UV | Normals |
|---|---|---:|---:|---|---|
| mesh0 | none | 50,000 | 24,988 | none | yes |

## Checklist

| Section | Box | Result | Evidence |
|---|---|---|---|
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Garment only: no fused body, head, hands or mannequin. No skin or armature. | UNVERIFIED | no skin or armature; a fused body needs a visual check |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Each mesh at or under 20,000 triangles; whole file at a size the host can serve (see hosting audit). | FAIL | largest mesh 50,000 triangles (limit 20,000) |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Source and licence recorded (who made it, where from, licence text or purchase, date). No record, no use. | UNVERIFIED | no sign-off record with source and licence for this file (see docs/glb-register.md) |
| 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake) | Hosted at an allowed path; the registry check lists it once, no duplicate by hash. | UNVERIFIED | not identical to any served file |
| 2. Panel structure | Separate named meshes per cut piece: front, back, left sleeve, right sleeve, collar, plus pockets or cuffs where the garment has them. | FAIL | one mesh only (mesh0) |
| 2. Panel structure | Mesh names match the zone names the 2D editor already uses (body, sleeveL, sleeveR, collar, pocket, waistband). A mapping table is acceptable only if written down beside the model. | FAIL | no mesh name corresponds to a 2D zone |
| 2. Panel structure | Every panel has a non-overlapping UV island in 0..1 with no flipped faces and even texel density between pieces. | FAIL | no UV channel on every primitive |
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

- 2D zones with no matching mesh: body, collar, sleeveL, sleeveR
- Meshes with no zone: mesh0
- Missing evidence: licence and source sign-off record, renderer evidence for this file, UV channels, separate cut pieces
<!-- generated by tools/glb_readiness.py -->
