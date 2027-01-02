#!/usr/bin/env bash
# Builds a local branch from main with the Studio code but no Studio GLBs or mapping manifests in its history. Pushes nothing.
set -euo pipefail
SRC=${1:-origin/feat/polo-cut-tuning-20261213}
BRANCH=release/studio-assets-external
DIR="$(git rev-parse --show-toplevel)/../vfrb-release"
git fetch origin
git worktree add -b "$BRANCH" "$DIR" origin/main
cd "$DIR"
git merge --squash "$SRC"
git diff --cached --name-only --diff-filter=A -- 'public/studio-assets' | grep -E '\.glb$|mapping_manifest\.json$' | tr '\n' '\0' | xargs -0 git rm -q -f --
git commit -q -m "feat(studio): blank builder, flat panel editor and uniform sets (3D meshes hosted externally)"
left=$(git diff --name-only origin/main HEAD -- public/studio-assets | grep -cE '\.glb$|mapping_manifest\.json$' || true)
echo "meshes/manifests in this branch beyond main: $left"
echo "branch $BRANCH is ready in $DIR (not pushed)"
