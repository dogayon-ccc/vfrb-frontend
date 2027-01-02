# Handoff: Account 7 to Account 1 (2026-12-12)

Branch `feat/blank-builder-studio-20261206`, head `12c77cb`. Account 1's `aa875f9` is already merged (`647a074`); start from this branch, not from your local tip.

## Sync first
```
git fetch origin
git merge-base --is-ancestor aa875f9 origin/feat/blank-builder-studio-20261206 && echo contained
git merge --ff-only origin/feat/blank-builder-studio-20261206
```
If the ff-only merge fails, stop and report; do not re-merge `work/account-1-drawing-engine-final` (it is already in).

## What changed since your `aa875f9`
| Commit | Change |
|---|---|
| `d715040` | Wearer-side left/right on every uniform. `_l` parts sit on the viewer's left = wearer's right. Display-only swap (`lrSwap` + `partLabel`); colour keys and spot ids are unchanged, so saved designs stay valid. |
| `e7b8535` | Piece captions in the flat editor (`panelCaptions.ts`, `PanelCaptions.tsx`); V-neck cut on the 3 Meshy scrub tops (new `collar` piece); skirt floor-following shadow (`FloorShadow` in `PilotViewport3D.tsx`); export checklist (`exportChecks.ts`, no DPI/size claims); rail padding. |
| `647a074` | Merge of your `aa875f9`. `GarmentPicker.tsx` conflict resolved: kept `cardPick`, `PanelThumb` "Flat panels" thumbnails and the same-fit `exists`/`alt` hint, with your "panel editor" wording. |
| `12c77cb` | `PanelWorkspace.tsx` imports `./PanelCaptions.tsx` with the extension: on Windows `PanelCaptions` and `panelCaptions.ts` collide (case-insensitive). Keep the extension. |

## Rules that now apply
- `lrSwap: true` for every `authored()` asset. `scrub-top-pilot01` and `tee-*` stay unswapped. `tools/studio-assets-checks.mjs` enforces it from each `panels_front.svg`.
- Never rename colour keys (`sleeve`, `sleeveL`, `sleeveR`, `legL`, `legR`) or spot ids; only labels go through `partLabel(asset, node)`.
- `PanelWorkspace`/`usePanel*` was not rewritten; the only edit is one `PanelCaptions` render after `PanelOutline`.
- Scrub tops were re-baked with `tools/bake/bake-asset.mjs` (`vneck` option). If you touch a baker input, run `--check` for the 3 scrub assets.

## Verified at `12c77cb` (Account 7 sandbox)
build OK; `tsc --noEmit` 503 (baseline 510); `blank-builder-checks` 7/7; `studio-assets-checks` 333/333; `panel-spots-checks` 113/113; `pants-bake-checks` 534/534; vitest 159/160 (the real-Fabric IText test needs the native `canvas` package, absent in the sandbox; it passed 160/160 on the laptop).
`logic-checks` cannot finish in the sandbox: it needs the Laravel repo at `../vfrb-capstone`. It printed no FAIL on the laptop.
Not browser-verified yet: V-neck scrubs, captions, skirt shadow.

## Still open (not done, do not assume)
- 3D white sliver at the Scrub Top sleeve opening (mesh back-face).
- Flat panels missing for Mandarin Long, Button-Down/Utility Long, dress, lab coverall.
- Skirt-pencil and artwork/export have no relief shade.
- `TopBar` says "Print files (300 DPI)" while the editor is "Not calibrated".
- 16 GLBs (`vfrb-staged/*`) exist only on Cloudinary, not in git; `logic-checks` warns about them without `VITE_MODEL_BASE_URL`.
- All GLBs stay `rights_pending` until the owner records maker, source and licence.

## Do not
Merge to main, force-push, rewrite history, deploy, touch backend/migrations/payment/CI, change dependencies, use Meshy credits, or stage `out.txt`, `logic.txt`, `typecheck-print-export.txt`.

## Update 2026-12-12 night (head `06b18a0`)
Your merge is already done: Account 7 merged `aa875f9` (`647a074`) and fixed the Windows import (`12c77cb`). Do not redo it; `git fetch` and fast-forward to `origin/feat/blank-builder-studio-20261206`. Your expected tree hashes no longer apply (more commits on top).

| Commit | Change |
|---|---|
| `9689984` | Fit rule: a fit is listed only for a GLB made for it. Polo flat panels unisex, Scrub Men male, authored scrub unisex, men's tee male. `GarmentPicker.tsx`: `stepCombos` adds every flat-panel fit to "Build from scratch", `firstOf` opens the panel-editor style first (Scrub Men no longer opens the 3/4 sketch). |
| `be221d0` | Polo Male and Polo Female baked from their own GLBs (`polo-male-meshy-pilot01`, `polo-female-meshy-pilot01`); baker keys `polo-male-meshy`, `polo-female-meshy`. Cut parameters are copied from the unisex polo and not tuned. |
| `09f7729` | `docs/GLB_FIT_COVERAGE.md`: what exists per fit, the 14 GLBs still to make in Meshy, photo specs. |
| `06b18a0` | `pants-bake-checks`: only the two polo sources may be absent from the source folder. |

Answers to your open points:
- `logic-checks` "16 GLB(s) are not in public/": those are the `vfrb-staged/*` GLBs that exist only on Cloudinary. Not a code bug. No FAIL lines appeared on the laptop after your assertion changes.
- Picker chip "Flat-panel editor" (`GarmentPicker.tsx:359`) is still the old wording; matching it to "panel editor" is yours if you want it.
- Your panel-editor consistency pass (pills, "Design | Scene and export", missing AI Design tab) was not started by Account 7. It is yours.
- Verified in the sandbox only (headless): Scrub Men/Women/Unisex and Polo Men/Women/Unisex show flat panels in the picker; Scrub Men opens in the Studio with the V-neck. Not browser-verified on the laptop.

Still open for Account 7: 3D white sliver at the Scrub Top sleeve opening, Mandarin Long and Button-Down flat panels (waiting on GLBs), tune polo male/female cuts, saved pilot designs made on the old polo/scrub assets (resolve to the new asset by fit; untested).
