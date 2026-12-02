# Panel-ready GLB checklist

A GLB is **panel-ready** only when every box below is ticked with evidence. Opening in a viewer is not evidence. Status words follow the project constitution: CODE-VERIFIED, RUNTIME-VERIFIED, UNVERIFIED, BLOCKED.

Current state (`docs/STUDIO_GLB_INVENTORY.json`): 193 of 212 unique GLBs have no UVs and no texture, so none of those can become flat panels as they are. They stay "3D preview only" until re-authored or replaced.

## 1. Intake gates (tools/model-registry-checks.mjs, logic-checks GLB intake)
- [ ] Garment only: no fused body, head, hands or mannequin. No skin or armature.
- [ ] Each mesh at or under 20,000 triangles; whole file at a size the host can serve (see hosting audit).
- [ ] Source and licence recorded (who made it, where from, licence text or purchase, date). No record, no use.
- [ ] Hosted at an allowed path; the registry check lists it once, no duplicate by hash.

## 2. Panel structure
- [ ] Separate named meshes per cut piece: front, back, left sleeve, right sleeve, collar, plus pockets or cuffs where the garment has them.
- [ ] Mesh names match the zone names the 2D editor already uses (body, sleeveL, sleeveR, collar, pocket, waistband). A mapping table is acceptable only if written down beside the model.
- [ ] Every panel has a non-overlapping UV island in 0..1 with no flipped faces and even texel density between pieces.
- [ ] Seam and hem lines sit on island edges, so artwork cannot run across a seam by accident.

## 3. Orientation, scale, pivot
- [ ] Front faces +Z, up is +Y, units in metres, origin at the centre of the hem.
- [ ] Left and right sleeves are mirrors, or both are present as separate meshes.
- [ ] Size is consistent with sibling garments in the same family so the fit switch does not jump.

## 4. Renderer evidence (tools/browser)
- [ ] Loads in the real renderer with no console error and no model-load notice.
- [ ] artwork-3d.py: front and back test marks both appear (more than 40 pixels), no mark in the wrong place (under 8), no page errors.
- [ ] Colour on each zone changes only that panel.
- [ ] Frame time on a mid-range phone profile is acceptable; recorded, not guessed.

## 5. 2D to 3D parity
- [ ] The flat panel outline derived from the GLB matches the 2D template for that garment within tolerance, or the template is replaced by the derived outline.
- [ ] A design saved in 2D restores identically in 3D and back (zones, layer order, front/back).

## 6. Honesty labels
- [ ] Until sections 1 to 5 are all ticked, the card keeps its current label ("3D preview only"). Never present an unticked model as editable 3D.
- [ ] Limitations are listed on the card in plain words (for example, "no collar panel").

## Sign-off record (one per model)
| Field | Value |
| --- | --- |
| Model id / URL | |
| Source and licence | |
| Triangles / size | |
| Panels found | |
| Artwork test result | |
| Checked by / date | |
| Status | UNVERIFIED |
