# Panel editor vs classic editor: tool parity (2026-12-15)

Status: CODE-VERIFIED by reading `PanelWorkspace.tsx`, `PanelCanvasBar.tsx` and the component usage in `design-studio/`. Not BROWSER-VERIFIED.

AI Design Chat: already removed everywhere (no reference left in `src/`). AI Materials is the only AI surface.

## Present in the panel editor
Select, Pan, Image/logo, Text, Shapes, Trims, per-part colour, front/back, layers, art inspector, 3D split view, colour picker from screen.

## Only in the classic editor (missing in the panel editor)
| Feature | Classic component | Needed in the panel engine |
|---|---|---|
| Brush, Eraser, Pen, Line, Fill | `ToolRail` (draw tool) | `PanelTool` is only `select \| pan` |
| Fabric look, textile patterns | `PatternPanel`, `FabricLookPanel`, `TextilePanel` | per-part pattern fill on a panel |
| Layouts | `LayoutsPanel` | template placement on panel faces |
| Adjust popover | `AdjustPopover` | opacity/blend on a selected art item |
| Print files export, size proportions | `PrintFilesDialog`, `SizeProportions` | not wired to the panel export |

## Ownership
`PanelWorkspace.tsx`, `PanelCanvasBar.tsx` and `pilotStudio.css` belong to Account 1. Account 7 does not edit them. The ports above are a handoff request to Account 1, in this order: patterns/fabric look, adjust popover, brush/eraser/line, layouts, print files.

## What cannot be flat panels
Garments with no registered panel asset keep the classic editor. Panels come only from real source-mesh geometry; no parametric or placeholder panels are generated.
