#!/usr/bin/env python3
"""Checks for tools/glb_readiness.py on tiny synthetic GLBs. Run: python3 tools/glb_readiness_checks.py"""
import json, struct, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
done = []


def check(name, ok):
    done.append(ok)
    print(("PASS " if ok else "FAIL ") + name)


def glb(path, meshes, uv=True, skins=False):
    attrs = {"POSITION": 0, **({"TEXCOORD_0": 0} if uv else {})}
    g = {"asset": {"version": "2.0"}, "accessors": [{"count": 3, "min": [0, 0, 0], "max": [1, 1, 0]}],
         "meshes": [{"name": m, "primitives": [{"attributes": attrs}]} for m in meshes], **({"skins": [{}]} if skins else {})}
    body = json.dumps(g).encode()
    body += b" " * (-len(body) % 4)
    path.write_bytes(b"glTF" + struct.pack("<IIII", 2, 20 + len(body), len(body), 0x4E4F534A) + body)


with tempfile.TemporaryDirectory() as tmp:
    t = Path(tmp)
    pkg = t / "pkg"
    pkg.mkdir()
    glb(pkg / "single.glb", ["mesh"], uv=False)
    glb(pkg / "parts.glb", ["body", "sleeveL", "collar"])
    glb(pkg / "skinned.glb", ["body"], skins=True)
    (pkg / "broken.glb").write_bytes(b"glTF\x02\x00")
    (t / "catalog.json").write_text(json.dumps({"photos": [], "families": [{
        "id": "Sample Top", "name": "Sample Top", "categories": ["X"], "sleeves": [], "fits": [], "has2D": True, "custom": False,
        "derivedPiece": None, "zones": ["body", "sleeveL", "sleeveR"], "models": [{"url": "/models/parts.glb", "kind": "scan"}]}]}))
    (t / "inv.json").write_text("[]")
    (t / "out").mkdir()
    (t / "out/keep.md").write_text("hand written")
    run = subprocess.run([sys.executable, str(ROOT / "tools/glb_readiness.py"), str(pkg), "--catalog", str(t / "catalog.json"),
                          "--inventory", str(t / "inv.json"), "--out", str(t / "out"), "--briefs", str(t / "briefs")], capture_output=True, text=True)
    check("tool runs", run.returncode == 0)
    if run.returncode:
        print(run.stderr)
        sys.exit(1)
    rows = {r["file"]: r for r in json.loads((t / "out/readiness.json").read_text())["files"]}
    check("one report per file, broken one included", len(list((t / "out").glob("*.md"))) == len(rows) + 2 == 6)
    check("a hand-written document in the output folder survives", (t / "out/keep.md").read_text() == "hand written")
    check("unreadable and skinned files are blocked", rows["broken.glb"]["class"] == rows["skinned.glb"]["class"] == "blocked")
    check("a single mesh without UVs is never a panel candidate", rows["single.glb"]["panelStructure"] == "no" and rows["single.glb"]["uvChannels"] == [])
    check("separate UV meshes are a candidate, not panel-ready", rows["parts.glb"]["panelStructure"] == "candidate" and rows["parts.glb"]["class"] != "panel-ready")
    check("a catalog path without a recorded hash is reported as unconfirmed", rows["parts.glb"]["class"] == "catalog path, bytes unconfirmed")
    check("unsupported zones are listed", rows["parts.glb"]["unsupportedZones"] == ["sleeveR"])
    brief = (t / "briefs/sample-top.md").read_text()
    check("brief comes from the catalog and says what is missing", "right sleeve" in brief and "No reference photo" in brief and "Nothing has been generated" in brief)

print(f"\n{sum(done)} passed, {len(done) - sum(done)} failed")
sys.exit(0 if all(done) else 1)
