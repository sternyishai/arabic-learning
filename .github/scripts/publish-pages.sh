#!/usr/bin/env bash
# Publish a built site to one folder of the gh-pages branch, which GitHub Pages serves.
#   staging    -> gh-pages:/staging/   (the rest of the branch is left alone)
#   production -> gh-pages:/           (everything is replaced except /staging/)
# Usage: publish-pages.sh <build dir> <staging|production> <commit message>
# Needs GITHUB_TOKEN (with contents: write) and GITHUB_REPOSITORY, both set in GitHub Actions.
set -euo pipefail

src=$(cd "$1" && pwd)
target=$2
message=$3

work=$(mktemp -d)
cd "$work"
git init -q
git remote add origin "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"
if git fetch -q --depth 1 origin gh-pages 2>/dev/null; then
  git checkout -q -b gh-pages FETCH_HEAD
else
  git checkout -q --orphan gh-pages # first deploy ever: start an empty branch
fi

case "$target" in
  staging)
    rm -rf staging
    mkdir staging
    cp -R "$src"/. staging/
    ;;
  production)
    find . -mindepth 1 -maxdepth 1 ! -name .git ! -name staging -exec rm -rf {} +
    cp -R "$src"/. .
    ;;
  *)
    echo "target must be staging or production, got: $target" >&2
    exit 1
    ;;
esac

touch .nojekyll # serve the files as they are, without Jekyll
git add -A
if git diff --cached --quiet; then
  echo "Nothing changed on gh-pages"
  exit 0
fi
git -c user.name="github-actions[bot]" \
    -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
    commit -q -m "$message"
git push -q origin gh-pages
echo "Published $target"
