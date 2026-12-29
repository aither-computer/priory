# S0 · Source coverage ledger

**Revision 4 · [#6](https://github.com/aither-computer/priory/issues/6) · Open.** Every input has a review route. Only **79 of 8,681 paths** have a symbol trace here: 42 starting files and 37 additional paths. The other 8,602 have a review question but no symbol trace here. Even the 79 have open remainder. **Zero whole paths or exclusions signed off in this ledger.** No source may be retired on this evidence.

[Revision 1](https://github.com/aither-computer/priory/blob/766a81745fcd77e318bdded98ecc49f0066f6a420ab9954bbac45b72dbeff2f2/specs/Coverage.md) remains the baseline. [Classical review](ClassicalReview.md) adds 25 paths and three separate bounded checks. Reopen C1–C3 and M1–M2 for these observations. No changes to the inventory, starting anchors, original five model pairs or locked qualification cases.

[Revision 2](https://github.com/aither-computer/priory/blob/f2d9065a194087248f181b7d6730d33ac457e0852cd140bf53e270831b6f6c37/specs/Coverage.md) predates [H1](ClassicalContract.md#portable-scoring-contract-h1). Reopen C3 and M2 for disjoint scoring, refusal and final rounding. The additional model and [vectors](ScoreMerge.tsv) (SHA-256 `0d4d2708f970438bbc8b189bc7fe2072a02cb976bd2dfac5b1b89640869a2b0e`) are original proposals, not upstream parity evidence. Preserve all earlier model pairs and source counts.

[Admission rules](../PLAN.md#3-from-research-to-a-contract) · [Intake caveats](README.md#how-to-read-the-inventory) · [Source observations](traces.tsv) · [Model obligations](#model-obligations) · [Sign-off](#independent-review-and-change-control)

## How to resolve a path

1. Use the frozen TSVs below, not a directory walk. The repository key is the exact final component of `checkout` in [repositories.tsv](repositories.tsv). Join to [python.tsv](python.tsv) on that key. Each case-sensitive pair `(checkout, path)` names one input. Its source is `https://github.com/<github>/blob/<commit>/<path>` from that row, **not** a floating branch or the [packet release](Charter.md#reference-decisions). Keep symlink paths, empty files, skipped tests, generated artifacts and duplicate content under their original names.
2. Assign the repository proposal below **and** one review group: `(checkout, lane, parent)`. Parent is the full path before the last slash, or `.` at root. Only direct children, not descendants. Lane comes from the table; for `py` use exactly the recorded `role`, otherwise `kind` wins. This partitions work, not behavior. The proposal gives the question or exclusion reason; the lane says which evidence to inspect. All groups have owner **Priory source reviewer** by role, subject to [assignment](../README.md#claim-and-hand-off); decisions belong to the human maintainer. No reviewer is appointed by this table.
3. Left-join [traces.tsv](traces.tsv) on the same pair. **No hit = unknown**, not equivalent, excluded or reviewed. A hit = **traced, open** for only the named observation. `lines` lists one-based inclusive spans at the research pin; `symbols` identifies the relevant operations, not all branches in those spans. Follow every comma-separated `claims` ID to the obligations below. For reverse lookup, filter the ID column by whole token to find sources **and tests**, then follow shared IDs. Anything not specified, including indirect callers and native or generated implementations outside the inventory, stays unknown until reviewed. No equivalence credits in revision 1.
4. For example, `scikit-learn/sklearn/utils/_array_api.py` belongs to `(scikit-learn, source, sklearn/utils)`. Its blank `model_anchor` does not hide the shared `_average` branch: C3 and M2 both depend on it. Conversely, the `Metrics` anchor in `sklearn/metrics/_classification.py` does not transfer review to every classifier or every other file in that group.

| Lane | Membership | Paths | Evidence still required |
| --- | --- | ---: | --- |
| source | py, source | 3,685 | Trace public callers through validation, defaults, mutation, dispatch, errors and native boundaries; include package initializers and side effects. |
| test | py, test | 2,646 | Bind assertions, fixtures and negative cases to exact branches. Inspect markers, skips, expected failures and untested alternatives. |
| example | py, example | 1,016 | Extract user-visible inputs, ordering, defaults and outputs. Check provenance before proposing synthetic substitutes. |
| benchmark | py, benchmark | 115 | Identify workloads, quality gates, warmup, thread and memory assumptions. No imported baseline. |
| tooling | py, tooling | 121 | Check generation, install and configuration effects before excluding. Resolve the tracked SkyPilot `setup.py` link at the pin. |
| ipynb | ipynb | 394 | Use zero-based cell indices and execution dependencies, including the Pyro enumeration test notebook. Preserve 12 no-code records and seven incomplete cells across five exercises (`scan` gives indices). Magics remain opaque until reviewed. |
| doc | doc | 571 | Inspect `doc_markers` as one-based leads, surrounding prose and unmarked examples; match notebook variants before crediting duplicates. |
| pyi | pyi | 12 | Compare claimed signatures with implementations, generated clients and native extensions. A stub cannot verify behavior. |
| py-skip | py-skip | 4 | Recover the reason each catalogue model is disabled and any rejection case. Do not count it as working. |
| companion | pyx, pxd, pxi, template, patch | 117 | Resolve dispatch, ABI, generated output or patch target; include test templates. Do not assume the 14 SkyPilot patch/diff paths are seven equivalent pairs. |

### Accounting at revision 2

| Proposal | Repositories | Groups | Paths | Paths with a trace |
| --- | ---: | ---: | ---: | ---: |
| Keep | 12 | 773 | 5,382 | 79 |
| Extract | 18 | 377 | 1,412 | 0 |
| Aither | 9 | 301 | 1,330 | 0 |
| Drop | 15 | 94 | 557 | 0 |
| Total | 54 | 1,545 | 8,681 | 79 |

Eight repositories have zero intake rows. Their proposals below still require review of the non-Python evidence in their research notes. Of 1,545 nonempty groups, **41** have a trace; every group contains at least one untraced path. Within large groups review explicit member subsets, not whole directories by analogy.

| Record | SHA-256 of exact bytes |
| --- | --- |
| repositories.tsv | `ad47b98ee031352ebe6a3c5aa00b28e36f7836677535c4b008bc97c28008b177` |
| python.tsv | `60583adccfb0f68ebd5cea339a97c861112fe6e881b02b6b57b420a6dd54f623` |
| traces.tsv | `d12f495e75d7464ee266c76de1480554f184432258543ae3b6bb031db31eae93` |

Reconciliation: split literal tabs retaining empty fields; check unique basenames, 40-hex commits, one proposal per repository matching recommendation and issue, unique inventory keys and one repository per key. Group as above; reconcile `py`, `notebooks` and `intake` **per checkout**, including zeros. Require unique trace keys, no orphan trace or unknown ID, nonempty in-range spans, and each nonblank anchor joined to its own model. The ledger contains 55 source and 24 test paths with 115 path-to-claim links. Pin comparisons cover the 54 prior paths and the 25 additions, not the rest of the inventory. No upstream execution. Graphify had Priory context but no index for those upstream repositories; no graph edge or missing edge decides scope.

## Repository proposals

**Keep** routes to continued source mapping, not blanket inclusion. **Extract** proposes preserving the named case and checking the remainder for dependencies before any exclusion. **Aither** proposes a platform handoff only for the stated concern; retain any scientific semantics here. **Drop** proposes a non-product exclusion for the stated reason, subject to contrary evidence from *every* member. None resolves unknown behavior. The linked research notes give the original evidence per checkout; they are reading guides, not independent approvals. The proposal, group definition and named cases in this revision control the review scope. Linked numbers are Aither investigations, not approvals; secondary uses do not change the primary route.

### Pipeline intake · [research notes](Pipeline.md)

| Checkout | Proposal | Groups | Paths | Reason, case or transfer boundary |
| --- | --- | ---: | ---: | --- |
| `autodiff-examples` | Extract | 0 | 0 | Use first-coordinate adjoint as an independent gradient case (E3); no mandatory Enzyme toolchain. |
| `linfa` | Keep | 1 | 1 | Inspect Rust fit types, borrowed views and solver copies (C2). The indexed OPTICS plotting example is a separate proposed exclusion, not OLS evidence. |
| `linfa-linalg` | Extract | 0 | 0 | Check full-rank QR residual and invertibility assumptions (C2), not equivalence of rank cutoffs. |
| `examples-data` | Drop | 0 | 0 | Dataset redistribution and provenance unresolved; five synthetic rows suffice (C1–C3). |
| `ml-benchmarks` | Drop | 2 | 11 | Obsolete estimator API and swallowed timing failures cannot supply a matched baseline. Review legacy syntax separately. |
| `scikit-learn` | Keep | 189 | 1201 | Trace fold isolation and scoring (C1–C3) and direct accuracy (M2); include validation and array dispatch. |
| `scikit-learn-benchmarks` | Extract | 0 | 0 | Record BLAS, threads, CPU and revision to detect breaks in comparability; no archive timing or publishing workflow as oracle. |

### Posterior intake · [research notes](Posterior.md)

| Checkout | Proposal | Groups | Paths | Reason, case or transfer boundary |
| --- | --- | ---: | ---: | --- |
| `aeppl` | Drop | 8 | 38 | Historical Aesara factor substitution duplicates a graph boundary now studied in PyMC (P1); no assumed equivalence. |
| `bartrs` | Extract | 4 | 9 | Retain reference-particle preservation and update diagnostics; not Python bindings or evidence of Gaussian calibration. |
| `mcbackend` | Aither | 6 | 18 | [#697](https://github.com/aither-computer/aither/issues/697) storage must surface ragged chains and missing tuning flags. Retain P2 split and identity checks in Priory. |
| `numba-sparse` | Drop | 0 | 0 | Description without a sparse implementation or reference tests. Require a concrete layout and behavior case first. |
| `nutpie` | Keep | 5 | 42 | Inspect tuning flags, aligned statistics and transformed shapes on conversion (P2); not a callback runtime requirement. |
| `nuts-rs` | Keep | 0 | 0 | Compare retry/fatal initialization, chain statistics and Gaussian calibration (P1–P2); audit native and SIMD assumptions separately. |
| `ptgp` | Extract | 24 | 123 | Check off-diagonal covariance, not only marginal consistency, for joint prediction (P3). |
| `pymc` | Keep | 50 | 276 | Follow density, chain identity and predictive selection (P1–P3); transforms, diagnostics and native sampling remain open. |
| `pymc-agent-skills` | Drop | 6 | 30 | Retired guidance, not a diagnostic oracle. Base health decisions on statistical tests and sampler evidence. |
| `pymc-bart` | Extract | 6 | 11 | Track support length and named inclusion statistics for an extension; no implicit BART engine. |
| `pymc-elicito` | Drop | 6 | 9 | Greeting test does not establish elicitation. Require an independent prior-predictive target. |
| `pymc-examples` | Extract | 44 | 302 | Rebuild the out-of-sample GLM on synthetic covariates; preserve new observation coordinates (P3); inspect paired notebook and MyST sources. |
| `pymc-extras` | Extract | 54 | 247 | Compare categorical elimination with an explicit Normal mixture; no discrete free variable in a continuous sampler. |
| `pymc-hmm` | Extract | 7 | 18 | Capture impossible emissions and time-varying transitions; no PyMC3 step adapter. |
| `pymc-model-catalogue` | Keep | 10 | 375 | Contrast noncentered hierarchies, Poisson GLM and discrete rejection. Distinguish disabled models and setup cost from steady evaluation. |
| `pymc-prop` | Drop | 4 | 25 | Interacting-particle drift solves another objective; use conjugate posterior mathematics for P1. |
| `pymc_workflow_analyzer` | Aither | 4 | 9 | [#700](https://github.com/aither-computer/aither/issues/700) measure alias misses and false positives in local discovery; inferred calls are not behavioral review. |
| `pytensor` | Keep | 131 | 917 | Resolve value/gradient dtype, missing derivatives and kernel layouts (P1, E3); do not presume compiler or LLVM correctness. |
| `pytensor-ml` | Extract | 39 | 181 | On a nonfinite step require moments and weights both unchanged; share between VI and training (E3, T1). |
| `sunode` | Extract | 8 | 24 | Separate fixed parameters from differentiated subsets in sensitivity cases; exclude a required ODE runtime. |
| `symbolic-pymc` | Drop | 13 | 59 | Theano rewrite stack duplicates current graph research. Keep distinct random-site identity as an open P3 concern. |

### Effects intake · [research notes](Effects.md)

| Checkout | Proposal | Groups | Paths | Reason, case or transfer boundary |
| --- | --- | ---: | ---: | --- |
| `Pyro-M5-Starter-Kit` | Extract | 3 | 7 | Compute forecast scale only from pre-cutoff history, including leading inactive days (C1); replace competition inputs. |
| `brmp` | Extract | 5 | 20 | Preserve training contrast columns when prediction lacks a categorical level (C3); no formula code generator. |
| `datasets` | Drop | 0 | 0 | Data and pickles are neither contracts nor cleared fixtures. Use explicit synthetic observations. |
| `funsor` | Extract | 18 | 119 | Compare plated factors with explicit repetition, including nested scales (E3); no symbolic interpreter required. |
| `numpyro` | Keep | 34 | 233 | Cross-check plate identity and local versus global scaling (E2–E3), not random sequence equivalence or JAX certification. |
| `pyro` | Keep | 94 | 685 | Trace handler order, validation and particle scores (E1–E3); inspect enumeration and mask semantics separately. |
| `pyro-api` | Extract | 8 | 15 | Record unsupported operations by backend; expected failures cannot count as successes. Avoid global dispatch. |
| `pyro-models` | Drop | 9 | 131 | Generated legacy examples change priors and have limited test reach. Use explicit validation cases, not dynamic imports. |
| `pyroed` | Drop | 8 | 23 | Discrete design feasibility is outside the scalar guide objective. Reopen for a specified design workflow. |

### Training intake · [research notes](Training.md)

| Checkout | Proposal | Groups | Paths | Reason, case or transfer boundary |
| --- | --- | ---: | ---: | --- |
| `LitLogger` | Aither | 18 | 91 | [#696](https://github.com/aither-computer/aither/issues/696) deduplicate replayed log steps; remote offsets cannot stand for committed updates (T1). |
| `LitModels` | Aither | 9 | 28 | [#696](https://github.com/aither-computer/aither/issues/696) require durable registry acknowledgement before evicting local recovery images (T3). |
| `LitServe` | Aither | 16 | 101 | [#695](https://github.com/aither-computer/aither/issues/695) check response cardinality, identity and cancellation across streaming batches; keep HTTP queues outside prediction (C3). |
| `dl-fundamentals` | Extract | 103 | 163 | Read validation accuracy before reset (T2, M2); distinguish per-run state from global history; incomplete exercises are not examples to certify. |
| `lightning-thunder` | Drop | 33 | 225 | Torch specialization and tracing are compiler work. Preserve unsupported-backend errors as an open question, not a JIT dependency. |
| `litAI` | Aither | 5 | 16 | [#699](https://github.com/aither-computer/aither/issues/699) require authorization and actual provider identity on failover; no silent reference substitutions. |
| `litData` | Keep | 42 | 302 | Contrast yielded and prefetched cursors across worker restart (T3). [#694](https://github.com/aither-computer/aither/issues/694) concerns range reads only, not committed sample identity. |
| `litgpt` | Extract | 27 | 146 | Separate microbatch iteration from update count and checkpoint cuts (T1, T3); [#695](https://github.com/aither-computer/aither/issues/695) for serving, not a transformer port. |
| `litperf` | Drop | 3 | 4 | Host marks can miss asynchronous completion; use synchronized device measurements instead. |
| `litracer` | Drop | 2 | 2 | Magnitude-based timestamp conversion is not a clock contract. [#694](https://github.com/aither-computer/aither/issues/694) only if legacy log import is needed. |
| `probot` | Drop | 0 | 0 | Issue-body edits are repository automation, not training semantics. |
| `pytorch-lightning` | Keep | 146 | 768 | Trace step ownership, validation order and full-state restart (T1–T3). Audit manual and skipped steps separately. |
| `sdk` | Aither | 7 | 60 | [#698](https://github.com/aither-computer/aither/issues/698) distinguish accepted stop request from terminal status; generated clients are not training controls. |
| `skills` | Aither | 15 | 33 | [#698](https://github.com/aither-computer/aither/issues/698) investigate reconnect duplicates and stall recovery as monitor inputs; no executable agent instructions. |
| `skypilot` | Aither | 221 | 974 | [#698](https://github.com/aither-computer/aither/issues/698) separate failover attempts from experiment and checkpoint identity (T3); inspect generated clients and patch effects. |
| `torchmetrics` | Keep | 71 | 582 | Compare incremental counts and reset with direct accuracy (M1–M2); MSE reduction (C3) is distinct from half loss (T1). |
| `tutorials` | Extract | 27 | 27 | Contrast ordered manual generator/discriminator steps with automatic optimization (T1); guard against an extra trainer step. |

## Model obligations

These are **ledger-local IDs**, not new packets. Revision 4 reopens all claims for the [native Quint migration](https://github.com/aither-computer/priory/issues/6#issuecomment-8196286775). Keep [revision 3](https://github.com/aither-computer/priory/blob/4e40824ae427b288677ccaa35ffc6b55f12e7060104c202af32404c9434be332/specs/Coverage.md) for historical pairs. Each digest below covers the raw module bytes. Every check also depends on [Finite.qnt](Finite.qnt), SHA-256 `39931d402fb2d0f52b63e0a5532af7e6fb5e7088bde48196e7b26d5baeac8ec8`. Count starting paths by `model_anchor`, not by research family. Metrics spans two checkouts. The five additions reuse existing claims without creating intake anchors. The rows in [traces.tsv](traces.tsv) give the precise call sites, tests and exceptions behind each ID. They are **static observations**, not release observations, runtime traces or test results.

| Model | Claims | Anchors | Module SHA-256 |
| --- | --- | ---: | --- |
| [Pipeline](Pipeline.qnt) | C1–C3 | 7 | `ea896784faa7235bfc81793e407e31f3a3aaa889fc48602ad7f7f54a47821a50` |
| [Posterior](Posterior.qnt) | P1–P3 | 7 | `3124e5383f311232660dc44aea530fbd57eb627b46b976687b6f2c9e4c38b1e3` |
| [Effects](Effects.qnt) | E1–E3 | 12 | `031dfa80a4eccf5a2c1994f72e6f09e67fa10e622b2f26e88e2852e26669af50` |
| [Training](Training.qnt) | T1–T3 | 8 | `c1f94e85bcb771532202c72098ae1255f772d0a8607b1d6561e8807790a97f2d` |
| [Metrics](Metrics.qnt) | M1–M2 | 8 | `199bc2838b88117cbaa66a4114041a6eda7c6b3212f3e3503b9e60a6e71cb917` |
| [FoldPlan](FoldPlan.qnt) | C1 | 0 | `f636983835d4eaeb20df10f0552b5edf851949b0754907b218ccdc38b897797f` |
| [RowCommit](RowCommit.qnt) | C1, C3 | 0 | `4f1600da1f4beffc1145a003ca43d78763c212c0bdc6628db7bf09662c01d574` |
| [RefitScore](RefitScore.qnt) | C2–C3 | 0 | `ec171de3967cc3a8ffe159a4afdc224bbe55b216d17eaf4527c8834ad542171a` |
| [MergeCheck](MergeCheck.qnt) | M1–M2 | 0 | `8ccf3e348469d68bfaaceeee5d7ca33e3313cfbe48ac057479c6ed903445cc64` |
| [ScoreMerge](ScoreMerge.qnt) | C3, M2 | 0 | `870ccced924fd9d674b36d08143b2355a37c9a1ee19e43002bf27f64ae3e1cd0` |

For each ID require a Lean relation from initial state through each named action, including error transitions and preserved observations. Prove the stated law beyond the finite bounds under explicit preconditions. Relate actual Rust MIR to that relation via Anneal, accounting for internal stutters, checked representations and progress separately. For deterministic outputs compare all defined observables including failure timing; preserve permitted interleavings and require both directions for any trace-equality claim. For stochastic paths distinguish supplied tape from equality in law. **No Rust symbols, proof receipts, accepted backend assumptions or performance figures yet.** Module names below identify proposed responsibilities, not APIs.

Read each control as a required distinguishing case, not a reported Quint result. Use the linked modules and [replay procedure](README.md#replaying-the-specifications); record a specific failing predicate and shortest distinguishing prefix, not just a nonzero exit. Pipeline and Effects require `Returns`, Training `Terminates`, Metrics `Finishes`, under weak fairness of `Next`. Posterior is safety only. On paper, enumerate the stated finite classes; for wider generators follow the [property designs](README.md#property-designs), keep valid and invalid classes separate, preserve fault conditions when shrinking and retain original inputs, schedules and tapes.

### Pipeline · C

[Five-row example](Pipeline.md#independent-answers-and-scope) · [Q1 release differences](CL-PIPELINE-001/reference.md). Input order `c,a,e,b,d`, features `0,2,4,6,dX`, targets `1,5,9,13,17`. Cross `dX ∈ {8,800}`, request `bd/db` and `ok/repeat/overlap/width` (16 cases). Fold 1 trains on `cae`, fold 2 on `bd`. Only successful cases publish predictions and fold-1 MSE.

| ID and hazard | Model and distinguishing property | Lean law → Rust refinement required |
| --- | --- | --- |
| C1 · invalid partitions or shared fits | `CheckSplit` → `FailureBoundary`. Repeated tests or train/test overlap must give `splitError` before fitting. Replacing complement validation with upstream test-permutation checking misses overlap. | An exact partition gives one test owner per original row and disjoint training complements. `split` and `classical::model_selection` must check indices and paired views before dispatch and allocate distinct fitted state. No freshness assumption for custom clone hooks. |
| C2 · preprocessing leakage | `FitScaler`, `FitOLS` → `FitIsolation`. Vary only `dX`; fold 1 keeps mean 2, centered energy 8, variance 8/3 and prediction 13 for b. Using all rows gives mean 4 at baseline even with zero MSE. Fold 2 may change. | Equal training projections imply equal learned state. For positive variance prove the real centered OLS identity (standardized slope = centered cross-product × scale / energy). `classical::pipeline` must use only train rows. Bound rounding and solver error separately; symbolic cancellation cannot validate square root or rank decisions. |
| C3 · order, width and score | `Predict`, `Assemble` → `BatchOrder`, `RowIdentity`, `FailureBoundary`. Reverse a request, not result IDs. Append completion batches without inversion to break original order. At 800, predict d = 1601 and MSE = 1,254,528. Inject width 2 separately into fold 1: `shapeError`, no public output. | Prove permutation inversion, immutable fit during prediction and exact ID/target pairing for `HoldoutMSE`. Check schema before transform arithmetic, enforce buffer bounds and commit output only after all folds. `metrics` must not score the pooled vector instead. |

[RowCommit](RowCommit.md) checks a separate four-row catalogue for C1 and C3. `Align` and `Check` must reject a stale plan or late duplicate before any job; `Finish`, `Collect` and `Score` must preserve the old public tuple until success. Check `Returns` under weak fairness and distinguish error order from completion order. This is not additional coverage of Pipeline's 16 inputs.

**Open:** grouped and temporal leakage, weights, missing/constant columns, unknown categories, rank deficiency, routing and sparse/multioutput paths. The NumPy array branch and SciPy solver are external numerical boundaries, not verified by the fold model. Upstream width delegation is not a test of the proposed early failure.

### Posterior · P

[Joint example](Posterior.md#independent-q2-answer-and-failure-cases). Standard Normal latent and unit-noise observations 1 and 3. For the finite trace use two chains, one warmup and two retained points each, both save policies and both request outcomes. Enumerate retained `mu3 ∈ {1,5}` and both signs independently per row, including equal pairs. These are choices, **not probabilities**.

| ID and hazard | Model and distinguishing property | Lean law → Rust refinement required |
| --- | --- | --- |
| P1 · density or derivative error | **No density action or Quint detector.** `Record` takes points, not gradients. Dropping the prior changes the score at 2 from −2 to 0; the score at 0 alone would miss it. | Prove by completing the square that the score is `4−3μ` and posterior mean/variance are `4/3, 1/3`. `bayes::model` must distinguish invalid support, missing derivative and numerical failure. Pin graph-rewrite behavior before translating exceptions or negative infinity. |
| P2 · tuning leakage | `Record`, `Publish` → `TraceShape`, `ExactPartition`. Flip save policy without changing raw points. Retained draw zero is raw iteration one, even if warmup has the same value. Put raw zero in posterior to break the identity. | For every complete chain prove ordered prefix/suffix separation, raw index = tune + draw and sample/statistic alignment. `bayes::trace` must check lengths and count arithmetic, not infer origin by value. Statistics alignment needs more evidence than this model. |
| P3 · latent refresh or coupled noise | `Request`, `PredictPair` → `RequestOrder`, `JointPrediction`. A freeze/resample conflict rejects before output. For `mu3=5` and signs `(−1,+1)`, require `(2/3,8/3)`. Broadcast the first sign to violate row two. | Prove flatten/unflatten bijection for positive draw count and paired source identity. `bayes::predictive` must consume each assigned residual once. With independent centered unit noise independent of μ, prove marginal variance 4/3 and covariance 1/3. Fresh latent per row gives covariance zero despite correct marginals. |

**Open:** P1 lacks a state/error model; invalid starts, transforms/Jacobians, ragged or interrupted chains, volatile variables, adaptation, diagnostics, RNG independence and convergence need separate checks. Trace shape cannot certify a PyTensor gradient, NUTS transition, precision policy, effective sample size or posterior law.

### Effects · E

[Particle example](Effects.md#what-the-bounded-contract-checks). Same observations as P1. For `m ∈ {0,1,2}`, `s=k ln 2` with `k ∈ {0,1}`, use `z=m+exp(s)e` for `e=−1,+1` in order. At each sign replay that draw for full, first-only and second-only batches. Exercise ordinary, duplicate-guide, duplicate-model and vector-event scenarios.

| ID and hazard | Model and distinguishing property | Lean law → Rust refinement required |
| --- | --- | --- |
| E1 · binding overwritten | `TraceGuide`, `Replay` → `TraceOrder`, `FailClosed`. Same name once in each trace is valid; repeat within one and require `DuplicateGuide` or `DuplicateModel`, with no score. Replacing insertion by overwrite loses this distinction. | Prove fresh insertion preserves prior bindings and collision cannot replace one. `effects::trace` must keep distinct model/guide scopes; repeated parameter access is not a duplicate sample. |
| E2 · redraw or incorrect conditioning | `Replay`, `Condition`, `Validate` → `TraceOrder`, `FailClosed`. Compare model and guide values and selected row IDs. Event `[1]` against `[]` must give `EventMismatch` before scoring; comparing only element count misses it. | Prove substitution keeps the model distribution and observed rows, guide immutable. `effects::replay` and validation must preserve event versus batch axes. Count RNG consumption separately: equal values do not prove no extra draw. |
| E3 · scope or entropy error | `Score` (`Particle`) → `EachLoss`, `PlateAverage`, `ExactPair`. At fixed z average singleton losses **and derivatives** to the full result. Weighting a nonzero global prior twice breaks this. Omitting guide entropy changes the expected s derivative at the origin from 2 to 3. | Prove the finite-sum identity with likelihood factor 2/batch size only. Expected derivatives are `3m−4` and `3 exp(2s)−1`; the two **doubled** full contributions sum to four times those derivatives. `effects::plate` and `vi::elbo` must apply scale once, including cached scores, and bound log/exp and autodiff error. |

**Open:** event-rank validation is narrower than same-rank shape checks. Validation-disabled execution, nested plates, masks, local latents, missing/auxiliary sites, enumeration, parameter updates, vectorized particles and Torch/JAX gradient paths remain unmodeled. NumPyro’s local-latent test is a contrast, not a second implementation of E3.

### Training · T

[Restart example](Training.md#the-bounded-experiment). Two one-batch epochs, one weight and velocity initially zero, one row `(2,1)`, automatic optimization, no sanity validation. At the first validated update choose continuation, full restart or weights-only restart.

| ID and hazard | Model and distinguishing property | Lean law → Rust refinement required |
| --- | --- | --- |
| T1 · batch mistaken for step | `Batch`, `Optimize` → `Ordered`, `Progress`, `ExactScale`. First gradient −2, velocity −2, weight 0.2. Advancing the count on batch entry rather than completion breaks the event prefix or live progress. | For `g=2(2w−1)`, prove `v′=v/2+g`, `w′=w−v′/10` at the chosen scales with range and divisibility hypotheses. `training::optim` must clear pending gradients and commit velocity, weight and count together. |
| T2 · stale or duplicate validation | `Validate` → `Ordered`, `Progress`. Compare post-update half-squared losses 0.18 and 0.0128. Reusing the first batch’s pre-step loss gives 0.5; validating again on restart adds an event. | Prove validation appends exactly one observation of the new weight without changing optimizer state or step. `training::trainer` must distinguish callback timing from logical events and keep prior observations in order. |
| T3 · incomplete recovery | `ContinueRun`, `Interrupt`, `Restore`, `Reject` → `CheckpointIntegrity`, `Progress`, `Ordered`. Restore with zero momentum to fail live state immediately and reach 0.32 rather than 0.42. Weights-only must reject before mutating fresh state. | Prove full image round trip and deterministic suffix equality including validation history. `training::checkpoint` must preflight before mutation; upstream can load loops before raising a missing-state error. External logs cannot supply missing state. |

**Open:** exact data cursor, partial accumulation, nonfinite or skipped updates, manual optimizers, RNG, callbacks, schedulers, corrupt images, durable writes and distributed precision. One batch per epoch hides prefetch and row identity. Strategy and optimizer hooks are not a proof of Torch or any replacement backend.

### Metrics · M

[Merged accuracy](README.md#cross-family-contract-merged-accuracy). Against `[1,0,1,0]` enumerate 16 binary prediction vectors, disjoint shards of sizes 1 and 3, both orders, then complement predictions after reset.

| ID and hazard | Model and distinguishing property | Lean law → Rust refinement required |
| --- | --- | --- |
| M1 · duplicate or lost rows | `Merge` → `ExactCounts`. Compare each prefix with a direct scan of the seen rows. Swapping false positives and false negatives can leave accuracy unchanged but fails on an asymmetric shard. | Prove disjoint union preserves all four counts, with zero identity and associative addition. Base `metrics` must check every addition before publication. Pending shards assume disjoint delivery; transport deduplication is not proved. |
| M2 · biased average or stale cache | `Compute`, `Reset` → `BatchEquivalent`, `ExactCounts`. For `[1,1,0,1]` expect 1/4, not mean shard accuracy 1/2; next epoch 3/4. Retaining counters breaks `ExactCounts` immediately on reset. | Prove nonempty global match count over total equals batch accuracy and reset is observationally fresh. Return an exact pair at this boundary; check denominator, integer range and cache invalidation independently of float conversion. |

**Open:** empty arrays can raise in scikit-learn whereas the TorchMetrics division helper has a zero fallback. The model contains **no empty result or malformed-input action**. Decide error timing, including partial merges, before accepting invalid labels, missing classes, class order, ignore rules, thresholds, weights or overflow behavior. No distributed reduction guarantee.

## Packet dependencies

These links connect **related observations**, not entire research revisions to released packages. A change to a release, comparator, model pair or shared assumption reopens dependent evidence even when the Rust surface has not changed.

| Input and claims | Consumers to revisit | Outside bounded coverage |
| --- | --- | --- |
| [scikit-learn pin](CL-PIPELINE-001/reference.md) · C1–C3 | [Q1](CL-PIPELINE-001/README.md) and [independent batch/scatter extension](CL-PIPELINE-001/revision-2.md) | Extension uses a different held-out value; no new Pipeline states. |
| [PyMC pin](QualificationReferences.md#q2) · P1–P3 | [Q2](BY-POSTERIOR-001/README.md); the Gaussian equation and observations in P1 also feed Q3 E3, not PyMC’s sampler implementation. | Analytic law and derivatives; consuming noise without publishing is not recorded by a rejected Quint state. |
| [Pyro pin](QualificationReferences.md#q3) · E1–E3 | [Q3](VI-REPLAY-001/README.md), including P1 changes to the target | Provenance of an equal-valued redraw, general automatic differentiation. |
| [Lightning pin](QualificationReferences.md#q4) · T1–T3 | [Q4](TR-RESUME-001/README.md), including checkpoint preflight | Binary persistence, device transfers and actual optimizer implementation. |
| Shared reductions · M1–M2 | [Metrics example](README.md#cross-family-contract-merged-accuracy); `_average` changes require inspecting C3 and M2 separately. | No inference from count accuracy to validation loss, MSE or an empty result. |

For example, a changed Q2 prior invalidates both the analytic posterior answers and Q3 loss/gradient evidence, even if the finite trace partition is unchanged. Preserve the history, assess the unaffected state checks explicitly, then requalify the target before its consumers.

## Independent review and change control

- **Pending on every route and ID:** a source reviewer checks pins, callers, aliases, hidden dispatch, tests and reachable errors. Record an exact group key or explicit member subset, pin and spans, observation or reason, affected IDs and residual unknowns. Add newly discovered sources outside the patterns rather than silently treating them as dependencies already covered.
- **Independent decision required:** attach reviewer, role, immutable review link, exact ledger and input revision, counterexample and outcome. Resolve a member as mapped, equivalent (name the accepted case and justify both directions including failures), Aither handoff (scope, receiver and retained scientific checks), or excluded (reason, owner, dependent search). A partial symbol trace cannot decide an entire file. Record dissent and remaining gaps. No independent disposition or human acceptance is recorded here.
- **Reopen on drift:** preserve old records; compare memberships, changed pins, signatures, defaults, tests, oracles, modules and shared checker. Reopen every affected ID in both directions, including shared helpers, aliases and downstream consumers. An added path, unexpected lane, duplicate key, missing input or stale review blocks closure; do not inherit a verdict from neighboring paths.
- **Separate gates:** apply the [formal chain](../PLAN.md#the-formal-chain-is-mandatory), including nonvacuous witnesses, numerical and statistical policies, trusted calls and negative controls. Record actual target/feature combinations, conformance and proof receipts and [matched cost evidence](README.md#performance-evidence) only when authorized and obtained. No timing or allocation result follows from static tracing. [Retirement](README.md#source-tracing-and-retirement) additionally needs clean replay and a separate decision on exact paths. Neither S0 nor a tooling, product or deletion decision follows from these counts.
