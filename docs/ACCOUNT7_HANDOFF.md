# Account 7 handoff, 2026-12-25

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

## Added 2026-12-25
- Uniform themes (`uniformThemes.ts`, `ThemeDrawer.tsx`): named colour schemes in `localStorage` under `ds_themes:<user id>`, max 20. Frontend only.
- Account 1: `GarmentPicker.tsx` now puts "Pair with your …" above the filters (they pushed it off screen).
- Account 6: themes hold a name, garment and colours, are keyed per account and are not cleared on logout. Say if they should be.
- Account 3: `work/account-3-customer-portal-polish` is 8 commits ahead and merges with this branch without conflicts (`git merge-tree`, not tested together).
- Side-view gaps at sleeve openings (scrub tops, short mandarin blouse, belted shift dress) are identical in the source GLBs.
- Browser tests: the `studio-*` pilot specs need a pilot build; `studio-viewport.spec.ts` needs a normal build. `public.spec.ts` needs `@axe-core/playwright`, which is not in `package.json`.
- Build-your-own has a "Reset shape" button.

## 2026-12-25 (later): custom bottoms, list view, integration branch
- Build your own: trousers and skirts take optional `waist`, `closure`, `pocket`; tops add garter hem and chest + lower pockets. Absent keys draw as before (ADR: optional keys, no migration). 2D only.
- `GarmentPicker.tsx` (Account 1): template cards now prefer flat-panel thumbnails over the model render. Three-line change.
- `integration/all-20261225` = this branch + `work/account-3-customer-portal-polish` (which contains `feat/customer-portal-ux-20261206`). Not main.
- Not merged, conflicts need the owner: `work/account-2-admin-final` (OrderPicker, PageHeader, Invoice, OrderDetail, admin.css), `feat/admin-qc-output-payment-proposal-20261208` (OrderDetail).
