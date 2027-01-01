#!/usr/bin/env bash
# Succeeds only when nothing is left to test. Then the tests do not run:
# - push to main: a merge gave it exactly the files that have passed on their pull request
# - pull request into main: only texts (*.md) are different from main, and main itself has passed. No test reads those, and they are not in the game
# With the name of one more job ("Other browsers, firefox"), that one must have passed, too. Otherwise it would turn green on main without running.
# Everything else is a no, also when GitHub does not answer, and then the tests run.
set -euo pipefail
ask() { gh api "repos/$GITHUB_REPOSITORY/$1" --jq "$2"; }
case "$GITHUB_EVENT_NAME" in
  push)
    tested=$(ask "commits/$GITHUB_SHA/pulls" '.[0].head.sha')
    was=$(ask "git/commits/$tested" .tree.sha)
    is=$(git rev-parse 'HEAD^{tree}')
    echo "Files of the pull request $was, of main $is"
    [ "$was" = "$is" ]
    ;;
  pull_request)
    # Not for a pull request into another branch: that one may never have been tested.
    [ "$GITHUB_BASE_REF" = main ]
    # GitHub has merged both for this run: main is the first parent, the pull request the second.
    git rev-parse --verify --quiet 'HEAD^2' > /dev/null
    tested=$(git rev-parse 'HEAD^1')
    # Without --no-renames, a code file that becomes a text would only show its new name.
    others=$(git diff --name-only --no-renames "$tested" HEAD | sed '/\.md$/d')
    echo "Changed beside texts: ${others:-nothing}"
    [ -z "$others" ]
    ;;
  *) exit 1 ;;
esac
# Every run of both, also one that failed before it was run again: such a test is worth a second round. Only from GitHub's own runs, 15368, as in the rules of main.
runs=$(ask "commits/$tested/check-runs?per_page=100&filter=all" '[.check_runs[] | select(.app.id == 15368 and (.name == "Rules" or .name == "Browser" or .name == "'"${1:-Rules}"'")) | .name + " " + (.conclusion // "open")] | unique | join(", ")')
echo "Tests of $tested: $runs"
[ "$runs" = "Browser success, ${1:+$1 success, }Rules success" ] # in the order of the alphabet
