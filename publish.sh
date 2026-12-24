#!/usr/bin/env bash
set -euo pipefail
message=$1
shift
git config user.name "Quiet Capital scan"
git config user.email "github-actions[bot]@users.noreply.github.com"
git add -- "$@"
if git diff --cached --quiet; then exit 0; fi
git commit -m "$message"
for delay in 2 5 10; do
  if git push origin HEAD:main; then exit 0; fi
  sleep "$delay"
  git fetch origin main
  if git merge-base --is-ancestor HEAD FETCH_HEAD; then exit 0; fi
  # Never replace a newer snapshot of the same feed.
  if ! git diff --quiet HEAD^ FETCH_HEAD -- "$@"; then
    echo "::error::Feed changed upstream during collection. Retaining upstream data."
    exit 1
  fi
  git rebase FETCH_HEAD
done
git push origin HEAD:main
