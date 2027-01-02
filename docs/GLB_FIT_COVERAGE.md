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

## Audit 2026-12-13 (from the live catalog and registry, not from older docs)

Customer-facing fits are Male, Female and Unisex only. There is no "Standard" fit, label or fallback anywhere in `src/` (grep: the only "Standard" hits are three.js `MeshStandardMaterial`). A missing counterpart is a missing asset, never a silent reuse of the other fit.

Legend: FP = flat-panel (baked) asset, GLB = a real 3D file exists for exactly this fit, 2D = classic editor only.

| Garment | Style | Male | Female | Unisex | Finding |
|---|---|---|---|---|---|
| Polo Shirt | Short | FP polo-male | FP polo-female | FP polo (unisex source) | complete |
| Polo Shirt | Long | 2D, **missing** | 2D, **missing** | 2D | no Long GLB for any fit |
| Scrub Top | Short | FP scrub-top-men | FP scrub-top-women | FP scrub-top (authored) | complete; openings in 3D, see above |
| Scrub Top | 3/4 | 2D, **missing** | FP women-3q | no FP | Unisex 3/4 has an authored GLB (`authored/scrub-top-vneck-three-quarter.glb`) that is not baked |
| T-Shirt | Short | FP tee.mens | FP tee.womens | not offered | complete |
| Round Neck | Short | not offered | GLB approx (fuchsia scan), no FP | not offered | Male missing; Female has no FP |
| Round Neck | Long | shared | shared | shared | **one FP (`vfrb.tee.long`) is registered under unisex+male+female**; authored by `tools/make-tee.mjs`, rights approved |
| Button-Down | Short | 2D, **missing** | 2D, **missing** | GLB approx `work-shirt-short-sleeve-capped`, no FP | only a Unisex GLB exists |
| Button-Down | Long | 2D, **missing** | GLB `button-down-bir-long` (photo), no FP | GLB `shirt-utility-beige-long`, no FP | Male missing |
| Mandarin Collar | Short | 2D, **missing** | GLB `mandarin-tunic-housekeeping`, no FP | not offered | Male missing; Female has no FP |
| Mandarin Collar | Long | GLB `shirt-mandarin-long-male`, no FP | 2D, **missing** | not offered | Female missing; Male has no FP |
| Blazer | Long, 3/4 | not offered | FP blazer-long, FP blazer-3q | not offered | Male is not in the catalog at all |
| Collarless Blazer | Long, Short | not offered | FP both | not offered | complete for Female |
| Blouse | Short | not offered | FP blouse | not offered | Female-only, complete |
| Dress | Short | not offered | GLB approx `dress-bir-green-yellow-collar`, no FP | not offered | Female-only by rule; no FP |
| Skirt, Pleated Skirt | none | not offered | not offered | FP (labelled Unisex) | **owner decision**: skirts are physically female; the catalog labels them Unisex |
| Pants, Shorts, Jogger Scrub Pants | none | not offered | not offered | FP each (labelled Unisex) | one GLB each; Male/Female pairs optional |
| Lab Coat | Long | not offered | not offered | FP lab-coat-long | Unisex by rule, complete |
| Lab Coverall | Long | not offered | not offered | GLB `lab-coverall-garment`, no FP | Unisex by rule; needs a coverall bake config |
| Barong Shirt | Short, Long | 2D, no fit label | not offered | not offered | male-only garment; no GLB (the `polo-barong-brown` scan is a polo-barong, not a formal barong) |

### Incorrectly shared or mislabelled
1. `vfrb.tee.long` (Round Neck Long) is one FP registered under three fits. Left unchanged: removing it would drop Round Neck Long from Male and Unisex users until real per-fit GLBs exist (items 11 and 12 below). Needs an owner decision.
2. Skirt and Pleated Skirt carry fit `unisex` in the catalog. Needs an owner decision (Female by your rule).
3. `shirt-utility-beige-long.glb` is registered as the Button-Down Long **Unisex** model, but the gallery table (`modelCatalog`) tags the same photo `male`. If it is a men's shirt, Button-Down Long Male already exists and Unisex Long does not (row 6 would then be satisfied). Needs an owner decision.
4. `SCRUB_3Q_PILOT` was listed twice in `UV_BAKED_ASSETS`; fixed in this branch (the uniqueness test is in `withSleeve.test.ts`).

### Real GLB, no flat panel yet (bakeable without spending Meshy credits)
Scrub Top Unisex 3/4 (authored GLB), Mandarin Long Male, Mandarin Short Female, Button-Down Long (Female and Unisex), Button-Down Short Unisex, Round Neck Short Female, Dress, Lab Coverall. Each needs its own baker entry and cut tuning like the Polo work; none was attempted in this pass.

### Confirmed missing GLBs (verified against the catalog above)
The 14-item list from 2026-12-12 stands. Order is unchanged and the Blazer and Polo Unisex rows need an owner decision before downloads are spent.

| # | File to create | Garment | Fit | Style | Why missing |
|---|---|---|---|---|---|
| 1 | polo-long-male.glb | Polo | Male | Long | no Long Polo GLB at all |
| 2 | polo-long-female.glb | Polo | Female | Long | same |
| 3 | scrub-top-men-three-quarter.glb | Scrub Top | Male | 3/4 | only Women 3/4 exists |
| 4 | button-down-short-male.glb | Button-Down | Male | Short | only a Unisex Short GLB |
| 5 | button-down-short-female.glb | Button-Down | Female | Short | same |
| 6 | button-down-long-male.glb | Button-Down | Male | Long | Long exists for Female (BIR) and Unisex only |
| 7 | mandarin-short-male.glb | Mandarin Collar | Male | Short | only the Female housekeeping tunic |
| 8 | mandarin-long-female.glb | Mandarin Collar | Female | Long | only Male Long |
| 9 | roundneck-long-male.glb | Round Neck | Male | Long | shared authored GLB |
| 10 | roundneck-long-female.glb | Round Neck | Female | Long | shared authored GLB |
| 11 | blazer-long-male.glb | Blazer | Male | Long | catalog is Female-only; add only if VFRB offers Men's blazers |
| 12 | blazer-3q-male.glb | Blazer | Male | 3/4 | same |
| 13 | barong-short-male.glb | Barong | Male | Short | no barong GLB |
| 14 | barong-long-male.glb | Barong | Male | Long | no barong GLB |
| R1 | scrub-top-women-short.glb (redo) | Scrub Top | Female | Short | 741 px see-through gap at the sleeve |
| R2 | polo-female-short.glb (redo) | Polo | Female | Short | 283 px / 175 px gap at the sleeve |

### Reference pages (research only, rights not verified)
I could read the text of these pages but could not view their photos from here, so which photo is garment-only and straight-on is **not confirmed**. Pinterest is not reachable from this workspace; use the search phrases to find a clean flat or ghost-mannequin image yourself.

| Item | Reference page | Pinterest or Google search phrase |
|---|---|---|
| 1 Polo Long Male | the navy long-sleeve polo photo you attached (Stedman-style) | `men long sleeve polo shirt flat lay front white background` |
| 2 Polo Long Female | the royal blue long-sleeve women's polo you attached | `women long sleeve polo shirt ghost mannequin front` |
| 3 Scrub 3/4 Male | the black V-neck 3/4 scrub you attached (a model photo; prefer a garment-only shot) | `mens v neck scrub top three quarter sleeve flat lay` |
| 4 Button-Down Short Male | https://www.academy.com/shop/pdp/dickies-mens-short-sleeve-work-shirt-200923614 and https://www.landsend.com/products/mens-short-sleeve-straight-collar-work-shirt/id_332446 (has Front and Back images) | `mens short sleeve work shirt flat lay front back` |
| 5 Button-Down Short Female | https://landsend.com/products/school-uniform-womens-short-sleeve-broadcloth-shirt/id_338848 (Front and Back images) | `womens short sleeve oxford shirt ghost mannequin front` |
| 6 Button-Down Long Male | https://landsend.com/products/mens-long-sleeve-straight-collar-work-shirt/id_310240 and https://www.landsend.com/products/mens-long-sleeve-indigo-work-shirt/id_396003 (Front and Back images) | `mens long sleeve work shirt flat lay navy front back` |
| 7 Mandarin Short Male | https://www.webstaurantstore.com/g/425/uncommon-chef-0921-white-customizable-short-sleeve-cook-shirt-with-mandarin-collar | `mens short sleeve mandarin collar shirt front white background` |
| 8 Mandarin Long Female | https://workuniformcompany.co.uk/products/womens-mandarin-collar-shirt-long-sleeved | `womens long sleeve mandarin collar shirt ghost mannequin` |
| 9, 10 Round Neck Long | https://www.customink.com/products/t-shirts/long-sleeve-t-shirts/tultex-fine-jersey-crewneck-long-sleeve-t-shirt/2807800 | `long sleeve crew neck tee flat lay front back` (one search per fit) |
| 11, 12 Blazer Male | https://www2.hm.com/en_us/productpage.1312981002.html (single-breasted, notch lapel, two flap pockets) | `mens single breasted blazer ghost mannequin front` |
| 13, 14 Barong Male | https://vintagallery.com/products/unisex-short-sleeved-barong-kontra-katatagan and https://barongwarehouse.com/blogs/barong-bridges/barong-tagalog-for-men-and-women-from-the-philippines-what-it-is-and-how-to-buy-it | `barong tagalog long sleeve flat front` and `barong tagalog short sleeve flat front` |
| R1, R2 | your own current Scrub Women and Polo Female photos | same photos, re-run with the settings below |

Pinterest and shop photos are research references only. Keep them out of the repository. Do not feed a photo whose logo or embroidery you do not have permission to reproduce.

### Meshy prompt template (use per item, replace the bracketed parts)
`A [fit: men's | women's] [short | long | three-quarter]-sleeve [garment] uniform, garment only, no person, no mannequin, front-facing, sleeves hanging straight down and slightly away from the body, closed sleeve tubes with a visible hem opening, plain solid [navy] fabric, no logos, no embroidery, no folds hiding the sleeve openings, clean even topology.`
- Add for collars: Polo "folded flat collar with a two-button placket"; Mandarin "short stand collar, no fold"; Button-Down "pointed collar, full button placket, chest pockets only if the photo shows them"; Barong "sheer-look collar-and-pechera front, no embroidery".
- Settings: image-to-3D from one front photo, symmetry on, texture only as colour reference, about 40k triangles, GLB output.
- Accept a result only if a side view in the Meshy viewer shows no see-through gap at the sleeve opening, the sleeve is not a flat cone, and there is no body inside the garment.

### Download plan (about 60 left)
| Tier | Items | Downloads | Note |
|---|---|---|---|
| 1 Fix what is visibly broken | R1, R2 | 2, up to 4 with one retry each | retries do not count as new variants |
| 2 Missing Long sleeves | 1, 2, 6, 8, 9, 10 | 6 | the Studio already shows Long for these |
| 3 Missing counterparts | 3, 4, 5, 7 | 4 | |
| 4 Owner decision first | 11, 12, 13, 14 | 4 | only if VFRB offers Men's blazers and barongs |
| Total (no retries) | | 16 | leaves about 44 downloads for retries and for Male/Female pants, shorts and lab coat if wanted |

No Meshy credits were used and no GLB was generated in this pass.

### Update 2026-12-13 (late)
- Mandarin Collar / Short / Female now has a baked flat panel (`vfrb.mandarin-short-female-meshy.pilot01`, source `mandarin-tunic-housekeeping.glb`, ax .27 ay .02 k .2). Still rights_pending.
- Mandarin Long Male not baked: arms hang against the torso in the front view, so one planar armhole cut cannot separate them. Needs a different cut or a regenerated A-pose GLB.
- Round Neck Short Female (`vfrb.roundneck-short-female-meshy.pilot01`, ax .22 ay .03 k .35) and Button-Down Long Female (`vfrb.buttondown-long-female-meshy.pilot01`, ax .15 ay -.41 k 0 out .3) baked and registered; still rights_pending. Button-Down arms hang against the torso, so the planar cut gives a boxy body with the shoulders on the sleeve panels (raglan-like); a regenerated A-pose GLB would cut cleaner.

## Update 2026-12-14: start-path routing

Full table: `docs/ROUTING_MATRIX.md` (regenerate with `WRITE_MATRIX=1 npx vitest run src/pages/client/design-studio/startRouting.test.ts`; pilot assets included).

- Build from scratch: flat panels when a registered asset matches garment, sleeve and fit; otherwise the classic editor. No fit fallback.
- Use as model: a card says "Flat panels with matching 3D" exactly when Build from scratch would open flat panels for the same combination (test-enforced). Other cards say "3D preview only" and name the cuts that do have panels.
- Use as template: a photo template whose top garment has a registered asset opens in the panel editor (the photo supplies colours only). Kinds: Uniform set (both pieces exist), Single garment, Dress. Sets whose bottom has no asset open the bottom in the classic editor.
- Picker chips ("Uniform set · flat panels") ship as `picker-template-kind.patch` (GarmentPicker.tsx belongs to Account 1).

Templates still without flat panels for their top piece (need a verified GLB or a different source): Short-Sleeve Notch Jacket (set), Peplum Top (set), Barong Shirt (set), Button-Down Short Male (Two-Tone set), Mandarin Collar Long Male (Polka Dot), Utility Work Shirt, Dress family except BIR Official (Belted Shift, Maternity Tunic), Open-Front Blazer, Asymmetric Collar Blouse, Belted Tunic Blouse, Jack Shirt. Bottoms without panels: Pantsuit Trousers, Men's Slacks, Creased Trousers, Midi Pencil Skirt (parametric custom garments), Pleated Skirt, Shorts.

Dress (female, Short) is now baked from `dress-bir-green-yellow-collar.glb` (`vfrb.dress-bir-meshy.pilot01`, rights_pending, params ax .3 / ay .35 / k 0): body plus two cap-sleeve pieces; the stand collar stays part of the body panel. Headless render only, not BROWSER-VERIFIED.

### Intake of a new GLB (2026-12-14)
1. Name the file after its template id (e.g. `peplum-set-navy.glb`), one garment per file; set photos must be split into top and bottom GLBs.
2. `node tools/bake/auto-tune.mjs <file.glb>` screens armhole cuts with the real baker and prints the cleanest candidates (one piece each, sleeves 4-30% of the area). It never registers anything.
3. Look at the winner's panels, bake it with `bake-asset.mjs` into `public/studio-assets/<dir>`, register it in `studioAssets.ts` (rights_pending) and run the checks.
4. "none clean" means the arms hang against the torso: that GLB needs an A-pose source, not a different cut.

## Update 2026-12-15: Maternity Tunic Dress (female, 3/4)
- Source: Meshy free-plan GLB generated 2026-12-14 from a VFRB photo; geometry only, so `tools/bake/add-uv.mjs` added normals and a planar front/back UV (geometry unchanged). Rights stay `rights_pending` until the licence is documented.
- Baked with `meshyTop('dress-maternity', { ax: 0.35, ay: 0.02, k: 0 })`; opens in the panel editor under `VITE_STUDIO_PILOT=1`.
- Not baked: Belted Shift Dress (Elegant Beige Belted Dress) because the belt leaves stepped notches at the waist cut.
- Fused top+bottom GLBs (Gray Pantsuit, Midnight Peplum Suit, Security Uniform, Brown Shirt and Black Pants) are one mesh with no UVs; they cannot be split honestly. Regenerate top-only and bottom-only from cropped single-garment photos (A-pose).

## Update 2026-12-15: Barong Shirt, Two-Tone Shirt, Men's Slacks
- Meshy free-plan GLBs generated 2026-12-15 from cropped VFRB photos (geometry only; planar UV via `tools/bake/add-uv.mjs`). Rights stay `rights_pending`.
- Barong Shirt (male, Short) and Two-Tone Shirt (male, Short): `meshyTop(... { ax: 0.46, ay: -0.12, k: 0.1 })`. Collar and placket stay in the body panel. A small armpit hook remains (source geometry). The Two-Tone shoulder stripes are texture, not geometry.
- Men's Slacks (male): plane-cut legs and waistband like Pants. Known defect: the source mesh has the legs spread wide apart, so the 3D stance is wider than a real trouser and the right hem is ragged.
- Not baked: Sapphire Square Neck Dress (bottom geometry is malformed) and the Two-Tone Tracksuit (flat-lay source: four flat copies, depth 0.11, 8 components).

## Update 2026-12-15 (2): Jack Shirt, Asymmetric Collar Blouse
- Both baked from existing single-garment GLBs in `vfrb-derived` with `meshyTop(... { ax: 0.46, ay: -0.12, k: 0.1 })`; collars stay in the body panel; a small armpit hook remains (source geometry). `rights_pending`.
- Screened and NOT registered: Round Neck Tunic Blouse (right sleeve leaves a sliver and the waist steps), Open-Front Blazer (screened: the open front leaves no closed body to cut; not registered).
- Flat panels added Dec 16: Short-Sleeve Notch Jacket (female, Short) and Peplum Top (female, Short) from derived single-garment GLBs, cut with the A-pose armhole line; Round Neck Short Female re-cut (ax .20, ay .03, k .30) so the sleeves are full pieces ending at the armpit. Not BROWSER-VERIFIED.

## Dec 16 (later)
- Men's Slacks: the source GLB holds two pairs (front view and back view) side by side; the baker now keeps one (`derive.pair`) and splits it into real left/right legs and a waistband.
- Midi Pencil Skirt: the source skirt still carried a peplum hem at the top; `derive.crop` removes it. The silhouette is still wider at the waist than a true pencil skirt (source geometry), so a cleaner skirt GLB is wanted.

## Dec 16 (Meshy batch 3, 9 GLBs)
- Registered: Midi Pencil Skirt now from Beige Pencil Skirt (fitted waist, hip curve, clean hem); Men's Slacks now from Navy Dress Pants (slim, clean hems); Mandarin Collar Short male from Black Embroidered Short Sleeve Shirt (stand collar and sleeves are separate panels).
- Not registered (no catalog family to attach them to, or unusable): Black Dress Pants (flared hem), Black Wide Leg Trousers, Black Drawstring Jogger Pants (single pair, good; authored Jogger Scrub Pants keeps its pocket/cuff zones, owner decision), Black Leather Trousers (front and back pair in one file, needs `derive.pair`), Embroidered Filipiniana Blouse (butterfly sleeves; no matching family), Black Dress Pants with Belt (loose block floating beside the leg: unusable).
- Lab Coverall: `lab-coverall.glb` is a fused human figure (hood, arms, hands), so it is not a garment-only mesh and stays unregistered; it needs a single-garment, A-pose GLB.

## Dec 16 (jogger + wide-leg pantsuit)
- Jogger Scrub Pants: authored jogger replaced by Meshy Black Drawstring Jogger (waistband, two legs, cuffs separate). Drawstring/pockets stay part of the leg panels. GLB-VERIFIED, rights_pending.
- Pantsuit Trousers: source swapped to Black Wide Leg Trousers (flared, distinct from slacks/jogger). Pantsuit thumbnail refreshed; jogger thumbnail not regenerated (falls back to the glb-less card).

## Dec 16 GLB audit (46 usable single-garment GLBs, non-mannequin)
- BAKED (35 sources, flat panels from mesh geometry): all entries in `tools/pants-bake-checks.mjs` SRC.
- OPEN, superseded by a better source: `pantsuit-trousers-gray`, `slacks-male-tailored` (two pairs side by side), `pencil-skirt-navy`, `processed/pants-trousers`, `processed/skirt-pencil`, `processed/shorts-textured`.
- OPEN, bakeable next (needs a catalog family or owner decision): `shirt-mandarin-long-male`, `shirt-utility-beige-long`, `processed/work-shirt-short-sleeve(-capped)`.
- NOT bakeable honestly: `lab-coverall-garment` (fused human figure), Open-Front Blazer (open front), Belted Shift Dress (belt notches), Black Dress Pants with Belt (floating block), Black Leather Trousers (two flat pants).
- No GLB bounded by catalog yet: Black Dress Pants (flared), Wide Leg (used for Pantsuit), Filipiniana Blouse (butterfly sleeves).

## Redundant "Traced from reference photos" gallery (patch for Account 1, GarmentPicker.tsx)
`DERIVED_FAMS` (line ~348) lists Belted Shift Dress and Maternity Tunic Dress, which the Dress category already covers. Suggested one-line patch:
`const DERIVED_HIDE = new Set(['dress-butter-belted','dress-tunic-maternity-navy']); const DERIVED_FAMS = ALL_FAMILIES.filter(f => f.derived && tierOfFamily(f) !== 'reference' && !DERIVED_HIDE.has(f.id));`
(I did not edit GarmentPicker.tsx: Account 1's file.) Verify the ids against `derivedFamilies.ts` ROWS before applying.

## Dec 17 (Tripo batch, 13 GLBs)
- All 13 were normalised (dequantized, centred, 1.9 tall) into `/home/claude/meshy-norm`; every one is garment-only and upright (front silhouettes checked in the sandbox).
- Baked: Mandarin Collar / Long / male (white polka-dot shirt). Replaced a stale duplicate `mandarin-long-male-meshy` baker entry.
- Not baked yet: Barong Short (swap candidate), Barong Long (no catalog family), Round Neck Long (blue), Mandarin Short male beige (variant), Creased Trousers swap (white trousers), Polo red, Collarless blazer tan, Pinstripe blazer, Vest blouse, Black leather skirt, both dresses.

## Dec 17 (evening): Round Neck Long precision bake
- `roundneck-long-meshy` baked from `roundneck-long-blue.glb` (Tripo, normalised Draco). Armhole cut ax 0.5, ay -0.95, k -0.05; body + two sleeve panels; neckline stays in the body panel.
- Registered ahead of the approved tee-long block, fits unisex/male/female. `uvBakedAssetFor` now skips assets the build may not show, so builds without VITE_STUDIO_PILOT still open the approved tee.
- Status: TEST-VERIFIED (618/618, 1031/1031, 129/129); BROWSER-VERIFIED: no (needs Dave).

## Dec 18: remaining-nine comparison (Account 7)
Each new GLB was baked and rendered beside the existing asset of the same garment slot before anything was replaced.
| GLB | Decision | Why |
|---|---|---|
| mandarin-short-male-beige | REPLACED Mandarin Collar Short (male) | Symmetric sleeves and smooth hem; the old source had an asymmetric, ragged edge. Cut ax .5, ay -.1, k .2, out .12, collar .26/.78. |
| blazer-pinstripe-royal | REPLACED Collarless Blazer Short (female) | The gallery maps it to this slot; true centre-back slit and smoother hem. Cut ax .45, ay .05, k .2, out .12. |
| barong-long-male-navy | ADDED Barong Shirt Long (male) | `Barong Shirt` already lists Short and Long in customGarment PARAM_FAMILIES, so no new family or backend name. Cut ax .5, ay -.95, k -.05, out .12, collar .2/.84. |
| polo-red-claremont | KEPT existing polos | Cleaner hem than Polo (male), but its fit is not documented; owner decides. |
| blazer-collarless-tan | KEPT existing | Comparable to Collarless Blazer Long (female); no clear gain. |
| set-vest-blouse | KEPT existing Blouse | Different style (notched hem); existing is equally clean. |
| dress-sheath-denim-blue, dress-shift-geometric | KEPT existing dresses | Sheath is a different style (no collar); shift has a ragged hem. A second Dress asset would need a free catalog slot. |
| corporate-skirt-black-leather | KEPT existing Skirt | Short bubble skirt vs the catalog straight skirt; needs its own family (owner/Account 1). |

## Dec 18: real buttons as their own panel
- Tripo/Meshy meshes model buttons as clusters of tiny triangles. `derive-single-mesh.mjs` now has an opt-in `trims` step: small-triangle clusters that are button-sized, on the front and near the placket centre line become a `buttons` surface panel (own colour in 2D and 3D). Every triangle is a source triangle; the body keeps its shape because the button dome fills its own hole.
- Applied to Mandarin Collar Short (men, 6 buttons) and Barong Shirt Short (men, 5 buttons); both clean in the render.
- NOT applied: Mandarin Long (polka-dot, wrinkled mesh gives fragments), Barong Long (only 3 of the buttons are detectable). Incomplete buttons would be misleading, so those assets keep buttons inside the body panel.
- Pocket: `trims.pocket` (box + fine-detail triangles) exists in the baker but no asset uses it; on the one candidate tried (polka-dot) it returned scribbles, not a pocket outline.
- Status: GLB-VERIFIED (sandbox render), TEST-VERIFIED (633/633, 1076/1076); BROWSER-VERIFIED: no.

## Dec 18 — armhole polyline (tool only)
`meshyTop({ armhole: [[y, |x|], …] })` builds a convex max-of-lines armhole from silhouette armpit-gap centres. Tried on Barong Long: the hem flared and notched versus the straight cut, so it was NOT adopted; the straight cut stays. Existing bakes are byte-identical (drift 1076/1076).

## Dec 18 — Barong sleeve artwork shards: root cause and fix
**Cause (TEST-VERIFIED on the shipped GLB + manifest, sandbox render):** the baker picked front/back panel triangles with a per-height mean centre line, while `derive-single-mesh` had already laid the UVs out by its own (slightly different) centre line. Triangles near that line were in the front panel but sat in the back half of the UV atlas, so 7–9% of the Barong sleeve UV texels were claimed by both panels and the later bake overwrote the earlier one (red/blue interleaving). Whole coarse triangles (~230 per sleeve) also made the boundary zig-zag, and the drape fold-over put 8–13% of sleeve UV area in reversed projection.
**Not the cause:** per-triangle distortion (sleeve UV→panel scale is uniform, no skewed triangles), the shader, or the 2D panel SVG.
**Fix (source surface preserved, no shader/deformation):** opt-in `robustSleeves` in `meshyTop` → sleeves and body use a mid-range centre line and are cut once on the plane z = mid-depth (`splitZ`, same clip used for every other cut), and the baker assigns panels by the UV half (`splitByUv`) so selection and UV layout can never disagree.
| asset | cross-panel UV overlap before → after | sleeve fold-over UV area before → after |
|---|---|---|
| Barong Short (men) | sleeves 7.6–9.3% → 0%; body 0.4% → 0% | 1.4–12.7% → 0.1–0.2% |
| Mandarin Short, Round Neck Long, Mandarin Long, Collarless Blazer (Short, Long), Barong Long | → 0% | within 0–6% (Barong Long front sleeves 5% → 13%, visually clean in render) |
Untouched (hashes identical, drift 1076/1076): every other asset. Collars are still folded geometry; collar shards are not fixed.

## Dec 19 — sleeves as outer/inner faces (artwork can sit in the middle of a sleeve)
`sideSleeves` (Barong Short/Long, Mandarin Short/Long, Round Neck Long, Collarless Blazer Long): the sleeve is cut on its own centre plane (`splitX`) and projected from its side (`project: 'side'`), so the front panel is the continuous outer face and the back panel the inner face; pieces lie beside the body with a seam gap. Fold-over on the outer face 0.1–3% (Round Neck/Barong Long inner face 17–22%, hidden against the torso). Collarless Blazer Short stays on the front/back split: its outer view looked worse (44–50% inner fold-over, shape broke). Checks: `studio-assets-checks` overlap now reads each path's first (main) ring only, because Barong Long's back sleeve carries a small second loop that merged into one bogus ring (no real overlap; panel x-extents are disjoint). Sandbox renders only, not BROWSER-VERIFIED.
Still open: collars (folded geometry), Lab Coverall flat pattern (no garment-only GLB), real pockets/zippers (no coherent mesh feature), ruler and Canva-style fabric/pattern/layout tools in the flat-panel editor (Account 1 files).

## Dec 19 afternoon: side-view sleeves on seven more tops (SANDBOX/TEST-VERIFIED, not browser-verified)
Round Neck Short, Blouse, Notch Jacket, Peplum, Asym Blouse, Mandarin Short Female and Jack Male now bake sleeves as outer/inner faces (`robustSleeves` + `sideSleeves`). Outer-face fold-over 0-1.1% on all; inner faces 28-63% (hidden against the torso, real geometry only, unchanged policy). Round Neck Short's triangular wedge sleeves become cap-shaped pieces. Collarless Blazer Long's narrow blue strip in 3D front view is real occlusion by the torso, not a bug. Inner-face holes (Round Neck Long) are source-mesh gaps where the sleeve is fused into the torso; they are not filled.
Editor: the on-canvas rotate knob now clears the selection bar (`ROTATE_KNOB_CLEAR`) and snaps every 15 degrees.

## Dec 20 (Batch 2: Lab Coverall)
- Correction: `lab-coverall-garment.glb` is a garment-only coverall (point collar, centre placket, two chest flap pockets, cuffs, separate legs), not a fused figure; only `lab-coverall.glb` (hooded figure) stays rejected.
- Baked `vfrb.lab-coverall-meshy.pilot01` (Unisex, Long): collar, body (to the crotch), two side-view sleeves, two legs. Chest flap pockets, zipper and waist seam stay in the body panel (printed Trims only; no pocket geometry claimed).
- GLB-VERIFIED, TEST-VERIFIED (studio-assets 648/648, pants-bake 1134/1134). Sandbox headless run: per-panel colours and mid-sleeve rectangle land on the correct 3D surface (evidence in `docs/evidence/batch2/`). Not BROWSER-VERIFIED until Dave tests. rights_pending; 2D is not a manufacturing-accurate pattern.
