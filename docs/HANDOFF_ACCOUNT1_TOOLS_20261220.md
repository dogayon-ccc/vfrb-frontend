# Handoff to Account 1 (presentation layer, not edited by Account 7)

Owned by Account 1: `PanelWorkspace.tsx`, `PanelCanvasBar.tsx`, `pilotStudio.css`, `GarmentPicker.tsx`, `usePanel*`.

1. Tools wanted by Dave in the flat-panel editor: fabric textures, repeat patterns, layouts, brush/eraser/pen, ruler (30 cm / 12 in, once calibrated), background removal for logos. Asset side is ready: panels expose `frames` and per-part ids; none of these need new bake data.
2. Mobile Studio (<=900px): verify the tool rail and inspector do not cover the panel on a 390px phone; confirm 44px targets. Sandbox run of Blouse at 390px had no horizontal overflow (`docs/evidence/batch1/mobile-390-blouse.jpg`).
3. Sleeve model: sleeves now expose the outer face only (Front tab). The Back tab shows body and collar. Do not add a sleeve placeholder on Back.
4. Design-only tier: see `ADR_DESIGN_ONLY_PANELS.md`.
Account 7 changed only `studioPickerRog.css` (picker preview layout), a non-listed file.

## Dec 22
- New panel part `neck_inside` ("Inside neck", colour key `neckInside`) on V-neck scrubs replaces their `collar`.
- Mandarin female short now has a `collar` part.
