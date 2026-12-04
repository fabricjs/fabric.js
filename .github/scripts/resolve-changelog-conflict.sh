#!/usr/bin/env bash
set -euo pipefail

require_label=true
retry='remove and reapply the label to retry'
if [[ -z ${PR_NUMBER:-} ]]; then
  require_label=false
  retry='dispatch the workflow again to retry'
  if ! git check-ref-format "refs/heads/${REQUESTED_BRANCH:-}"; then
    echo '::error::Provide a valid PR head branch name'
    exit 1
  fi
  prs=$(gh api --method GET "repos/$GH_REPO/pulls" \
    -f state=open -f base=master -f "head=${GH_REPO%%/*}:$REQUESTED_BRANCH")
  if ! match=$(jq -er --arg repo "$GH_REPO" --arg branch "$REQUESTED_BRANCH" '
    map(select(.head.repo.full_name == $repo and .head.ref == $branch))
    | select(length == 1) | .[0] | [.number, .head.sha] | @tsv
  ' <<< "$prs"); then
    echo '::error::Expected one open same-repository PR to master for the requested branch'
    exit 1
  fi
  read -r PR_NUMBER REQUESTED_HEAD <<< "$match"
fi

endpoint="repos/$GH_REPO/pulls/$PR_NUMBER"
pr=$(gh api "$endpoint")
head=$REQUESTED_HEAD
branch=${REQUESTED_BRANCH:-$(jq -r '.head.ref' <<< "$pr")}

eligible_pr() {
  jq -e --arg head "$head" --arg branch "$branch" --arg repo "$GH_REPO" \
    --argjson require_label "$require_label" '
      .state == "open" and .draft == false and .user.login != "dependabot[bot]"
      and .base.ref == "master" and .head.ref != "master"
      and .head.sha == $head and .head.ref == $branch and .head.repo.full_name == $repo
      and ($require_label == false or any(.labels[]; .name == "resolve-changelog"))
    ' >/dev/null
}

if ! eligible_pr <<< "$pr" || jq -e '.mergeable == true' <<< "$pr" >/dev/null; then
  echo '::notice::No eligible conflict on the requested repository PR head'
  exit 0
fi
if ! gh api "repos/$GH_REPO/collaborators/$REQUESTED_BY/permission" --jq '.permission' | grep -Eq '^(write|maintain|admin)$'; then
  echo '::notice::The requester must have write access'
  exit 0
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_ATTR_NOSYSTEM=1 GIT_TERMINAL_PROMPT=0
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.https://github.com/.extraheader
export GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOKEN" | base64 | tr -d '\n')"
git init --quiet "$work"
cd "$work"
git config core.hooksPath /dev/null
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
# Override PR attributes: only the root changelog may use union.
printf '* merge=text -filter\n/CHANGELOG.md merge=union\n' > .git/info/attributes
git remote add origin "${1:-https://github.com/$GH_REPO.git}"
git fetch --no-tags origin "refs/heads/master:refs/heads/base" "refs/pull/$PR_NUMBER/head:refs/heads/head"
base=$(git rev-parse refs/heads/base)
if [[ $(git rev-parse refs/heads/head) != "$head" ]]; then
  echo "::notice::The PR head changed while fetching; $retry"
  exit 0
fi
if git merge-base --is-ancestor "$base" "$head"; then
  echo '::notice::The PR already includes the current master'
  exit 0
fi
git checkout --quiet --detach "$head"
if ! git merge --no-ff --no-commit "$base"; then
  echo '::notice::The merge still has conflicts; nothing will be pushed'
  exit 0
fi
git commit -m "Merge master into PR #$PR_NUMBER and resolve changelog with union"

# Confirm the PR is still eligible before pushing.
pr=$(gh api "$endpoint")
if ! eligible_pr <<< "$pr"; then
  echo '::notice::The PR eligibility or head changed; nothing will be pushed'
  exit 0
fi
# PR base.sha can be stale; check the current master ref directly instead.
if [[ $(git ls-remote --exit-code origin refs/heads/master | cut -f1) != "$base" ]]; then
  echo "::notice::Master changed while merging; $retry"
  exit 0
fi
# The merge extends the requested head; the lease rejects concurrent pushes/rebases.
git push "--force-with-lease=refs/heads/$branch:$head" origin "HEAD:refs/heads/$branch"
echo '::notice::Changelog merged by github-actions[bot]; review the merge and approve when ready'
