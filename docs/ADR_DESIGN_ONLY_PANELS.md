# ADR: design-only flat panels for styles with no GLB

**Status:** Proposed (needs owner OK). **Date:** 2026-12-20. **Deciders:** Dave, Account 1.

## Context
14 style/fit combinations (see `COVERAGE_MATRIX_DEC20.md`) open the classic editor because no garment-only GLB exists. The goal is one Flat Panel Editor for every 2D entry.

## Options
- A. Generate GLBs with Meshy: real 3D, but credits need approval and results need cleanup.
- B. Design-only panel assets: SVG panels from the existing `garmentPaths` outlines plus a manifest with no GLB; 3D is hidden and the UI says "design only, not manufacturing-accurate".
- C. Keep the classic editor: no work, two editors to maintain.

## Decision (proposed)
B for every gap now, A later per garment. Reuse the asset contract (`panels_*.svg`, `mapping_manifest.json`, `frames`) with `glb: null`, `rights: 'n/a'`, so save/restore and My Designs need no new format. The registry gains one `designOnly` flag; `uvBakedAssetFor` returns it, 3D tabs stay disabled. Needs Account 1 sign-off because `PanelWorkspace` must tolerate a missing GLB.

## Consequences
One editor for all styles; honest labelling; no fake 3D. Outlines are hand-drawn, so no mid-sleeve mapping or real pockets.

## Actions
1. [ ] Account 1: allow `glb: null` assets in the panel workspace.
2. [ ] Account 7: script that exports `garmentPaths` outlines to panel SVG + manifest.
3. [ ] Register the 14 gaps as `designOnly`, add registry tests.
