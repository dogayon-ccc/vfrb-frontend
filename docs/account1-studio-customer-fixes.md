# Studio customer-facing fixes (Account 1)

Base: the 2D engine checkpoint (`793a483`, on top of Account 7's `bc4266f`).

## Studio reference attach removed
The Studio offered "Reference for VFRB" (Logo panel, the artwork-review "reference" choice, and an attach button for refused photos), then said VFRB does not receive the file. All of it is removed from `LogoAssets`, `useLogoUpload`, `GarmentPicker`, `DesignStudio`, `uploadGuard.referenceFile` and the `.ds-ref-file` CSS.

Not touched: the Order Wizard's customer-submitted reference, its validation, its approved-pair gate and the review step (`OrderWizard.tsx`, `WizardSteps`, `studioSetOrder.ts`, `setOrder.ts`, `studioHandoff.ts`). `setDesignRef` stays exported because tools/blank-builder-checks still uses it and the wizard reads the same slot with `peekDesignRef`; nothing in the Studio writes it now.

### What the server does with `design_ref_file` (read from the backend source, not run)
- `main` (f70ad7a): `POST /api/customer/orders` validates `design_ref_file` and stores it as `client_design_ref_file`.
- `feat/stage-order-full-payment-20261207` (1885629): a Studio set order (`studio_set`) saves `client_design_ref_file => null`; the uploaded-reference path stores the file through a reference validation.
- So "VFRB does not receive this file" is accurate for a Studio set order, and the wizard's "not received" wording was left as it is. This is CODE-VERIFIED on those two commits only; it is not RUNTIME- or DEPLOYMENT-VERIFIED, and the deployed backend may differ.

## Copy and labels
- "Pattern fit: sizing only, not a different 3D model" was wrong: for Scrub Top 3/4 Women, Male and Unisex resolve to different 3D entries (`scannedEntryFor`). The note is now generated from the same lookup (`fitNote.ts`).
- "Classic editor" / "flat-panel editor" became "Standard editor" / "panel editor"; the customer-visible "(pilot)" in the model library is gone.
- "Pilot on" and "Pilot garments" are gated by `import.meta.env.DEV`, so no production customer sees them; unchanged.

## Viewport
- Zooming back to the fitted size, or resizing the pane while at the fitted zoom, drops a stale pan offset. Zoom above fit is never changed.
- Reproduced before the change (zoom label 169%, Fit unpressed, garment off-centre by about 123 px and still off after a resize) and verified after, in Chromium (`tests/e2e/studio-viewport.spec.ts`).

## Front/Back layers
No persistent leak: text and pocket layers stay on their own side. The Layers list keeps the previous side's rows for about 0.5 to 0.6 s after the switch (sampled every 40 ms); this probably explains the screenshot that showed Front layers over a back garment. Not changed.
