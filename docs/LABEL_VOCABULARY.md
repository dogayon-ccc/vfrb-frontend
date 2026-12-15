# Editor and 3D labels: one vocabulary (2026-12-15)

Source of truth in code: `src/pages/client/design-studio/editorLabels.ts` (used by `startRouting.ts`, the routing matrix and the flat-panel note).

| Meaning | Label |
|---|---|
| Flat panels, matching 3D | Flat-panel editor with matching 3D (chip: Flat panels) |
| Classic editor, approximate 3D | 2D editor with approximate 3D |
| Classic editor, no 3D | 2D editor only |
| Library card without panels | 3D preview only |
| Photo only | Reference photo only |

## Replacements still to apply in Account 1 / 3 files (not edited by Account 7)
| File | Now | Change to |
|---|---|---|
| `GarmentPicker.tsx` `TIER_SHORT` | Inspiration / 2D design / 2D + approx. 3D / 2D + 3D | Reference photo only / 2D editor only / 2D editor with approximate 3D / 2D editor with 3D |
| `GarmentPicker.tsx` `previewChips` | `3D is the generic X model` | `Approximate 3D: shows the general X model` |
| `GarmentPicker.tsx` thumbnails | Sketch / From model | Template drawing / From 3D model |
| `TopBar.tsx` chip and title | Standard editor, "...uses the standard editor..." | 2D editor, "...uses the 2D editor..." |
| `Capability3D.tsx` `SHORT` | Verified 3D / Approx. 3D / 2D only / Photo only | 3D preview / Approximate 3D / No 3D / Photo only |
| `CanvasViewport.tsx` base badge | Sketch | Template drawing |
| `glbSlots.ts` `CAP3D.none` | 2D design | 2D editor only |

Already applied by Account 7: the flat-panel note now says "opens in the 2D editor", and the routing matrix uses the table above.
