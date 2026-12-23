# Q1 · synthetic provisioning and loader controls

[Commission A](https://github.com/aither-computer/priory/issues/8#issuecomment-8009209975) · [queue](https://github.com/aither-computer/priory/issues/2#issuecomment-8009218323) · [parent preflight](../README.md) · [Q1 contract](../../../specs/CL-PIPELINE-001/README.md)

**This is a rehearsal with text markers and simulated monitor data.** There is no installer, Python process, network client, reference driver, or promotion path. The only positive result is `synthetic-only`. Do not supply real packages, grant execution privileges or use this as an admission check. No change to Q1 r1/r2, grades, locks or F3 status.

## Replay A

In an isolated disposable copy with the trusted site profile already provisioned, no credentials, no external network and a private empty temporary directory, use the profile's Node 22. From the repository root:

```sh
timeout -k 1s 120s node --max-old-space-size=512 --test --test-concurrency=1 tools/fac-06/q1-loader/controls.test.mjs
```

Use an external supervisor to cap combined output at 1 MiB and reject overflow or nonzero status, not a truncating pipe. Check scratch is empty after exit. The JS old-space setting is not a process memory limit. No package manager or research checkout is needed.

## What runs

1. Check the exact digests of the three metadata tables from [#18](https://github.com/aither-computer/priory/tree/b7eafffd2cd9f5b4f388fc17235354466c7cf39a989686ca39b412df25663b35/tools/fac-06). Q1 has seven wheel identities (61,505,621 bytes), one source identity only (7,933,939 bytes), 23 runtime paths and seven inventoried bundled members. Exclude resolver-only paths. The `synthetic-v1` subject identifies the lock set and exercise, not a run, tool revision or proof of installation.
2. An independently constructed test fixture writes seven tiny markers describing the wheel records. The checker requires a private directory with exactly that membership. Check each open descriptor's type, owner, permissions, link count, identity, length and exact contents. Copy only verified buffers into a fresh temporary tree. Remove write permissions and recheck the copy. Dispose of it on both success and rejection. The fixture owner and ancestors must be trusted and quiescent: mode bits do not protect against a concurrent owner or prove writer retirement.
3. Exercise accounting using fabricated acquisition and stage durations, aggregate peaks and transfer totals. Validate simulated monitor status and combined capture length **before** interpreting the report. Require one compact UTF-8 JSON object that round-trips through JSON serialization, with exactly the required fields and ordered lists. Reject a stale subject, unexpected interpreter/ABI, module or bundled member, runtime path, network attempt, cache read, surviving writer or wrong device/thread evidence. The marker paths and ABI label are synthetic, not Python module names or live linker output. Exact list equality here tests a fabricated inventory, not a requirement to load every bundled member at runtime.
4. Treat a deadline as expired at equality: finish strictly before 1,200,000 ms combined setup and 120,000 ms loader time. This conservative convention avoids inferring a completed result at the instant an external watchdog may kill the job. Byte ceilings are inclusive. Require the complete positive case and exact first diagnostic for every negative case. A failure for an unrelated reason is not a passing control. Keep synthetic setup and observation measurements distinct from actual test costs. Hostile byte streams, live process containment, timing enforcement, loader provenance and the accuracy of monitor statements are **not** established by these tests.

## Boundary for a future B decision — not authorized here

- Require a fresh [#2 handoff](https://github.com/aither-computer/priory/issues/2), full base/head, named owner, remaining budgets and non-author automated review of the actual installer, loader, locks, permissions, comparison and isolation. Private same-operator consideration only; no redistribution. The earlier guest was destroyed. A new data acquisition is separate, never implied by an old receipt.
- Use the [Linux x86-64 controls](../isolation.md) and verified signed closure. Independently authenticate a private immutable input stage. For installation expose only verified Q1 wheels, the approved installer and necessary pinned runtime, all read-only. No source builds, optional packages, resolution, network, host paths or writable shared cache. Write solely to a fresh private destination. Validate the installed tree, record hashes, retire all writers and remount read-only.
- In a fresh isolated loader process expose only the verified runtime, installed tree and reviewed probe. Exclude the installer, staging area and the rest of the host store. Observe the actual interpreter, Python search path, module origins, library resolution and thread limits externally. Distinguish bundled inventory from libraries actually loaded. Reject missing or unexpected evidence. An import is upstream execution and requires separate authorization.
- Charge acquisition **and** provisioning against one external budget: 1,200 seconds, 4 GiB memory, 4 GiB transfer, 12 GiB total scratch. Count simultaneous copies and tmpfs. Loader ceiling: one CPU, one numerical thread, CPU only, 120 seconds, 4 GiB, 1 MiB combined capture. Stop on exhaustion, drift or failure. Preserve the first diagnostic. No expansion to another stack, case execution, product decision or integration by implication.
