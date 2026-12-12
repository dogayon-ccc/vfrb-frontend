# Pocket backing side rule: mutation record (Account 1, base bc4266f)

Rule: `pocketBackings(panels, pockets)` backs a pocket row with the body colour only when the pocket and the body are on the same side. Panels may carry an optional `side`; panels without one behave as before.

Guard under test (pilotPanels.ts): `p.side && bodyPanel.side && p.side !== bodyPanel.side` skips the pocket.

Mutation: delete that clause so any pocket named in `pockets` backs the body.

Result with the mutation applied: `pocketBackings.test.ts` fails 2 of 6.
- "a pocket from the front never paints a band across the back body": received one band `{x0:0,x1:10,y0:3.8,y1:8.2}`, expected none.
- "a pocket from the back never paints a band across the front body": received one band, expected none.
The other four tests pass, so the failures point at the side rule only.

Mutation reverted with `git checkout -- pilotPanels.ts`; `git diff HEAD` empty; 6/6 pass again.

Real data: pockets in POCKET_PARTS exist only on scrub-top-pilot01 front, so the real back yields no band.
