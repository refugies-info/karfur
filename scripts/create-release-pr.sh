#!/usr/bin/env bash
# Opens a release PR listing the apps the release pipeline should redeploy.
# Usage: create-release-pr.sh <base> <head> <title>
set -euo pipefail

base=$1
head=$2
title=$3

git fetch --quiet origin "$base" "$head"
affectedApps=$("$(dirname "$0")/release-affected-apps.sh" "origin/$base" "origin/$head")
echo "$affectedApps"

# Preview only: CI recomputes the diff at merge time, from the last successful deployment.
body=$(printf 'Only affected apps are redeployed.\n\n```\n%s\n```' "$affectedApps")

gh pr create -B "$base" -H "$head" -l release -t "$title" -b "$body"
