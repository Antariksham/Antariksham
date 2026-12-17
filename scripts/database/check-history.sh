#!/usr/bin/env bash
set -euo pipefail
base=$1
git rev-parse --verify "${base}^{commit}" >/dev/null
if ! git diff --quiet "$base" HEAD -- 'supabase/migrations/*.sql'; then
  echo "Legacy migrations are frozen. Add a new file in supabase/changes." >&2
  exit 1
fi
if ! git diff --quiet --no-renames --diff-filter=a "$base" HEAD -- 'supabase/changes/*.sql'; then
  echo "Do not edit, rename or remove an existing migration." >&2
  exit 1
fi
previous=$(git ls-tree -r --name-only "$base" -- supabase/changes/ | awk '/[.]sql$/ {last=$0} END {print last}')
first=$(git diff --name-only --diff-filter=A "$base" HEAD -- 'supabase/changes/*.sql' | sed -n '1p')
if [[ -n "$first" ]]; then
  if [[ -n "$previous" && "$first" < "$previous" ]]; then
    echo "New migrations must sort after the existing files." >&2
    exit 1
  fi
  echo 'pending=true'
fi
