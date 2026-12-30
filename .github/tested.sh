#!/usr/bin/env bash
# Succeeds only when a merge gave main exactly the files that have passed all tests on their pull request. Then they are not tested again.
# Everything else is a no, also when GitHub does not answer, and then the tests run.
set -euo pipefail
[ "$GITHUB_EVENT_NAME" = push ]
ask() { gh api "repos/$GITHUB_REPOSITORY/$1" --jq "$2"; }
head=$(ask "commits/$GITHUB_SHA/pulls" '.[0].head.sha')
was=$(ask "git/commits/$head" .tree.sha)
is=$(git rev-parse 'HEAD^{tree}')
# Every run of both, also one that failed before it was run again: such a test is worth a second round. Only from GitHub's own runs, 15368, as in the rules of main.
runs=$(ask "commits/$head/check-runs?per_page=100&filter=all" '[.check_runs[] | select(.app.id == 15368 and (.name == "Rules" or .name == "Browser")) | .name + " " + (.conclusion // "open")] | unique | join(", ")')
echo "Tested files $was, files of main $is, tests of the pull request: $runs"
[ "$was" = "$is" ] && [ "$runs" = "Browser success, Rules success" ]
