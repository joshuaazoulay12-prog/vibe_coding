#!/bin/sh
# Compiles the unmodified Swiss Ephemeris 3 source to WebAssembly.
# Usage: ephemeris/build.sh /path/to/swisseph3
# Needs the Zig compiler as a Python module: pip install ziglang==0.17.1
# The library's ephemeris for 1200 to 2399 CE and its star catalogue are compiled in, so the
# app needs no data files and no network to calculate.
set -eu
SE=${1:?give the folder that holds the Swiss Ephemeris 3 source}
cd "$(dirname "$0")"
FILES=""
for f in swecl sweph swephlib swejpl swemmoon swemplan swedate swehouse swehel swecross swefixstar swesid swefile sweapp sepl_18 sepl_12 sefstars_dat seorbel_dat; do FILES="$FILES $SE/$f.c"; done
# shellcheck disable=SC2086
python3 -m ziglang cc -target wasm32-wasi -mexec-model=reactor -Os -DNDEBUG -DHAVE_FMEMOPEN=1 \
  -include wasi_shim.h -I"$SE" -o ../app/data/swisseph3.wasm wrapper.c $FILES
ls -l ../app/data/swisseph3.wasm
