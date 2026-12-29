#!/usr/bin/env bash
# Run in the clean, write-enabled job. Never execute anything from the artifact.
set -euo pipefail
captures=$1
[[ -d "$captures" ]]
git diff --quiet
git diff --cached --quiet
source_commit=$(git rev-parse HEAD)

# Another push can land between the fetch and ours. Recheck against the new main.
for _ in 1 2 3; do
  git fetch --no-tags --depth=1 origin main
  git switch --detach FETCH_HEAD

  while IFS= read -r -d '' file; do
    relative=${file#"$captures/"}
    [[ "$relative" =~ ^([a-zA-Z0-9_-]+)/gallery/([a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]+\.(webp|jpg)$ ]] || exit 1
    slug=${BASH_REMATCH[1]}
    target="apps/gallery/public/${relative#*/}"
    git ls-files --error-unmatch -- "$target" >/dev/null

    # Another push may have updated this site or its cover during capture.
    case "$slug" in
      between-worlds) folder=in-motion ;;
      badass) folder=prism ;;
      tavola) folder=crema ;;
      *) folder=$slug ;;
    esac
    if ! git diff --quiet "$source_commit" HEAD -- "sites/$folder/" \
        "apps/gallery/works/$slug/" "apps/gallery/works/$slug.html" \
        "apps/gallery/app/sites/$slug/" apps/gallery/app/work-details.json "$target"; then
      echo "Skipping superseded capture for $slug"
      continue
    fi
    cp "$file" "$target"
    git add -- "$target"
  done < <(find "$captures" -type f -print0)

  if git diff --cached --quiet; then exit 0; fi
  git -c user.name='github-actions[bot]' \
      -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
      commit -m "Refresh gallery covers for ${source_commit:0:10}"
  if git push origin HEAD:main; then exit 0; fi
done
exit 1
