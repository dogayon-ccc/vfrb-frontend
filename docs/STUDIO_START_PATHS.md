# Studio: four ways to start, and Split view

All paths use the same editor and design format. Code: `StartHub.tsx`, `ModelLibrary.tsx`, `modelCatalog.ts`.

| Path | What happens | Limits |
|---|---|---|
| Build from scratch | Category, blank vector garment, editor | Not pattern drafting. |
| Use a template | VFRB template gallery, opens as the customer's own copy | |
| Start from a reference | Front and optional back picture, each checked by the upload guard; swap, replace or remove; shown as guides: move, resize, rotate, fade, hide | Kept in this browser tab only. Not saved with the design, exported or ordered. No locking control is needed: it cannot be dragged on the canvas. Panel garments show it over the panel only. In the canvas editor the guide follows the garment view; the panel editor does not report its view, so the customer picks Front or Back (auto-follow needs `PanelWorkspace` to pass `face` to `TraceLayer` and `TraceControls`, Account 1). The untouched original file stays on the customer's device; the tab holds a smaller copy. |
| Start from a 3D model | Library of served models with real-geometry thumbnails, then 3D (panel garments open Split) | No model is verified. No customer `.glb` import. |
| Continue recent design | Restores the account draft; My Designs link | |

**Split** is now on the 2D silhouette editor too. Colours, text and logos reach the 3D preview live. Effects the 3D view cannot draw are named by the existing 3D note. The switch is hidden at 900 px and narrower; between 901 and 1279 px the panes stack.

Thumbnails: `node tools/model-thumbs.mjs <served models folder>` (needs `sharp`, already present in `node_modules` as a dependency of another package). Re-run it when a model file changes; `tools/start-paths-checks.mjs` fails if a card has no thumbnail for its file.

## Blank Builder (start screen)

- One entry point: My Designs or Dashboard → New design → `/design-studio`. `utils/designEntry.ts` clears the earlier design, preview, tracing guide, category intent and reference photo for VFRB.
- Continue a design (`ContinueWork.tsx`): loading, error with retry, empty, and draft states. The account keeps **one** unfinished draft (`order_drafts`); saving a new design replaces it. Saved and ordered designs open from My Designs.
- Reference photo (`ReferencePicker.tsx`): questions on category, garment kind, sleeves and neckline rank catalog garments and give reasons. The image is not analysed; no outline is extracted. Traced "From reference" families are not ranked (no feature metadata); they stay in Browse all garments.
- "Blank" means a blank catalog garment or Build your own. There is no free canvas without a garment, because the saved design format requires one.
- Check: `node tools/blank-builder-checks.mjs`.
