# Account 7 handoff, 2026-12-24

## Account 1 (panel editor and picker)
- `pilotStudio.css`: `button:hover` outranked `[aria-pressed="true"]` in the embedded editor, leaving dark text on a dark bar.
  Worked around with one rule in `DesignStudioStyles.tsx`; fold it into `pilotStudio.css` and drop the adapter.
- `GarmentPicker.tsx` was edited: the Build-your-own card now draws a sample top. Keep it when merging.
- `scanZones.ts`, `flatPaths.ts`, `garmentAssets.ts`, `garmentCapabilities.ts` still hold 3/4 entries. They only serve old saved designs; nothing offers 3/4 for a new one.

## Account 5 (AI materials) — read-only trace, nothing changed
- The browser sends only `{ order_id }` to `POST /api/customer/ai/recommend-materials` (`src/utils/aiMaterials.ts`).
- The order it reads is created from `orderFields()` (`src/pages/client/order-wizard/orderForm.ts`):
  `garment_type, collar_type, sleeve_type, color, client_design_notes, fabric_type, sizing_type, sizes, studio_config, studio_color`.
- `studio_config` (JSON) holds `garment, fit, sleeve, colors{body,collar,sleeve,pocket,tipping}, details, custom{neckline,length,fit,hem,closure,pocket}`.
- Fit has no top-level field; it is only inside `studio_config`. Sets are sent as separate pieces (`studioSetOrder.ts`).
- `custom.closure` (`none|1|2|3|zip`) and `custom.pocket` (`chest|lower`) are new. Whether Laravel reads them is unverified.
- Old orders may still say `3/4 Sleeve`; the label mapping is kept so they read correctly.

## Account 4 (backend)
- New garment names may appear in `garment_type`: `Notched Sheath Dress`, `Belted Shift Dress`, `Mandarin Blouse`.
  Confirm no server-side list rejects them.

## Account 2 (admin)
- Order views should show `studio_config.custom.closure` and `.pocket` for Custom Top (`describeCustom` already formats both).

## Limits
- Buttons, zippers and pockets on baked models are part of the body mesh. Their count cannot change in 3D.
- Build-your-own is a 2D sketch with no 3D.
