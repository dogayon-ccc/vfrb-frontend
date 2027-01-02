# Pants pilot asset (pants-straight-pilot01)

Status: `rights_pending`. Hidden from customers unless the build sets `VITE_STUDIO_PILOT=1`. No browser verification yet.

## What it is
- Source: `authored/pants-straight.glb` (sha256 `f737cde4…abe2`). The register lists it as VFRB-authored procedural geometry; the owner has not yet confirmed who made it, from what, or its licence.
- Processed GLB: `public/studio-assets/pants-straight-pilot01/pants-straight-pilot01.glb` (uncompressed, 6 nodes: leg_l, leg_r, waistband, side_pockets, fly, back_pockets).
- Panels are orthographic design panels taken from the mesh triangles, not factory sewing patterns. Each panel carries the exact xy→uv triangles in `mapping_manifest.json`.
- Finding: the source `leg_l` was inside out (normals and winding reversed). The baker repairs it and records the source hash.

## Regenerate / prove
```
node tools/bake/bake-asset.mjs pants-straight <path>/authored/pants-straight.glb          # writes the folder
node tools/bake/bake-asset.mjs pants-straight <path>/authored/pants-straight.glb --check  # fails on drift
PANTS_SOURCE_GLB=<path>/authored/pants-straight.glb node tools/pants-bake-checks.mjs
```

## Independent cross-check (Windows, Git Bash)
```
cd ~/Projects/VFRB/vfrb-integration-20261201
CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/flat-from-glb.mjs pants-straight <path>/authored/pants-straight.glb
```
Compare its silhouette with `panels_front.svg` / `panels_back.svg`.

## Evidence so far
- TEST-VERIFIED: manifest invariants, hashes, UVs within 0..1, front/back triangle disjointness, outward faces (`tools/pants-bake-checks.mjs`).
- Headless render of the processed GLB (`docs/evidence/pants-straight-pilot01/glb_*.png`) and of the SVG panels (`panel_*.png`) agree in outline, waistband, fly, side pockets and back pockets. A 2D↔3D parity check inside the real viewer is still BROWSER-pending.

## Browser checks Dave must run (`VITE_STUDIO_PILOT=1`)
1. Network tab: the pants `.glb` returns 200 with a GLB body (not an HTML fallback), served from `/studio-assets/pants-straight-pilot01/`.
2. Open Pants: the flat-panel editor loads; front and back both show.
3. Colour body and waistband: 2D and 3D match; side pockets, fly and back pockets follow body colour.
4. Toggle Side pockets / Back pockets details: 2D and 3D agree.
5. Place text/logo on each leg: it lands on the same spot in 3D.
6. Check left/right: `leg_l` is the wearer's left or right? Report it; the labels follow the source node names.
7. Remove `VITE_STUDIO_PILOT` and rebuild: Pants must fall back to the old approximate preview.

## Printed trims (pockets, patches, zip)
- Flat-panel toolbar > Trims: patch pocket, flap pocket, welt pocket, zip, sew-on patch. They are Fabric shapes tagged `trim`, saved with the panel art, recolourable, orderable and lockable like any layer.
- They are printed artwork in the texture. The GLBs have no pocket, patch or zip geometry, so they are never presented as sewn parts. Layers read "<name> (print)".
- Status: TEST-VERIFIED (vitest panelTrims, 102/102) and HEADLESS add/layer check only. Not BROWSER-VERIFIED.

## Owner browser checklist (authenticated, VITE_STUDIO_PILOT=1, restart dev server)
1. Picker shows "Pilot garments: on". Medical > Pants opens with a "Flat panels" chip; Scrub Top > Unisex > Short does too.
2. Front/back, per-part colours (legs, waistband), text and logo placement, Trims > Flap pocket / Zip, recolour, Save, reload, reopen from My Designs.
3. Switch to 3D: trims appear as print; check left/right legs match 2D.
4. Remove the flag: rights_pending garments disappear.

## Colour keys and Apply to both legs
- Left leg, right leg, side pockets, fly and back pockets each have their own colour key (`legL`, `legR`, `sidePockets`, `fly`, `backPockets`). An unset key follows `body`, so older designs still open the same.
- "Apply to both legs" (colour panel, leg selected) writes the selected colour to both leg keys.

## Scrub Top audit (authored GLBs, models-v2/authored)
- Source: `scrub-top-vneck-short.glb` and `scrub-top-vneck-three-quarter.glb`. Rights: `rights_pending`; owner has not documented maker, source or licence.
- Both have the same six nodes: body (9288 v, 18176 tris), sleeve_l, sleeve_r (1690 v, 3200 tris each), neck_band, chest_pocket, lower_pockets. Every part has UVs in 0..1.
- Short sleeves span x 0.26..0.81, y 0.22..0.76 (about 45 degrees from vertical); 3/4 sleeves span x 0.26..1.09, y 0.03..0.76. Sleeve axes are diagonal, not vertical.
- The baker in `tools/bake/bake-asset.mjs` builds tube parts around a vertical axis, so it cannot split these sleeves into front and back panels. The existing short pilot (`scrub-top-pilot01`) was baked by a different tool.
- Result: 3/4 stays on the classic 2D editor with the "Switch to Unisex Short" pointer. No 3/4 GLB or panel was made. Supporting it needs a baker that cuts tubes along an arbitrary axis, with the same geometry checks as the pants.

## Cutting mat and Trims tag
- Zoom bar: sun/moon button switches the 2D cutting mat between light and dark (remembered per browser). Garment colours do not change. The 3D backdrop is still chosen under Scene and export.
- The Trims button carries a "PRINT" tag. A zip made with a chosen colour keeps that colour (it used to ignore it).
- Round-trip of every trim kind through saved JSON is covered by `panelTrims.test.ts`.

## Known limits (honest)
- The authored Pants, Jogger and Skirt GLBs are procedurally lofted, simple shapes (no crotch seam detail, short calf, thin pocket lines). They are the only separable garment meshes available. Better looking garments need better source meshes with separate parts, not more code here.

## Meshy-derived Pants and Shorts

`Pants`, `Shorts` and `Pleated Skirt` now open flat panels from real Meshy exports (`vfrb-models-v2.zip`, `vfrb-staged/pants.glb`, `shorts.glb`, `school-skirt.glb`) instead of the lofted authored pants. The authored Jogger and Skirt are unchanged.

- Source: single mesh, ~25k vertices / 50,000 triangles, no UVs, no normals, garment only. `source_sha256` is in each manifest. Maker, source and licence are still unknown, so both stay `rights_pending`.
- `tools/bake/derive-single-mesh.mjs` cuts the mesh with straight planes (top 7% / 10% = waistband; below it, x<0 = `leg_l`, x>0 = `leg_r`), clips straddling triangles, computes normals and a planar front/back UV layout. Regions are approximate and the manifest says so (`derived`).
- No pocket, fly or seam geometry exists in these meshes. Pockets and zips are printed Trims only. The old per-part pocket and fly colours of the authored pants are gone.
- A solid Meshy export has an outer and an inner wall, so about half its faces point inward; only the outer wall (outward normal on the viewer's side) becomes a panel.
- Left/right and front/back orientation are assumed from +Z, not confirmed in a browser. Left/right sides of the mesh are not mirror images (generated), so panel triangle counts differ per side.
- Drift check: `MESHY_DIR=<dir with pants.glb, shorts.glb> AUTHORED_DIR=<authored dir> node tools/pants-bake-checks.mjs`.
- File size: vertices with identical position, normal and UV are shared, so each GLB is about 1.3 MB (the first commit, 03acf61, carried 5.5 MB unshared copies; history is not rewritten).

## Meshy-derived Polo Shirt (short sleeve)

- `polo-meshy` in `tools/bake/bake-asset.mjs`: `collar` (|x| < 0.3, y > 0.756), `body`, `sleeve_l`, `sleeve_r` from `polo-shirt-unisex-short.glb`; sleeves cut by a slanted armhole line (|x| 0.43 at the armpit y = 0.04 to |x| 0.56 at the shoulder tip y = 0.72; derive cuts accept `[wx, wy]` planes).
- Registered `rights_pending` (pilot build only), garment `Polo Shirt`, sleeve `Short`, fits male/unisex. Collar is a neck-area cut only; no fold, placket, pocket or button geometry: use printed Trims.
- Limits: shoulder seam is approximate (vertical cut, not a real armhole); small notch at each armpit; orientation (front = +Z) not yet confirmed in a browser.
- Not done: `scrub-top-women-three-quarter` and `lab-coat-long` — their sleeves hang along the body (|x| overlaps the torso down to y of about -0.7), so a vertical plane cannot separate them. Needs a slanted-axis sleeve cut; not faked.

- Flat layout: `layout` in the baker spec moves the sleeves 0.2 outward and the collar 0.24 above the body in the flat view only (per-triangle xy-to-uv, so the GLB is unchanged: same sha). Frames of laid-out garments include the outline.
- `dropSpecks` removes tiny stray loops left by plane cuts (polo only, so other assets keep their hashes).

## Meshy-derived Blouse and Collarless Blazer (short sleeve)

- `meshyTop()` in `tools/bake/bake-asset.mjs` builds the derive spec for a short-sleeve top from the armpit point, armhole slope and an optional collar; polo, blouse and collarless blazer use it (polo bytes unchanged: `--check` passes).
- `blouse-meshy` (`blazer-blouse-blue.glb`, armpit |x| 0.45 at y 0.05, slope 0.2) and `collarless-blazer-meshy` (`collarless-blazer-short.glb`, armpit |x| 0.47, slope 0.2): body + two sleeves, `rights_pending`, fit female (catalog source), sleeve Short. No collar piece: the mesh gives no clean neck cut, so none is invented.
- Polo now opens flat panels for every fit (male, female, unisex): its mesh is a unisex model.
- Limits as for the polo: straight armhole, no pocket or placket geometry, a small tail on each sleeve's inner edge near the armpit.

## Relief shade (2D)
`tools/bake/shade.mjs` rasterises the mesh's own vertex normals (lit from the front-top-left, z-buffered to the viewer-side wall) into `shade_front.png` / `shade_back.png` on each Meshy asset's panel frame. `PanelOutline` multiplies it over the piece colours, clipped to the visible pieces (`asset.shade`, optional). Folds, plackets, buttons and cuffs appear only where the mesh has them. Manifest, GLB and panel SVG bytes are unchanged. Artwork, thumbnails and PNG export are not shaded yet.

## Scrub tops, laid-apart bottoms
- `scrub-top-women-meshy` (female) and `scrub-top-men-meshy` (male, unisex) are Short-sleeve Meshy tops cut with `meshyTop` (body + two sleeves, slanted armhole, no collar piece). They replace the hand-cut Blender scrub top in the picker; that asset stays in the registry only so designs saved on it still resolve. Its edges were ragged in the mesh itself, which no shading can hide.
- Pants, Shorts and Pleated Skirt now lay their pieces apart in the flat view (legs out, waistband above). 3D is unchanged.

## Long and 3/4 sleeves (Meshy)
Blazer Long, Blazer 3/4, Collarless Blazer Long, Lab Coat Long and Scrub Top 3/4 (women) are cut with `meshyTop` using a slanted armhole line through the gap between torso and arm (negative `k`, low `ay`). Mandarin Long (male) and Button-Down Long stay on the classic editor: their arms lie flush against the torso, so there is no clean cut line.
`panelSpots.toCanvas` now maps Y as `frame.y1 + svgY`, the same as `panelTransform`; the old `y - frame.y0` form only held for frames symmetric about y = 0, which laid-apart garments are not.

## Softer shade, cleaner scrub cuts, panel thumbnails, wearer-side labels (2026-12-11)
- Relief shade (`tools/bake/shade.mjs`): gain 1.0, floor 0.62 and a 4 px box blur, so Meshy's crinkles read as cloth folds on light colours instead of foil. All 13 Meshy assets re-baked; hashes and frames re-synced in `studioAssets.ts`.
- Scrub Top short (women, men): vertical armhole cut (`ax` 0.345 / 0.385, `k` 0) keeps the shoulder cap on the sleeve piece, so sleeves are full pieces, not spikes. Scrub 3/4 women: `ax` 0.52.
- Picker thumbnails (`PanelThumb.tsx`): for any style with a flat-panel asset, the card and the preview render the real baked front pieces in the current colours, with the shade, once to an image. Styles without an asset keep the vector sketch. Cards open the first style that has a flat-panel editor.
- Left/right labels: the Meshy parts named `*_l` sit at model -x, which is the wearer's right. `lrSwap` (set on exactly the `-meshy.` assets) swaps the displayed label, the "Place at" spot ids and the print-file names. Colour keys (`sleeve`, `sleeveR`, `legL`, `legR`) never change, so saved designs are untouched. The 3D side buttons already follow the wearer.
- Picker hint "The flat-panel editor for this garment is ..." now prefers the same fit as the one chosen (Men no longer points at Unisex).

## Left/right on every uniform (2026-12-12)
- Wearer's side is the one convention: a part named `_l` (or colour key `sleeve`/`sleeveL`, `legL`) sits on the viewer's left of the front view, which is the wearer's right.
- `lrSwap` is set on every `authored()` asset; the legacy scrub top and the tees already had `sleeve_l` on the wearer's left and stay unswapped. `studio-assets-checks` reads each `panels_front.svg` and fails when `lrSwap` disagrees with the canvas side.
- Classic 2D, approximate 3D, Place at and zone labels now read `sleeve`/`sleeveL` as Right sleeve and `sleeveR` as Left sleeve. Colour keys and spot ids are unchanged, so saved designs stay valid.
- Parts list shows the left part before the right; the panel picker thumbnail has a light backdrop.

## Captions, V-neck scrubs, floor shadow, export checklist (2026-12-12)
- Each flat piece has a name under it (`panelCaptions.ts`, `PanelCaptions.tsx`); no sizes, since the editor is not calibrated.
- The flat editor leaves room for the tool rail (`.ps-host` left padding on desktop).
- Scrub tops (women, men, 3/4) bake a real V opening: `meshyTop(..., { vneck: { x, top, y } })` cuts the neck wedge into its own `collar` piece laid above the body, like the polo. Re-baked; `--check` passes. Collar is a neck-area cut, no fold or binding geometry.
- The 3D contact shadow follows the garment's lowest point (`FloorShadow`), so a skirt hem is no longer left floating above it.
- "Garment pieces" shows what the ZIP will contain (artwork layers, hidden parts, mirror) from `exportChecks.ts`; it claims no DPI, size or bleed.
- Still open: white sliver at the Scrub Top sleeve opening in 3D (mesh back-face), not changed here.
