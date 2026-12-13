# GLB fit coverage and Meshy shopping list (2026-12-12)

Rule (Dave): a fit is offered only when it has its own GLB. Female and Male are separate GLBs. Unisex exists only as its own GLB. Dress, skirt, blouse stay female. Barong stays male.
Code: `studioAssets.ts` lists one fit per flat-panel asset; `GarmentPicker.tsx` offers every flat-panel fit. All assets stay `rights_pending`.

## What exists now (own GLB per fit)
| Garment | Sleeve | Female | Male | Unisex | Flat panels |
|---|---|---|---|---|---|
| Polo Shirt | Short | yes | yes | yes | all three (female/male baked 2026-12-12) |
| Scrub Top | Short | yes | yes | yes (authored) | all three |
| Scrub Top | 3/4 | yes | **missing** | yes (authored) | female, unisex |
| T-Shirt / Round Neck | Short | yes | yes | none | tee, female and male |
| Round Neck | Long | one shared GLB (treated unisex) | **missing** | shared | shared tee-long |
| Button-Down | Short | shares the unisex GLB | **missing** | yes | none |
| Button-Down | Long | yes (BIR) | **missing** | yes | none |
| Mandarin Collar | Short | yes | **missing** | none | none |
| Mandarin Collar | Long | **missing** | yes | none | none |
| Blazer | Long, 3/4 | yes | **missing** | none | female |
| Collarless Blazer | Long, Short | yes | none (optional) | none | female |
| Blouse | Short | yes | n/a | n/a | female |
| Dress | Short | yes | n/a | n/a | none |
| Pants | none | one unisex GLB | one shared | yes | unisex |
| Shorts | none | one unisex GLB | shared | yes | unisex |
| Skirt, Pleated Skirt | none | unisex label, female garment | n/a | n/a | yes |
| Jogger Scrub Pants | none | shared | shared | yes | unisex |
| Lab Coat, Lab Coverall | Long | shared | shared | yes | lab coat |
| Jack Shirt | none | n/a | yes | n/a | none |
| Barong Shirt | Short, Long | n/a | **missing** | n/a | none |
| Polo Shirt | Long | **missing** | **missing** | none | none |

## Buy list for Meshy (credits: 60 downloads left)
Priority 1: 14 GLBs, one try each leaves 46 for retries.
| # | Save as (`meshy-out/`) | Garment | Fit | Sleeve |
|---|---|---|---|---|
| 1 | polo-long-male.glb | Polo Shirt | Male | Long |
| 2 | polo-long-female.glb | Polo Shirt | Female | Long |
| 3 | scrub-top-men-three-quarter.glb | Scrub Top | Male | 3/4 |
| 4 | button-down-short-male.glb | Button-Down | Male | Short |
| 5 | button-down-short-female.glb | Button-Down | Female | Short |
| 6 | button-down-long-male.glb | Button-Down | Male | Long |
| 7 | mandarin-short-male.glb | Mandarin Collar | Male | Short |
| 8 | mandarin-long-female.glb | Mandarin Collar | Female | Long |
| 9 | blazer-long-male.glb | Blazer | Male | Long |
| 10 | blazer-3q-male.glb | Blazer | Male | 3/4 |
| 11 | roundneck-long-male.glb | Round Neck | Male | Long |
| 12 | roundneck-long-female.glb | Round Neck | Female | Long |
| 13 | barong-short-male.glb | Barong Shirt | Male | Short |
| 14 | barong-long-male.glb | Barong Shirt | Male | Long |

Priority 2 (only if Dave wants gendered versions, now one unisex GLB): Pants male, Pants female, Shorts male, Shorts female, Lab Coat male, Lab Coat female.

## Photo to feed Meshy (all items)
- One garment, front view, flat lay or ghost mannequin. No person, no hanger, no hands.
- Plain light background, garment centred with a margin, whole garment visible, at least 1024 px on the short side.
- Sleeves relaxed at the sides, left-right symmetrical, buttons closed.
- Solid colour (navy, white or grey). No stripes, prints, logos or brand tags: colours are changed in the Studio.
- Same framing for a Female and Male pair so the two GLBs line up.

## Pinterest searches (English works best)
| # | Search |
|---|---|
| 1, 2 | "long sleeve polo shirt uniform flat lay front" ; add "women" or "men" |
| 3 | "men scrub top three quarter sleeve v neck flat lay" |
| 4, 5 | "short sleeve button down work shirt uniform flat lay" ; "men" / "women" |
| 6 | "men long sleeve button down uniform shirt flat lay" |
| 7 | "men short sleeve mandarin collar shirt flat lay" |
| 8 | "women long sleeve mandarin collar blouse uniform flat lay" |
| 9, 10 | "men blazer uniform flat lay front" ; "men three quarter sleeve blazer" |
| 11, 12 | "long sleeve crew neck tee flat lay" ; "men" / "women" |
| 13, 14 | "barong tagalog short sleeve flat lay" ; "barong tagalog long sleeve" |

## After Meshy
1. Save the GLB in `meshy-out/`, note the Pinterest pin URL and Meshy task id in the D3 provenance record. Rights stay `rights_pending`.
2. Send the GLBs to the engineer. Baking is `node tools/bake/bake-asset.mjs <garment-key> <glb>` (a `meshyTop` entry per top, plane cuts tuned by looking at the render), then register in `studioAssets.ts` with one fit.
3. Do not run Meshy for a garment that is female-only or male-only by nature.

## Update 2026-12-13: Polo tuning, side-view openings, regeneration briefs

### Polo Male and Female cuts (baker params, `tools/bake/bake-asset.mjs`)
- Male: `ax 0.47, ay 0.07, k 0.19` (was 0.43 / 0.04 / 0.19). The sleeve hem bottom is at y ~0.08, so `ay 0.04` let a thin strip of torso into the sleeve panel; `ax 0.47` keeps the torso edge in the body panel.
- Female: `ax 0.44, ay 0.11, k 0.10` (was 0.43 / 0.04 / 0.19). The old slope cut the sleeve cap into the body, which left a triangular wedge; the sleeve is now a real sleeve outline.
- Only the flat-panel split changed. The 3D surface is the same union of triangles, so side-view renders are unchanged (see openings below). Asset ids, fits, colour keys and panel spot ids are unchanged.

### Openings seen from the side in 3D (headless render, UNVERIFIED in a real browser)
Metric: light pixels fully enclosed by the garment silhouette (`/home/claude/out/scripts/repro_3d_side.py`).

| Asset (fit, sleeve) | GLB loaded | Right side | Left side |
|---|---|---|---|
| Scrub Top, Unisex, Short | scrub-top-pilot01.glb | 136 px | not measured |
| Scrub Top, Men, Short | scrub-top-men-meshy-pilot01.glb | 136 px, silhouette near-identical to Unisex (142 px differ) | not measured |
| Scrub Top, Women, 3/4 | scrub-top-women-3q-meshy-pilot01.glb | 0 px | not measured |
| Scrub Top, Women, Short | scrub-top-women-meshy-pilot01.glb | 741 px | not measured |
| Polo, Men, Short | polo-male-meshy-pilot01.glb | 0 px | 0 px |
| Polo, Women, Short | polo-female-meshy-pilot01.glb | 283 px | 175 px |

The material is already DoubleSide (`clothMaterial.ts`), and a re-cut of the Polo panels left the 3D pixel counts identical, so the opening is in the mesh surface itself, not in the shader or the panel cut. It is not fixable honestly in code: no patch geometry, no material that hides it.

### Meshy regeneration brief for the affected assets
Applies to: Scrub Top Women Short, Scrub Top Men Short, Scrub Top Unisex (if kept), Polo Female.
- Photo: one garment, front view, flat on a plain light background or on an invisible mannequin, sleeves hanging straight down, no human body, no hands, no hanger, no folds that hide the sleeve opening.
- Sleeve: a visible hem opening with the hem turned in, so the sleeve is a closed tube with an inner wall.
- Meshy settings: image-to-3D, PBR off, symmetry on, texture only for colour reference (VFRB recolours in the Studio), target ~40k triangles.
- Accept only if: a side view in the Meshy viewer shows no see-through gap at the sleeve opening and the sleeve is not a flat cone.
- Name the file `<garment>-<fit>-<sleeve>.glb` and record who made it, the source photo and the licence before it leaves `rights_pending`.

### Priority order for the remaining Meshy downloads
1. Re-generate Scrub Top Women Short and Polo Female (visible openings above), 2 downloads.
2. Polo Long male and female (no long-sleeve Polo exists), 2 downloads.
3. Button-Down Short and Long male/female, Mandarin Short male and Long female, 5 downloads.
4. Blazer Long and 3/4 male, Barong Short and Long male, Round Neck Long male and female, Scrub Top Men 3/4, 7 downloads.
5. Optional: pants, shorts and lab coat male/female.
