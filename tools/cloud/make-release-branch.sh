#!/usr/bin/env bash
# Builds a local release branch: main plus what the feature branch changed since the last release, without Studio GLBs or manifests. Pushes nothing.
set -euo pipefail
git fetch origin
SRC=$(git rev-parse "${1:-origin/feat/polo-cut-tuning-20261213}")
BASE=$(git log origin/main --format=%B | awk '/^Released-from:/{print $2; exit}')
BASE=${BASE:-b42aa67}
SHORT=$(git rev-parse --short "$SRC")
DIR="$(git rev-parse --show-toplevel)/../vfrb-release-$SHORT"
git worktree add -b "release/studio-$SHORT" "$DIR" origin/main
cd "$DIR"
git diff --binary "$BASE" "$SRC" -- . ':(exclude,glob)public/studio-assets/**/*.glb' ':(exclude,glob)public/studio-assets/**/mapping_manifest.json' | git apply --index --3way
git commit -q -m "feat(studio): release from feature branch $SHORT" -m "Released-from: $SRC"
git diff --stat origin/main HEAD | tail -8
echo "ready (not pushed). To release: git -C \"$DIR\" push origin HEAD:main"
