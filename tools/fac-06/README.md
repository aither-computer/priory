# FAC-06 · reference preflight

[Commission](https://github.com/aither-computer/priory/issues/8#issuecomment-7980556739) · [comparison matrix](comparison.md) · [isolation controls](isolation.md). This checkpoint prepares data and tests the controls. **No installation, upstream import, case execution or F3 admission.** The reference environments are not Priory dependencies.

## Operator procedure

Use a disposable Linux x86-64 account, the [trusted site profile](../../README.md#pick-up-the-factory-on-another-machine), user systemd, cgroup v2, bubblewrap and Nix with `nix-command` enabled. Check the exact head and the base `d10ab17e06cb7f40df6f5db4d3d5e38af509ac63bbfb79d9851a208983f22450` against the [handoff](https://github.com/aither-computer/priory/issues/2#issuecomment-7980575128). Inspect code and locks before execution. Never run a PR in an authenticated maintainer session. Do not mount a research tree. No GitHub, registry or cloud credentials are needed.

Use the pinned Nixpkgs input from `devenv.lock`: `NixOS/nixpkgs` revision `5845f98838c97f955775009bea141c8e442b692c`. The operator environment must already have these two trusted Nix outputs and their dependencies. On a fresh operator machine obtain the exact closure from the official signed Nix cache, not by building or updating a channel. Use an isolated prepared Nix store, no shared writable caches. The following command copies only trusted operator tools, not the Python packages being studied:

```sh
nix copy --from https://cache.nixos.org \
  /nix/store/p1wbfmn34mww6vad5wghzjbay5msflv1-python3-3.12.16 \
  /nix/store/9v240xnx13ya0kvaf1wkisb1dsaxg5m9-uv-0.13.13
```

From the repository root, run the following inside `devenv --offline --profile site shell`. `fetch` is the **explicit network step**; devenv's offline switch controls Nix, not HTTPS. Use a newly created private parent on disposable storage, one owner and one stack at a time. Stop at the first failure; do not promote partial data. To recheck staged bytes offline use `verify` instead of `fetch` and the existing directory. Each `fetch` already verifies its result.

```sh
set -eu
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
for packet in Q1 Q2 Q3 Q4; do
  timeout 1200s node tools/fac-06/prepare.mjs fetch "$packet" "$stage/$packet"
done
node tools/fac-06/math.mjs > "$stage/matrix.json"
sha256sum "$stage/matrix.json"
node --test --test-concurrency=1 tools/fac-06/math.test.mjs tools/fac-06/isolate.test.mjs
```

Keep the stage private even after validation; no other writers between hashing and consumption. `fetch` refuses to reuse a destination. A failure leaves its private directory for diagnosis, not reuse. `verify` rejects added, missing, resized, linked or hash-changed files. As a negative control, on a separate disposable copy of Q1 replace one byte of the source archive without changing its size, then invoke `node tools/fac-06/prepare.mjs verify Q1 DIRECTORY`. Require a nonzero exit and `digest mismatch`, **not** a package import or a different resolver result. Discard the copy.

## What the locks cover

| Stack | Root distribution | CPython 3.12 wheels including root | Download bytes including source |
| --- | --- | ---: | ---: |
| Q1 | scikit-learn 1.10.0 | 7 | 69,439,560 |
| Q2 | pymc 6.5.1 | 29 | 137,711,080 |
| Q3 | pyro-ppl 1.9.3 | 15 | 250,807,483 |
| Q4 | pytorch-lightning 2.6.6 | 26 | 256,139,704 |

- [artifacts.tsv](artifacts.tsv) is the frozen install **input**, not an installer. `packets` is the set of Q numbers sharing that exact artifact. Filter by one digit, never union environments. The four [charter](../../specs/Charter.md#reference-decisions) source archives bind release identity only. The executable distributions are separately pinned wheels from PyPI or the [official PyTorch CPU index](https://download.pytorch.org/whl/cpu/torch/). The CPU-only Torch build is `2.16.0+cpu`; no other Torch or accelerator fallback. No source archive is extracted or passed to a resolver.
- Selection: uv 0.13.13, target CPython 3.12.16 `x86_64-manylinux_2_28`, no extras, wheel-only, metadata cutoff `2026-12-23T00:00:00Z`. Each stack was resolved separately using `uv --no-config --no-cache --no-python-downloads pip compile --only-binary :all: --python "$python" --python-platform x86_64-manylinux_2_28 --format pylock.toml --exclude-newer 2026-12-23T00:00:00Z INPUT`. `INPUT` is the exact root requirement plus the digest-bound direct CPU Torch URL for Q3/Q4. Prefer the matching native CPython build over a pure wheel of the same release. This is provenance, **not** a refresh command. The frozen files and hashes, not a live index result, control replay.
- [native.tsv](native.tsv) binds SHA-256 NAR contents and byte counts for the interpreter and its complete native closure, plus resolver-only paths. Obtain builds from `https://cache.nixos.org/` using the exact store paths. `prepare.mjs` compares recursive membership, NAR sizes and hashes and checks store contents and trust with `nix store verify`. Do not include resolver-only paths in a reference case. The host kernel, Nix, Node, systemd and bubblewrap remain explicit operator trust assumptions.
- [bundled.tsv](bundled.tsv) additionally binds the build-specific `lib*.so*` members inside wheels, including OpenBLAS, Fortran, OpenMP, LLVM and Torch. The wheel release, filename and hash identify the specific bundled build, not an inferred standalone release. Python extension modules and statically linked code remain bound by the full wheel. This is not evidence that a loader selected the intended libraries. Before reference runs, record loader paths, actual BLAS/OpenMP implementations, effective single-thread settings, precision and any generated-code policy. No undeclared host library, compiler, GPU, runtime fetch or implicit JIT dependency is permitted. For PyTensor select CPU, `floatX=float64`, no C compiler and a Python linker. Stop on unsupported operations rather than substituting another solver.

Only the acquisition guest receives the site profile’s public `nss-cacert` 3.131.1 bundle, mounted read-only. It checks SHA-256 `81ffe9877138a9e9bee56e067479a5abd59c65cdbb310d830b13108e1afe4e33` before connecting. The guest does not inherit the host’s TLS environment. A changed bundle needs review, not a verification bypass.

The acquisition guest receives fixed HTTPS URLs on stdin and a new private output directory, not an index or a checkout. It reads one response at a time, with no redirect or proxy, requiring the locked length. The host caps the sum and verifies exact SHA-256 before the first archive inspection. Offline guests mount only the verified wheels and fixed tools read-only, with private tmpfs. `inventory.py` reads ZIP metadata and streams native members without extraction. uv then resolves **only the root** from the local wheel set with network, builds and automatic Python downloads disabled. Comparing exact package/version sets detects both incomplete and unnecessary entries. This establishes metadata closure, not importability or execution equivalence.

Record durations for the entire command and bytes reported; the ceilings are not fresh budgets per subprocess. The acquisition guest has 900 s, offline metadata and closure guests 120 s each, 4 GiB RAM with swap disabled, one CPU quota and 1 GiB guest scratch each. Bound the enclosing disposable volume to 12 GiB or less and track actual setup time and transfers against the [commission](https://github.com/aither-computer/priory/issues/8#issuecomment-7980556739). The largest pinned stack is under 257 MB of payload. Enforce the 4 GiB transfer ceiling at the operator network boundary as well; payload checks do not meter protocol overhead. Do not count a preflight run as either of the two planned clean case replays.

## Permission and evidence boundary

Use only for local, isolated comparison on the synthetic packet inputs. [Q1 rights](../../specs/CL-PIPELINE-001/reference.md) and [Q2–Q4 rights](../../specs/QualificationReferences.md) cover static provenance. The commission extends local use to the reviewed reference envelope only. The lock records package license identifiers or declared families from wheel metadata and included notices, and Nixpkgs license lists for native outputs. Lists are inventory, not an assertion that every component shares one license. For generic `BSD` declarations consult the exact wheel's `LICENSE`; preserve PyMC's additional notices, Lightning attribution and all bundled third-party terms. In particular, SciPy/NumPy include OpenBLAS and LAPACK notices; GCC runtime components (libgomp and libgfortran) carry the GCC runtime exception, libquadmath is LGPL, LLVM has its own exception, and Torch includes separate third-party notices. No right to republish an environment, code, notices excerpt, tests, datasets, weights or checkpoints is inferred. Do not commit archives or private staging paths. Unclear permission blocks the affected stack.

Before any install or import, require **separate non-author automated review** of this exact checkpoint, including the lock/permissions, comparator scope, isolation and remaining limits. Do not request review from people or teams. Recheck #8; a green local result, a tool-generated receipt or a same-controller review is not independent approval. Bind the eventual drivers, lock files, comparison matrix and settings to the reviewed inputs before use. Record changed locks as an explicit diff and reopen affected evidence; never overwrite a prior verdict or silently generate new expected answers.
