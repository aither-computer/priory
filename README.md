# Priory

Machine learning in Rust, in the specification phase. Visit [priory.land](https://priory.land/) for [documentation](https://priory.land/docs/), [worked examples](https://priory.land/examples/) and the [blog](https://priory.land/blog/).

[Project plan](PLAN.md) · [Specification ledger](specs/README.md) · [Factory queue and current handoff](https://github.com/aither-computer/priory/issues/2)

## License and first release

Original Priory work is available under the [MIT License](LICENSE-MIT) **or** [Apache License 2.0](LICENSE-APACHE), at your option. Unless explicitly stated otherwise, intentional contributions are offered under both options, without additional terms. Third-party code, data and research retain their own licenses and notices.

The first product manifest will start at `priory` **0.0.1**. There is no release to install yet. The portability fixture is not the crate. [Release automation](https://github.com/aither-computer/priory/issues/13) is blocked until the first owner publication and registry setup.

## Pick up the factory on another machine

Start at [pinned issue #2](https://github.com/aither-computer/priory/issues/2), even if you have an old clone. Read the linked task, its latest **maintainer-confirmed** handoff, the PR discussion and checks. Use the full commit IDs, not a moving branch or the last chat. A checkout is not a claim. During manual qualification only one packet may be active. The [charter](specs/Charter.md) sets the limits.

**Read-only bootstrap.** Use a recent Git with SHA-256 support and `clone --revision` (tested with Git 2.56), Bash, `jq` and [Nix](https://nixos.org/download/) with flakes. The reference host is x86-64 Linux, including WSL2. For a trusted revision, set `REV` to the full Priory commit from the handoff and run the following from a new parent directory. No GitHub login is needed for a public clone. Inspect the revision before running Nix: a shell, hook or model can execute code. Never run an outside PR with your credentials.

```bash
set -euo pipefail
[[ ${REV:?Set REV from the confirmed handoff} =~ ^[0-9a-f]{64}$ ]]
git clone --no-checkout https://github.com/aither-computer/priory.git priory
cd priory
git switch --detach "$REV"
test "$(git rev-parse HEAD)" = "$REV"
test -r AGENTS.md
test CLAUDE.md -ef AGENTS.md
```

Read [AGENTS.md](AGENTS.md), the [plan](PLAN.md) and the assigned contract. For a trusted checkout, provision the same devenv CLI as [Actions](.github/actions/devenv/action.yml) without a global install. The lightweight `site` profile includes Quint and Node but skips the Rust target downloads. This smoke check builds the public docs and runs the bounded pipeline model on a disposable copy. Expect the site link check and the named `exhaustiveTest` to pass. Neither result grades a submission.

```bash
set -euo pipefail
export NIX_CONFIG="${NIX_CONFIG:-}
extra-experimental-features = nix-command flakes"
rev=$(jq -er '.nodes["nixpkgs-src"].locked.rev | select(test("^[0-9a-f]{40}$"))' devenv.lock)
tools=$(nix build --no-link --print-out-paths "https://codeload.github.com/NixOS/nixpkgs/tar.gz/$rev#devenv")
export PATH="$tools/bin:$PATH"
devenv --profile site shell -- bash -eu <<'PICKUP'
node site/build.mjs
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cp specs/Finite.qnt specs/Pipeline.qnt "$work/"
cd "$work"
timeout -k 1s 120s quint test Pipeline.qnt --backend=rust --max-samples=1 --verbosity=3 --match='^exhaustiveTest$'
PICKUP
```

Use `devenv tasks run priory:test` only when the full Rust environment is needed. Do not sync `.devenv`, build outputs, local overrides, OAuth state, SSH keys or tokens. Install `gh` and authenticate separately for writing to GitHub. Graphify OAuth, CodSpeed administration and Cloudflare publishing are role-specific, not prerequisites for reading or replaying a packet. Never copy credentials between machines through this repository.

**Research pickup.** No `research/` checkout is needed for the smoke check. For an assigned source review, use the `github`, `commit` and `checkout` columns in [the pinned inventory](specs/repositories.tsv). Read `https://github.com/<github>/blob/<commit>/<path>` or clone only that repository with `git clone --revision=<commit> https://github.com/<github>.git research/<checkout>` and compare its full HEAD to the pin. Never execute the checkout. If a pin is unavailable, block the task; do not replace it with upstream HEAD.

### Claim and hand off

1. The integrator confirms a single assignee, distinct session tag, UTC expiry, scope, base SHA and branch on the [factory issue](https://github.com/aither-computer/priory/issues?q=is%3Aissue+is%3Aopen+label%3Afactory). Only that session may write, even when several machines use the same GitHub login. Assignment requires an explicit maintainer decision, not just a label or an issue comment from a contributor.
2. For new work branch from the confirmed base. To resume a pushed branch, fetch that branch from `origin`, compare `FETCH_HEAD` with the confirmed checkpoint and switch to a local branch there. Stop on a mismatch, conflicting claims, expiry or missing evidence. Never overwrite another session’s work. Keep the original attempt and repair counts across transfers.
3. Before switching machines, push reviewed-for-disclosure work to the topic branch, link the draft PR and post the following on the task. Link durable, public-safe evidence at immutable revisions; do not rely on an expiring Actions artifact, local path, stash, private conversation or an agent’s memory. Do not publish credentials, private inputs or protected answers.

```text
Handoff: task / packet revision / stage / attempt and repairs used
Ownership: outgoing session stopped UTC / proposed next owner and session / expiry UTC
Checkout: base SHA / branch / pushed head SHA / PR
Scope: allowed paths / dependencies / acceptance and stop conditions
Evidence: exact commands, environment, results, immutable links / checks not run
Next: first unfinished action / blocker and decision owner
```

4. The integrator verifies the pushed SHA, records the transfer and updates the assignee and state label. Recheck ownership immediately before pushing or merging. If a machine disappears, return to triage at the last pushed checkpoint, not an assumed clean slate. A successor needs a fresh acknowledgment. Changed inputs invalidate affected evidence. See [work states](PLAN.md#work-states) and [merge requirements](PLAN.md#coderabbit-review-and-merge).

## Manual factory review

Read the [charter](specs/Charter.md) and [manual qualification packets](specs/README.md#manual-qualification). Start with [Q1](specs/CL-PIPELINE-001/README.md). Grade the reports **before** reading each review. This step needs no software, research checkouts or network. Use the [coverage ledger](specs/Coverage.md) for the separate source audit.

For model checking and site work, run `devenv shell` from this directory. `devenv.lock` pins the environment inputs; the shell provides Quint 0.35.0 with the Rust evaluator 0.8.0 pinned in `devenv.nix`, Node, Git, coreutils and the existing Rust toolchain. The first provision needs network access. `devenv tasks run priory:test` checks the environment and host fixture, not the specifications. Follow the [separate Quint replay](specs/README.md#replaying-the-specifications). Neither an upstream Python environment nor Cloudflare credentials are needed for review.

## Graphify

[Hosted Graphify](https://docs.graphify.com/integrations/overview) helps trace Python and Rust callers. The project [MCP entry](.mcp.json) uses Streamable HTTP with per-user OAuth. From a trusted checkout, start OMP or Claude Code at the repository root. For a dedicated session with OMP installed, use `devenv --profile graphify shell -- priory-graph`. This limits MCP discovery to Graphify for that session without changing other servers. No Graphify CLI, API key or CI access is required.

Sign in yourself and select the intended workspace. In [Repositories](https://app.graphify.com), grant access only to approved repositories and wait for **Indexed**. Organization installs may require owner approval. Ask the assistant to check `setup_status`, list available workspaces and repositories, then trace a caller in the selected repository and verify the cited source. Hosted indexing does not see ignored `research/` clones. Follow the [source retirement rules](specs/README.md#source-tracing-and-retirement) even when no graph is available.

The [Graphify GitHub App](https://docs.graphify.com/platform/reviews) is separate from MCP sign-in. Enable **PR reviews** under **Repositories → Options**. Graphify reviews new, reopened and ready-for-review PRs. After a push, request `@graphify review` on the PR, then inspect the check and findings for that commit. CodeRabbit remains the approving reviewer. Neither review substitutes for proof.

## Rust portability CI

Every pull request gets one [GitHub Actions job per target](.github/workflows/ci.yml). Edit [the shared target list](ci/targets.json) once for devenv, CI and the website. The base must support allocation-free `no_std` inference; [the requirements](PLAN.md#portable-inference-requirements) distinguish portable model data from a training checkpoint.

There is no product crate yet. Each job compiles [a freestanding test fixture](ci/portability.rs) to a target object and uses Miri to run the same checks with that target's Rust data layout: a wide row ID, a signed floating-point value and a shape that overflows a 32-bit address space. The native host also runs the compiled tests. Miri checks Rust execution, not SDK linking, hardware or formal proofs. Jobs use LLVM for cross-compilation; the default development shell keeps Cranelift.

```sh
# One target, using the same reduced toolchain profile as Actions
target=s390x-unknown-linux-gnu
devenv --profile "$target" shell -- bash ci/target.sh "$target"

# Every target, provisioning the full toolchain once
devenv shell -- bash -e <<'MATRIX'
targets=$(node -p 'require("./ci/targets.json").join(" ")')
for target in $targets; do
  bash ci/target.sh "$target"
done
MATRIX
```

Once the root `Cargo.toml` exists, the jobs also build the library without default features, type-check hosted Rust tests and run `cargo test` on the native host. Cross-target product execution requires separate runners. PRs run read-only checks, never deployment.

## Performance

Correctness and formal verification first, performance immediately after. Every review identifies costs, matched work and quality or explains why there is no performance impact. [CodSpeed’s Rust integration](https://codspeed.io/docs/benchmarks/rust) runs CPU simulation on PRs and `main`. A default-branch run establishes the comparison baseline. The isolated `ci/` manifest is a nonpublishable test harness, not the Priory crate. Divan is a dev dependency only.

```sh
devenv --profile benchmarks shell
cd ci
cargo test --locked --lib
cargo codspeed build
cargo codspeed run
cargo bench --locked --bench portability
```

Outside the CodSpeed runner `cargo codspeed run` checks discovery and execution, not performance. The last command measures local wall time. Keep these distinct when updating the [public results](https://priory.land/benchmarks/). Include the source digests, build, hardware, sample count, spread and limits; retain the original output. Never report fixture results as model benchmarks.

**Hosted baseline pending.** CodSpeed 5.8.3 cannot open this SHA-256 Git checkout via libgit2. CI builds the pinned runner with [native Git for commit lookup](ci/codspeed-sha256.patch). Both cases measured, but [the upload](https://github.com/aither-computer/priory/actions/runs/51135448328/job/157916995646) returned `400 Invalid profile metadata`. Keep the gate blocking until a full commit ID is accepted. Never shorten or substitute the revision to obtain a comparison.

## CI trust boundary

Review the complete diff before approving **each** outside run. PR code, including the environment and benchmarks, runs on disposable hosted VMs. Use `pull_request`, never a privileged trigger that runs PR code. No repository or organization secrets, token forwarding to Nix, OIDC, deployment, reusable PR artifacts or writable checkout credentials. CodSpeed receives public benchmark profiles without a secret. Keep production credentials outside GitHub Actions. Review changes to the action allowlist and its pinned transitive dependencies before upgrading.

The default branch and `master` require a PR, a current approving review, resolved conversations, `Graphify`, `CodeRabbit` and `CodSpeed Performance Analysis` from their respective GitHub Apps and the up-to-date `Priory CI gate` from Actions. The gate requires inventory, all target jobs, benchmarks and the site. It is a PR smoke test, not an independently controlled evaluator. Check the workflow and its inputs against the trusted base; a candidate can change its own tests. Never publish output from an untrusted run.

Follow the [CodeRabbit review and merge policy](PLAN.md#coderabbit-review-and-merge). A green check is not an approval. An assigned agent may merge only after CodeRabbit explicitly approves the current head and every check passes. Never bypass protections.

## Keeping the site current

Update the public site in the same change as the behavior it describes. Keep planned, model-checked and released features distinct. Add each new Quint `.qnt` model alongside a worked case in `site/content.mjs`. The build publishes the actual spec files. Update the documentation in `site/build.mjs` when the design or API changes; put dated posts in `site/content.mjs`, newest first, for milestones and releases. Keep the Priory blog about statistics, machine learning, Rust, numerical performance and correctness. Write about shared engineering processes on the [Aither blog](https://aither.computer/blog/) instead.

For the two moved essays, publish and verify the Aither pages **before** publishing the [permanent redirects](site/assets/_redirects). Check each old URL for a single 301 to the corresponding article and a final 200. The local Python server below serves files only; it does not interpret Cloudflare redirect rules.

From the repository root, build with Node 22 or newer. No package install is needed. The build checks links and fails on a mismatch between models and examples.

```sh
node site/build.mjs
python3 -m http.server 8951 --bind 127.0.0.1 --directory site/dist
```

Check the pages on wide and narrow screens. For accepted public updates, publish **only** the checked static output with the authenticated Cloudflare CLI (`cf` 1.1.0):

```sh
cd site
node build.mjs && cf deploy ./dist
```

Verify `https://priory.land/`, the changed URLs and a missing URL (HTTP 404). Do not publish the repository root, `research/`, credentials or drafts. CI checks the build; publishing uses the local Cloudflare session, not a credential in GitHub.