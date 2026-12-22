#!/usr/bin/env bash
set -euo pipefail

# Run inside the project's devenv shell. Keep the test independent of SDKs,
# target linkers and libtest (not distributed for bare-metal targets).
target=${1:?expected a Rust target triple}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
flags=(--edition=2024 --target "$target" -Cpanic=abort -Dwarnings)

echo "Compiling portability fixture: $target"
rustc "${flags[@]}" --crate-type=lib --emit=obj ci/portability.rs -o "$work/portability.o"

echo "Running portability tests under Miri: $target"
# Stock core lacks the MIR needed by the interpreter. Build only the
# freestanding sysroot, also for hosted targets, from the matching nightly.
unset CARGO_PROFILE_DEV_CODEGEN_BACKEND
sysroot=$(MIRI_NO_STD=1 cargo miri setup --target "$target" --print-sysroot)
timeout 60s miri --sysroot "$sysroot" "${flags[@]}" ci/portability.rs

host=$(rustc --print host-tuple)
if [[ $target == "$host" ]]; then
  # Use devenv's host linker rather than rustc's bundled cross linker.
  linker="CARGO_TARGET_${host^^}_LINKER"
  linker=${linker//-/_}
  rustc --edition=2024 --test -C "linker=${!linker:-cc}" ci/portability.rs -o "$work/native-tests"
  "$work/native-tests"
fi

# There is deliberately no product manifest during specification review.
# When the package arrives, never substitute fixture success for a crate build.
if [[ -f Cargo.toml ]]; then
  cargo build --lib --target "$target" --no-default-features
  case "$target" in
    *-none|*-none-*) ;; # no standard library or Rust test harness
    *) cargo check --tests --target "$target" ;;
  esac
  if [[ $target == "$host" ]]; then
    cargo test --target "$target"
  fi
fi
