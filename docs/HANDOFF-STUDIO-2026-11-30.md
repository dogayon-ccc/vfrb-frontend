# Studio handoff, 2026-11-30

Branches: frontend `feat/studio-textiles-keepout`, backend `chore/remove-stray-get-file`.
Neither is merged into `main`. When this was written the frontend branch was more than 83 commits ahead of `main`, and `vercel.json` builds only `main`.

## Is 2D and 3D fully supported?

No. It is complete for two choices: **T-Shirt, short sleeve** and **Round Neck, long sleeve**. They are edited on flat pieces and the 3D is painted from those pieces.
Every garment, sleeve and fit is listed in [STUDIO_SUPPORT.md](STUDIO_SUPPORT.md) (46 rows: 2 baked, 29 approximate 3D, 15 2D only).

| Part | Flat-panel shirts | Garments with approximate 3D | 2D-only garments |
| --- | --- | --- | --- |
| Body, sleeves, collar colour | Each part, left and right sleeve separately | Only the parts listed per row; many have one body colour | 2D parts only |
| Fill | Solid and gradient | 2D patterns; 3D shows them only on listed rows | 2D patterns |
| Text, logos, shapes in 3D | Same artwork as 2D | Only rows marked Yes | None |
| Back of the garment | Edited and shown | Only rows marked Yes | 2D back where the template has one |
| 300 DPI print files | Not available (no print calibration) | See the Print files dialog | See the Print files dialog |
| Accuracy | Preview shape made by this project, not a VFRB production pattern | Model shape and seams can differ from 2D | Not applicable |

Limits of the flat-panel shirts: artwork does not cross a seam, no size calibration, no pockets, no cuff or hem ribs as separate parts.
An older design with silhouette artwork, a fabric pattern or a reference photo stays in the silhouette editor.

## Changes since e1b6219

- `f6979af`: VFRB T-shirt (men's and women's) with matching flat pieces and 3D, gradient fill, cloth rendering, view exports, order-page 3D framing, set preview fix.
- This commit:
  - Round Neck long sleeve: same flat-panel editing and 3D (`tools/make-tee.mjs`, `public/studio-assets/tee-long/`). Round Neck short sleeve is unchanged.
  - Sleeve switch inside the panel editor. It refuses to switch while artwork is on the pieces.
  - Order previews and the top bar offer 3D for flat-panel designs.
  - Set preview sizes cloth shirts by garment length, so the top covers the waistband.
  - `tools/support-matrix.mjs` writes the support table from the code (`--check` fails when stale).

The backend was not edited in either commit.

## Models

The 95 files in Cloudinary `models-v2` matched the local folder byte for byte (owner's run of `tools/glb-upload.mjs --verify`).
Keep `models-draco` until the live site has been checked. The new shirts load from `public/studio-assets/`, not Cloudinary.

## Evidence for this commit

- Every `tools/*checks.mjs` script exits 0. Skipped: `uv-overlap-checks` and one step of `studio-mapping-checks` (`VFRB_PILOT01_DIR` not set).
- `vite build` passes. TypeScript has 549 errors, the same count as before this commit.
- Headless browser with a mocked API, Round Neck long sleeve: panels, text, 3D front/side/back, set preview, order submit (asset id and artwork in the request), order-page 3D, PNG and PDF export, 375 px layout, sleeve switch both ways and the artwork refusal.

## Not verified

Live site, real backend, real phone, production printing. The PDF was saved but not inspected page by page.

## Open work

1. Owner: replace the Cloudinary key pair that was pasted into a chat, update every place that uses it (the backend has Cloudinary code), then disable the old pair.
2. Owner decision: merge into `main`. Production does not change until then.
3. Flat-panel versions of Polo, Button-Down, Scrub Top and bottoms. Each needs its own collar, placket, pocket or leg shapes.
4. Rough edges on the scrub 3D, and print calibration (needs VFRB measurements from the owner).
5. Master prompt batches 2, 4, 5 and 6 are not complete.
6. `PanelWorkspace.tsx` is over the 500-line limit.
