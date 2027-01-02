# GLB readiness pipeline

```
node tools/glb-inventory.mjs <inventory.json> package=<package dir>     # optional, measures connected pieces; needs @gltf-transform/*, draco3dgltf, meshoptimizer
python3 tools/glb_readiness.py <package dir> --inventory docs/STUDIO_GLB_INVENTORY.json <inventory.json> [--audit audit.csv]
python3 tools/glb_readiness_checks.py
```

The first `--inventory` file defines which files count as new. Without the extra inventory, pieces of new files read "not measured".
Outputs: `docs/glb-readiness/` (one report per GLB, `README.md`, `readiness.json`) and `docs/meshy-briefs/` (one per catalog garment).
Garments come from `tools/studio-catalog-export.mjs`; boxes come from `docs/STUDIO_PANEL_READY_GLB_CHECKLIST.md`. A box the file cannot prove stays UNVERIFIED.
The audit reads GLB headers: it does not decode geometry, render, check UV overlap, or confirm what the model host serves.
