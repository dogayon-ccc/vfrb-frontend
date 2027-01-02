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

## Status after Account 1's image-adjust batch (2026-12-22)

Checked in code; "browser" means a Chromium test on a pilot build with a mocked API.

| Item | State |
|---|---|
| Opacity, rotation, gradient, lock, arrange, centre | Already in the panel art inspector |
| Adjust image: brightness, contrast, saturation, blur, greyscale, reset | **Added** (selected images only). Unit tests; Greyscale and Reset verified on real pixels in the browser |
| Blend modes | **Not possible per item as the editor is built.** The artwork is its own Fabric canvas (`.ps-fabric`) above the garment SVG (`PanelOutline`), so a blend mode can only mix artwork with artwork, never with the fabric colour. A control would look broken. It needs the garment fill drawn on the same canvas, or a layer-wide CSS blend, which is a different feature |
| Line, dashed line | Already available under Shapes |
| Brush, eraser, pen | Missing. `PanelTool` is only `select` or `pan`; needs a drawing mode, history and save support on the panel canvases |
| Fabric looks / textile patterns | Missing. Panel colour is stored per part as one colour; a pattern needs a new saved field (check the save payload with its owner) and an SVG pattern fill. "Trims (print)" are printed strips, not fabric looks |
| Layout templates on panel faces | Missing. Needs a placement table per panel face |
| Print files | Front/back artwork PNG download exists. Size proportions are not handled |

The 2D panels are a design reference. They are not calibrated sewing patterns.
