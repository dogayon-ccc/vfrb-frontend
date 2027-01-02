# Account 1 → Account 5 (2026-12-22)

Branch: `work/account-1-panel-parity`, on top of `work/account-1-studio-consistency` (`1950e07`).

Commits
1. Tool rail roving tabindex (one Tab stop, arrows, Home/End, disabled skipped).
2. Adjust image controls for uploaded images in the panel editor.

What Account 5 can rely on
- The panel art inspector's `patch()` sets Fabric properties; `adjust()` sets an image's filter list. Both mark the canvas changed, and Fabric saves filters with the image.
- Image adjustments are not verified in the 3D preview, in a reload from a real account save, or in the order PDF.

Open items are listed in `docs/PANEL_EDITOR_TOOL_PARITY.md`. Account 7 owns geometry, registries and panel mappings; none of those were changed.
Integration note: Account 7's `ed76c68` (gallery removal) is on `feat/polo-cut-tuning-20261213`. Keep it; this work does not restore anything it removed.
