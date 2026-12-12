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
