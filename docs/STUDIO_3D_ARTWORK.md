# 3D artwork render test, 2026-12-01

Each served model was opened in the Studio with a magenta mark on the 2D front and a cyan mark on the 2D back, then rendered in 3D
(headless Chromium, software WebGL, local copies of the model files) from the front and after half a turn.
Columns show sampled pixels of the correct mark / the other side's mark. A pass needs both marks visible from their own side only.

**This proves presence and front/back separation. It does not prove exact position or size:** placement was compared by eye only.
The two flat-panel T-shirt styles and the Round Neck Long use a different (baked) path and are not in this table.

| Garment | Sleeve | Fit | Model | Front view | Back view | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Polo Shirt | Short | male | polo-shirt | 450 / 0 | 450 / 0 | Pass |
| Polo Shirt | Short | female | polo-shirt | 450 / 0 | 467 / 0 | Pass |
| Polo Shirt | Short | unisex | polo-shirt-unisex-short | 368 / 0 | 368 / 0 | Pass |
| Round Neck | Short | female | round-neck-fuchsia | 864 / 0 | 864 / 0 | Pass |
| Pants | - | unisex | pants-straight-authored | 280 / 0 | 276 / 0 | Pass |
| Shorts | - | unisex | shorts | 557 / 0 | 588 / 0 | Pass |
| Skirt | - | unisex | skirt-pencil-lofted | 407 / 0 | 408 / 0 | Pass |
| Pleated Skirt | - | unisex | pleated-skirt | 792 / 0 | 759 / 0 | Pass |
| Button-Down | Short | unisex | work-shirt | 513 / 0 | 532 / 0 | Pass |
| Button-Down | Long | unisex | button-down-utility-long | 294 / 0 | 326 / 0 | Pass |
| Button-Down | Long | female | button-down-bir-blouse | 468 / 0 | 492 / 0 | Pass |
| Blouse | Short | female | blouse-notch-short | 399 / 0 | 396 / 0 | Pass |
| Blazer | Long | female | blazer-long | 450 / 0 | 434 / 0 | Pass |
| Blazer | 3/4 | female | blazer-three-quarter | 345 / 0 | 451 / 0 | Pass |
| Collarless Blazer | Long | female | collarless-blazer-long | 294 / 0 | 367 / 0 | Pass |
| Collarless Blazer | Short | female | collarless-blazer-short | 376 / 0 | 397 / 0 | Pass |
| Mandarin Collar | Short | female | mandarin-tunic | 468 / 0 | 457 / 0 | Pass |
| Mandarin Collar | Long | male | mandarin-shirt-long-male | 368 / 0 | 368 / 0 | Pass |
| Dress | Short | female | dress-collared-short | 290 / 0 | 280 / 0 | Pass |
| Open-Front Blazer | - | female | derived-blazer-open-front-black | 1038 / 0 | 1459 / 0 | Pass |
| Asymmetric Collar Blouse | - | female | derived-blouse-asymmetric-blue | 1823 / 0 | 1897 / 0 | Pass |
| Belted Tunic Blouse | - | female | derived-blouse-tunic-roundneck-blue | 1836 / 0 | 1852 / 0 | Pass |
| Belted Shift Dress | - | female | derived-dress-butter-belted | 539 / 0 | 538 / 0 | Pass |
| Maternity Tunic Dress | - | female | derived-dress-tunic-maternity-navy | 758 / 0 | 758 / 0 | Pass |
| Scrub Top | Short | female | scrub-top | 468 / 0 | 468 / 0 | Pass |
| Scrub Top | Short | male | scrub-top | 560 / 0 | 580 / 0 | Pass |
| Scrub Top | Short | unisex | scrub-top-vneck-authored-short | 630 / 0 | 630 / 0 | Pass |
| Scrub Top | 3/4 | female | scrub-top-women-three-quarter | 294 / 0 | 311 / 0 | Pass |
| Scrub Top | 3/4 | unisex | scrub-top-vneck-authored-three-quarter | 481 / 0 | 494 / 0 | Pass |
| Jogger Scrub Pants | - | unisex | pants-jogger-authored | 299 / 0 | 294 / 0 | Pass |
| Lab Coat | Long | unisex | lab-coat-long | 368 / 0 | 384 / 0 | Pass |
| Lab Coverall | Long | unisex | lab-coverall | 204 / 0 | 204 / 0 | Pass |
| Jack Shirt | - | male | derived-jack-shirt-two-tone | 1836 / 0 | 1923 / 0 | Pass |
| Mandarin Blouse (Reference) | - | female | derived-blouse-mandarin-yellow | 1706 / 0 | 1755 / 0 | Pass |
