#!/usr/bin/env bash
export LC_ALL=C
set -eo pipefail

# Debug: show loaded env files
[ -f .env ] && echo "[debug] Loading .env" && set -a && source .env && set +a
[ -f .common.env ] && echo "[debug] Loading .common.env" && set -a && source .common.env && set +a

echo "[debug] COVERAGE_MIN_PERCENT=${COVERAGE_MIN_PERCENT:-unset}"

# Capture test result even if tests fail
set +e
test_result=$(FORCE_COLOR=0 bun test --coverage ./test/unit ./test/e2e 2>&1)
test_exit_code=$?
set -e

echo "[debug] Test command completed (exit code: $test_exit_code)"
echo "$test_result"

if (($test_exit_code != 0)); then
    echo "[debug] Test faild!"
    exit 1;
fi

# Line coverage from the "All files" row of the coverage report
coverage_percent=$(
    echo "$test_result" \
    | grep '^All files' \
    | awk -F'|' '{gsub(/ /, "", $2); print $2}'
)

echo "[debug] Coverage (lines) = $coverage_percent"

if (( $(echo "$coverage_percent < $COVERAGE_MIN_PERCENT" | bc -l) )); then
    echo "${coverage_percent} is not enough coverage percent (min: $COVERAGE_MIN_PERCENT)" >&2
    exit 1
fi

echo "${coverage_percent} is enough coverage percent (min: $COVERAGE_MIN_PERCENT)"
exit 0
