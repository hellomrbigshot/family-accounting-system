#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../backend"
node -r ts-node/register/transpile-only eval/integration.cjs
