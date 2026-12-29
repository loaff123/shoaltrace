#!/bin/sh
set -eu
mkdir -p dist
node cli.mjs > dist/result.json
node cli.mjs --verify dist/result.json
node tests/core.mjs
python3 -B tests/oracle.py
if [ "${BENCH:-0}" = 1 ]; then node tests/bench.mjs; fi
if [ "${BROWSER:-0}" = 1 ]; then node tests/browser.mjs; fi
