# Batch 1: sleeve and text-rotation verification (HEAD 0b9a5f9)

Method: the real Design Studio served by Vite (`VITE_STUDIO_PILOT=1`) driven by headless Chromium (swiftshader WebGL) with a local-only fake customer session and stubbed `/api`. This is SANDBOX-BROWSER evidence, not Dave's browser, so nothing here is BROWSER-VERIFIED.

| Garment (asset) | Reached via | 2D sleeve piece | Artwork mid-sleeve in 3D | Colours per side |
|---|---|---|---|---|
| Blouse | scratch | cap | outer face, correct | correct |
| Mandarin Collar Short (F) | scratch | cap | outer face, correct | correct |
| Short-Sleeve Notch Jacket | template | cap | outer face, correct | correct |
| Peplum Top | template | cap | outer face, correct | correct |
| Round Neck Short (F) | scratch, Women | cap (was triangle) | outer face, correct | correct |
| Jack Shirt (M), Asymmetric Collar Blouse | not reachable in the picker (reference-photo only) | UNVERIFIED in the browser; panels and fold-over are GLB-VERIFIED only | | |

Rotation: dragging the on-canvas knob rotated a text box to 105 degrees (a multiple of 15). The knob sits below the selection bar. 2D and 3D orientation matched.
Text: "Your text" reads correctly on the front and the back of Barong Long in 2D and 3D. The reversed text in Dave's screenshot is not reproducible at default; a 180-degree Rotation value produces it.
Pencil Skirt: front and back silhouettes follow the real curve, waistband separate, no bad cut found.
Mobile 390px: Blouse editor has no horizontal overflow.
Evidence images: `docs/evidence/batch1/`.
