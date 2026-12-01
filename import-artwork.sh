#!/bin/bash
set -eu
source_dir="${1:-$HOME/Downloads/TR_Tutor/assets}"
project_dir="$(cd "$(dirname "$0")" && pwd)"
for asset in "Mascot.svg" "talking animation.svg"; do
  if [ ! -f "$source_dir/$asset" ]; then
    echo "Missing $asset in $source_dir" >&2
    exit 1
  fi
done
mkdir -p "$project_dir/src/student/art"
cp "$source_dir/Mascot.svg" "$source_dir/talking animation.svg" "$project_dir/src/student/art/"
echo "Artwork copied into $project_dir/src/student/art"
