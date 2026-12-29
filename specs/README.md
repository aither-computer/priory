# Priory · Research and specification ledger

[Portable profiles](Portable.md) · Use the same packet format to specify results, errors and state across languages. Compare the [scoring](Portable.md#portable-profile--scoremerge--ordered-offers--h1), [posterior replay](Portable.md#portable-profile--by-posterior-001--supplied-pairs--1) and [restart](Portable.md#portable-profile--tr-resume-001--validated-boundary--1) cases.

**S0 is open.** This is a first reading of all 54 checkouts, a static intake of Python sources and ten bounded specifications. It is not a line-by-line semantic review, a translated Python library, an Anneal receipt or evidence of Rust parity. No repository is a dependency just because it is useful to read. No checkout needs to be deleted to follow the recommendations.

Use the [coverage ledger](Coverage.md) to locate the review group for any intake path, follow named observations into the models and see what remains unmapped. [Classical review](ClassicalReview.md) follows explicit folds through scaling, dense regression and scoring, with separate checks for binary metric merges. [Packet dependencies](Coverage.md#packet-dependencies) identify which evidence to reopen after a change.

[Plan and admission rules](../PLAN.md#3-from-research-to-a-contract) · [Single-crate feature design](../PLAN.md#8-product-architecture-to-test-not-assume) · [Aither investigations](../PLAN.md#10-integration-with-aither) · [Pinned revisions and decisions](repositories.tsv) · [Python source index](python.tsv)

## What to keep close

The best first reference is a pair that can disagree. Pair scikit-learn's batch scores with TorchMetrics' incremental reducers. Compare PyMC's model semantics with Pyro's explicit trace. Use NumPyro to detect accidental assumptions about a particular dynamic runtime. Compare Lightning's notion of an optimizer step with LitData's notion of a consumed sample. These differences define the boundaries of Priory more clearly than the directory structure of any one framework.

| Review and checkout count | Keep in active rotation | What to adopt |
| --- | --- | --- |
| [Classical and Rust ML · 7](Pipeline.md) | scikit-learn, Linfa | Fresh fitted state per fold, training-only transforms, row-preserving out-of-fold predictions, estimator capability checks and borrowed views. |
| [PyMC family · 21](Posterior.md) | PyMC, PyTensor, pymc-model-catalogue, nuts-rs, nutpie | Shape and support semantics, density/gradient failures, sampler boundaries, chain diagnostics and paired predictive draws. Use nutpie to study integration, not as a Python dependency. |
| [Pyro family · 9](Effects.md) | Pyro, NumPyro | Separate traces for model and guide, named sites, condition/replay, plate-local scaling and explicit inference state. |
| [Lightning family · 17](Training.md) | pytorch-lightning, torchmetrics, litData | Trainer versus module ownership, sufficient statistics, committed cursors, checkpoint cuts and resume semantics. Burn is the preferred optional execution engine, not a replacement for specifying those semantics. |

The four linked reviews give the source files, tests, recommendations and exclusions **for every checkout**. Keep 12 active. **Extract** 18: capture the particular case and its provenance before archiving, not an entire framework. **Aither** 9: follow the platform investigation rather than port the package. **Drop** 15: no continuing Priory checkout justified after review. The primary disposition is exclusive, but a secondary use need not be: e.g. LitData is useful here and in Aither, while Litracer is only relevant to Aither's optional I/O investigation.

### Drop list and reasons

| Checkouts | Reason to drop from Priory's active set |
| --- | --- |
| `ml-benchmarks`, `pyro-models` | The former targets the old scikits API and can swallow failed timings; the latter contains generated Pyro 0.3 examples with changed priors. Neither is a reliable oracle. Use pinned upstream tests and independent math. |
| `aeppl`, `symbolic-pymc` | Historical Aesara/Theano graph paths. Study current PyMC log-probability and PyTensor instead of carrying duplicate graph semantics. |
| `pymc-agent-skills`, `pymc-elicito`, `numba-sparse` | Retired skill collection, a checkout with a hello-world test rather than a reference elicitation method, and a description without a usable implementation, respectively. |
| `datasets`, `examples-data` | Data assets, not behavioral contracts. Use synthetic fixtures until a benchmark justifies dataset-level provenance and licensing work. |
| `pyroed`, `pymc-prop` | Discrete experimental design and interacting particle objectives are different problems from the initial continuous inference contracts. Revisit with an explicit user case. |
| `lightning-thunder`, `litperf`, `litracer`, `probot` | A PyTorch compiler, host timer, trace converter and repository bot do not belong in a Rust ML library. Use synchronized measurements and native review tools; Aither can assess trace interchange separately. |

Age is evidence, not the rule. For example, the checkout of `brmp` dates to 2020 but contains a valuable prediction case involving an absent categorical level. The `pymc-hmm` impossible-emission case is also worth extracting. Conversely a recent commit does not make a specialty compiler part of Priory. Dates in the ledger are local pinned commit dates, not declarations that upstream is abandoned.

## How to read the inventory

[repositories.tsv](repositories.tsv) pins local checkout, GitHub owner/name, full commit, commit date, review document, recommendation, any Aither issue number and file counts. Locate an original at `https://github.com/<github>/blob/<commit>/<path>`. Pins identify the research inputs, not approved release baselines. The review paths use checkout-relative locations so moving or pruning local clones does not erase provenance.

[python.tsv](python.tsv) is one row per tracked source or companion path, keyed by checkout basename and repository-relative path. Join on the basename of the checkout column in the repository ledger. The current basenames are unique. A reviewed symbol cited in a model covers **only its stated behavior**. `model_anchor` identifies 42 starting files for the five specifications; it is neither file coverage nor a completion flag. Blank means no direct anchor has been assigned. All rows still require S0 disposition, including files in a proposed Drop checkout.

| Intake | Scope and caveats |
| --- | --- |
| 7,583 `.py` paths, 2,417,584 source lines | Static syntax pass, including tests, tools, generated clients, examples and the tracked SkyPilot `setup.py` symlink. 7,550 parsed directly on CPython 3.11; 25 required the 3.14 parser; 8 legacy `ml-benchmarks` files were parsed after in-memory Python 2 syntax translation. No repository module was imported or executed. |
| 394 `.ipynb` files, 7,999 code cells | 7,429 cells parsed directly; another 563 parsed after IPython input transformation, which can represent magics as opaque calls. Seven incomplete exercise cells in five `dl-fundamentals` notebooks remain marked by zero-based cell index. Twelve notebooks have no code cells. No cell was run. |
| 12 stubs and 4 disabled Python models | `.pyi` and `.py.skip` are tracked separately. Syntax does not make a disabled model an accepted reference. |
| 117 companions | Cython `.pyx`, `.pxd`, `.pxi`, templates and embedded patch/diff files. These are indexed, not parsed as Python. Follow native calls and generated code when they affect a contract. |
| 571 documents | Discovery pass for Python fences, MyST cells, reStructuredText directives and doctest prompts, including all 145 PyMC example `.myst.md` files. `doc_markers` gives one-based candidate lines, not runnable case counts. Untagged snippets, mixed-language text, generated code and dynamic imports require manual inspection. |

`role` is a path-based reading hint, not a semantic classification. `lines` counts physical lines except notebooks, where it counts code cell source lines. Definition counts include nested classes and synchronous/asynchronous functions; they omit unparsed cells. `parsed`, `py314`, `legacy`, `ipython`, `incomplete:<indices>` and `no-code` describe the syntax pass. `companion` and `marked` describe discovery only. A syntax tree cannot tell us defaults chosen at runtime, decorator behavior, native kernels, or the intent of a test. Do not use file counts as a measure of compatibility.

## Source tracing and retirement

For each source group, put the following in the packet’s reference record. Use [Graphify](../README.md#graphify) for navigation when the repository is indexed. Verify edges against the pinned source, including dynamic dispatch, decorators, native calls and error paths. A graph of a newer default branch is a lead, not a citation for an older release.

1. Record repository, revision, file, line range, symbol, relevant callers and tests. Resolve shared helpers against **all** affected capability IDs. Preserve the reason and owner for exclusions. Do not upload ignored checkouts or private material to fill index gaps.
2. For every ported behavior, map observations and failure boundaries to named TLA+ actions and properties, bounded TLC cases and negative controls, then to Rust symbols, target and feature combinations, conformance tests and reviewed Anneal/Lean receipts. Check the mapping in both directions. Store evidence at the exact revisions, not just graph links.
3. Before retiring a local Python reference, show that all its consumers are accounted for and that the accepted Rust cases, proof checks and matched benchmarks replay without the checkout or a Python runtime. Retain pins, hashes, licensing decisions, independently derived expectations and reproducible restoration instructions. Unresolved differences or lost reproducibility block removal.
4. Present the exact paths, remaining dependents and replay evidence to the maintainer. Retirement is a separate approval, never a side effect of indexing, merging, a passing check or a “Drop” recommendation. Keep historical inventory rows after removal.

## Manual qualification

FAC-01–04 are paper rehearsals. Start with the [charter](Charter.md) and [release records](QualificationReferences.md). For each row, derive the observations from the contract, grade every report before opening the associated grading record, and retain disagreements. The Q1 addendum does not replace revision 1. The other three packets use new synthetic observations. For each new deck a separate AI reader saw only its contract and candidate reports, not the author's session or a verdict key. This is not a protected evaluator or maintainer approval.

| Exercise | Independent discriminator | Separate bounded check |
| --- | --- | --- |
| [Q1 · leakage](CL-PIPELINE-001/README.md) and [revision 2 addendum](CL-PIPELINE-001/revision-2.md) | Inspect both prediction boundaries, then distinguish row alignment from sorted values. | `Pipeline` revision 1 only; all-row scaling breaks `FitIsolation`. |
| [Q2 · posterior](BY-POSTERIOR-001/README.md) | Recover joint covariance, raw iteration and row noise identity independently. | `Posterior` safety only; duplicated noise breaks `JointPrediction`. |
| [Q3 · replay](VI-REPLAY-001/README.md) | Check the singleton terms even when their average is right. | `Effects` with a doubled singleton prior violates `EachLoss` or `PlateAverage`. |
| [Q4 · restart](TR-RESUME-001/README.md) and [revision 2 addendum](TR-RESUME-001/revision-2.md) | Distinguish incorrect save, incomplete restore, late rejection and an extra applied update despite a correct final tuple. | `Training` revision 1 only; clearing restored velocity breaks `Progress`. |

Replay the [bounded checks](#replaying-the-specifications) separately, following each packet’s exact mutation. See the [F1 review](#f1-review) only after grading. No claim of upstream execution, independent hardware performance, formal refinement or product readiness.

### F1 review

**[F1 accepted](https://github.com/aither-computer/priory/issues/14#issuecomment-7979159496)** for the manual procedure at [the pinned revision](https://github.com/aither-computer/priory/tree/d10ab17e06cb7f40df6f5db4d3d5e38af509ac63bbfb79d9851a208983f22450/specs), including both addenda. Reconcile by packet, intended revision and report ID. A correct rejection counts as a pass. An incomplete report does not establish a behavioral defect.

| Locked record | Pass | Behavior mismatch | Insufficient evidence |
| --- | ---: | ---: | ---: |
| [Q1](CL-PIPELINE-001/review.md) | 7 | 9 | 2 |
| [Q1 addendum](CL-PIPELINE-001/revision-2-review.md) | 1 | 3 | 1 |
| [Q2](BY-POSTERIOR-001/review.md) | 3 | 7 | 2 |
| [Q3](VI-REPLAY-001/review.md) | 5 | 6 | 2 |
| [Q4](TR-RESUME-001/review.md) | 3 | 7 | 2 |
| [Q4 addendum](TR-RESUME-001/revision-2-review.md) | 1 | 1 | 1 |
| Total | 20 | 33 | 10 |

The original Q1 could miss independently corrupted batch values and rank-based scoring. The original Q4 included repeated validation, not a repeated update. Keep both addenda alongside the original reports. See the [bounded replay receipt](https://github.com/aither-computer/priory/pull/1#issuecomment-7964235320) for the original models. The records demonstrate discrimination of submitted observations, not that a program reports its real execution. Neither the public cases nor the second AI readings enforce grader isolation.

The maintainer [accepted F2](https://github.com/aither-computer/priory/issues/7#issuecomment-7999736359) only for the [offline evaluator](../tools/fac-05/README.md) on the public decks. That decision does not cover protected grading or upstream parity. The [FAC-06 reference preflight](../tools/fac-06/README.md) [verified staged artifacts](https://github.com/aither-computer/priory/issues/8#issuecomment-7999938935) without installing, importing or running the upstream packages. Independent reference generation (F3) and the [S0 source review](Coverage.md) remain open.

## First checkable contracts

For the manual factory rehearsal, start with the [charter and packet format](Charter.md) and [CL-PIPELINE-001](CL-PIPELINE-001/README.md). The packet grades candidate observations independently of TLC. The inventory below describes bounded checks, not accepted compatibility claims.

| Contract | Finite question | Negative control and expected detector |
| --- | --- | --- |
| [Pipeline](Pipeline.tla) · [config](Pipeline.cfg) | Do two interleaved fits isolate training statistics and scatter results back to the original rows even if test order reverses or a held-out feature changes? | Learn the scaler from all rows. `FitIsolation` must fail even if prediction error stays zero. |
| [Posterior](Posterior.tla) · [config](Posterior.cfg) | Do two chains preserve raw iteration, warmup and retained draw identities, and does each pair of observations share one latent but consume separate residuals? | Broadcast the first residual to both rows. `JointPrediction` must fail on unequal supplied signs. |
| [Effects](Effects.tla) · [config](Effects.cfg) | Does the conditioned model reuse its guide draw, reject invalid sites and apply the minibatch multiplier only to the likelihood? | Multiply the global prior by the plate weight. `EachLoss` or `PlateAverage` must fail. |
| [Training](Training.tla) · [config](Training.cfg) | Are two optimizer steps, validation events and state identical across a full restart, with weights-only resume rejected? | Drop restored momentum. `Progress` must fail before the apparently successful second update. |
| [Metrics](Metrics.tla) · [config](Metrics.cfg) | Do uneven shards yield the batch answer in either order, with a clean reset for the next epoch? | Retain counters on reset. `ExactCounts` must fail. |
| [FoldPlan](FoldPlan.tla) · [config](FoldPlan.cfg) | Does preflight reject duplicate training positions before dispatch? | Check only the training set, not multiplicity. `NoEarlyFit` must fail. |
| [RowCommit](RowCommit.tla) · [config](RowCommit.cfg) · [contract](RowCommit.md) | Can both folds finish privately, yet leave a previous result intact when scoring fails? | Publish on a score failure. `Atomic` must fail. |
| [RefitScore](RefitScore.tla) · [config](RefitScore.cfg) | Does refitting replace old moments and score by ID in either request order? | Pair by position. `AlignedLoss` must fail. |
| [MergeCheck](MergeCheck.tla) · [config](MergeCheck.cfg) | Can a late validation failure corrupt an earlier result? | Apply a count on rejection. `AtomicMerge` must fail. |
| [ScoreMerge](ScoreMerge.tla) · [config](ScoreMerge.cfg) · [vectors](ClassicalContract.md#portable-scoring-contract-h1) | Do row joins, partial overlaps and unequal folds preserve the declared score? | Accept the new IDs in a partially overlapping offer. `AtomicOffers` must fail. |

These are reference **models**, not a generic Python-to-TLA+ converter. `Posterior` checks safety only; the other configurations also check eventual completion or rejection under weak fairness of the next action. A finite integer or rational witness is not a floating-point law. Do not silently replace a distribution with the set of values it can take.

### Cross-family contract: merged accuracy

The `metrics` module belongs in the base crate. It must not require Torch, Burn, a dataframe, or a training loop.

- **Reference.** In scikit-learn, `sklearn/metrics/_classification.py::accuracy_score` averages equality indicators for unweighted, single-label classification. For TorchMetrics, start at `src/torchmetrics/classification/accuracy.py::BinaryAccuracy.compute`, follow `classification/stat_scores.py::BinaryStatScores.update` and `functional/classification/stat_scores.py::_binary_stat_scores_update`, then `functional/classification/accuracy.py::_accuracy_reduce`. `src/torchmetrics/metric.py::Metric.reset` clears state. Read `tests/unittests/bases/test_metric.py::test_reset_compute` and `tests/unittests/classification/test_accuracy.py::TestBinaryAccuracy`.
- **Mapping.** `Merge` adds confusion counts from a disjoint shard; `Compute` publishes `(tp + tn, total)` as an exact rational pair. `Reset` clears counts and the prior result. `ExactCounts` compares against individual row labels; `BatchEquivalent` independently counts matches. Enumerate all 16 binary prediction vectors against `[1,0,1,0]`, split `1+3`, then complement predictions in epoch two. For predictions `[1,1,0,1]`, global accuracy is `1/4`; an unweighted average of shard accuracies is `1/2`.
- **Lean and Anneal obligation.** Prove componentwise sum is associative with a zero identity, preserves all four sufficient statistics for a disjoint union and gives the batch ratio for a nonempty labelled sample. Prove reset is a left boundary for every subsequent run. Verify checked integer additions and nonzero denominator in the future Rust path. The model assumes disjoint shard delivery, not exactly-once transport. Weighted, ignored, thresholded, multiclass, multilabel and empty inputs require separate decisions.

### Property designs

These are [property-based testing](Charter.md#property-based-testing) requirements for future executable packets, not additional TLC states or results from the locked paper exercise. Enumerate small domains instead of relying on random coverage. A wider domain needs its own reviewed contract.

| Property | Construct and compare | Failure to retain when shrinking |
| --- | --- | --- |
| `Pipeline.FitIsolation` | Pair `ok` inputs that differ only in `X[d]` (8 vs 800). For each `bd` and `db` request compare fold 1’s fitted statistics, coefficients and prediction for `b`. Fold 2 trains on `d` and may change. | A global scaler changes fold 1’s mean. Keep `d` held out and both training features and targets fixed. |
| `Posterior.JointPrediction` | Hold the latent draw fixed. Change only the second residual sign on a supplied tape. Only the second predicted value should change. | Broadcasting the first residual hides the change. Keep two rows and unequal residuals in one tape. |
| `Effects.PlateAverage` | Replay the same latent for both singleton batches. With doubled likelihood weights, their average loss and gradients must match the full batch, with prior and guide counted once. | Scaling the prior changes the average. Keep a nonzero prior contribution. |
| `Training.Progress` | Compare uninterrupted execution to a restart after the first validated update. Compare logical updates, momentum, weights and validation history, ignoring only the restore event. | Dropping momentum changes the next update. Keep a checkpoint with nonzero momentum and one subsequent step. |
| `Metrics.BatchEquivalent` | Vary binary predictions and shard order. Compare merged counts with a direct row scan before and after reset. | Averaging shard accuracies fails on unequal shard sizes with different accuracies. Preserve both conditions. |

For the pipeline pilot also generate `repeat`, `overlap` and `width` separately. Shrink away unrelated variation, not the fault: a bad split must fail before fitting, a bad width before transforming the request, and neither may publish a result. Keep the original [16-scenario domain](CL-PIPELINE-001/README.md#input-and-contract) intact.

### Performance evidence

Formal verification and correctness have priority; cost is the next decision in **every** contract. Hold the named observables fixed before comparing work. The bounded examples are correctness witnesses, not throughput benchmarks.

| Family | Work to measure separately | Comparison invalid if |
| --- | --- | --- |
| Pipeline | Fit each fold, transform held-out rows, predict, scatter and score; record copied bytes and scratch per row | Preprocessing sees held-out inputs, or output order, labels or error precedence change |
| Posterior | Density and gradient, warmup, retained draws, joint prediction; effective samples/s and time to target MCSE | Draw identity, diagnostics, dependence or accuracy requirements change |
| Effects | Trace construction, conditioning, replay, log probability and gradient per observation | Random sites, masks, plate weights, seeds or loss semantics differ |
| Training | Batch loading, update, validation, checkpoint, restart and time to quality | Precision, optimizer state, cursor, validation or stopping rule differ |
| Metrics | Update, merge, compute and reset; bytes of state and allocations per shard | Rows are dropped or duplicated, overflow wraps or reset leaks state |

For each executable case fix inputs, dimensions, repetitions, feature set, target, backend and resource budget. Use [CodSpeed and native measurements](../PLAN.md#performance-is-conditional-on-quality) for different questions. Compare an unchanged workload against an accepted baseline. Record hashes and environment, not private data. A missing baseline, unsupported target or noisy run is not a pass. Publish only reviewed measurements, separate from proof status.

For deployment, specify checked fixed-width fields and byte order, shape and buffer bounds, scratch requirements and failure before writes. Prove the refinement across byte order and address width; repeat on [allocated and allocation-free profiles](../PLAN.md#portable-inference-requirements). The CI fixture checks two representation cases, not these models. Neither timings nor PR permissions are transitions in these scientific specifications.

### Replaying the specifications

Run `devenv --profile site shell` at the repository root to provision Java, GNU coreutils and `$TLA_JAR` without the Rust toolchain. Alternatively, install JDK 21 and GNU coreutils, then set `TLA_JAR` to the absolute path of the [commit-pinned checker](https://raw.githubusercontent.com/tlaplus/vscode-tlaplus/96ad1f0b73619c56909928f4e1c2d7437060b8b3/tools/tla2tools.jar). No editor extension is required. Verify SHA-256 **before** execution; stop on any difference. In a shell at the repository root, define this helper. Each call copies a model and configuration into fresh scratch. Use the model name without a suffix. Stop on an unexpected result.

```sh
check_tlc() (
  model=$1
  expected=${2:-0}
  source_dir=${3:-specs}
  printf '%s  %s\n' c953c663948041f6b198935952233aacc09bef81784c929acb26eae07bedc72c "$TLA_JAR" | sha256sum -c - || exit 1
  work=$(mktemp -d) || exit 1
  trap 'rm -rf -- "$work"' EXIT
  cp "$source_dir/$model.tla" "$source_dir/$model.cfg" "$work/" || exit 1
  if [ "$expected" = 12 ]; then
    [ "$model" = Pipeline ] || exit 1
    sed 's/Scale(Train(f))/Scale(Input)/' "$source_dir/Pipeline.tla" > "$work/Pipeline.tla" || exit 1
  fi
  if (cd "$work" && timeout -k 1s 60s java -Djava.io.tmpdir="$PWD" -Xmx512m -cp "$TLA_JAR" tlc2.TLC -workers 1 -seed 42 -fp 0 -config "$model.cfg" "$model.tla") > "$work/log" 2>&1; then
    status=0
  else
    status=$?
  fi
  cat "$work/log" || exit 1
  [ "$status" = "$expected" ] || exit 1
  case "$expected" in
    0) grep -Fq 'No error has been found' "$work/log" ;;
    12) grep -Fq 'Invariant FitIsolation is violated' "$work/log" ;;
    13) grep -Fq 'Temporal properties were violated' "$work/log" &&
        grep -Fq 'Back to state 1:' "$work/log" &&
        [ "$(awk '/^x = / {printf "%s", $3}' "$work/log")" = 01 ] &&
        ! grep -Fq 'Stuttering' "$work/log" ;;
    *) exit 1 ;;
  esac
)
check_tlc Pipeline && check_tlc Pipeline 12
```

The second invocation replaces `Scale(Train(f))` with `Scale(Input)` only in the temporary copy. It requires `FitIsolation` to fail on a learned scaler. The helper checks the actual TLC exit and diagnostic before returning success for an expected negative control. Never weaken the invariant to accept a failed run.

#### Checker transition and discriminating controls

[Incident #21](https://github.com/aither-computer/priory/issues/21): the old `v1.8.0` URL stopped serving SHA-256 `b6cd3c359d6b9f5ee8af6699fb8e0e87606cbbff644954fbe79fd8f4b68da6f7`. Do not fetch by that tag or relabel historical results. The replacement is an earlier build tracked in the TLA+ project's [verified repository commit](https://github.com/tlaplus/vscode-tlaplus/commit/96ad1f0b73619c56909928f4e1c2d7437060b8b3). Its manifest identifies [checker source](https://github.com/tlaplus/tlaplus/commit/30a4862fef489d2cd4a29096541cc35727d60897); that is not independent build attestation.

On the eight unchanged configurations both checkers completed with no error and the following counts (generated / distinct / depth). This comparison is bounded evidence only, not a proof of checker equivalence or Rust correctness.

| Model | Counts |
| --- | --- |
| Effects | 258 / 234 / 27 |
| FoldPlan | 388 / 260 / 3 |
| MergeCheck | 17 / 12 / 3 |
| Metrics | 208 / 160 / 8 |
| Pipeline | 244 / 156 / 9 |
| Posterior | 19,684 / 11,264 / 13 |
| RefitScore | 440 / 360 / 5 |
| Training | 18 / 15 / 9 |

The leakage mutation above must exit 12 for `FitIsolation`. Also exercise liveness in scratch only: in a new directory `cycle=$(mktemp -d)`, save the following as `Cycle.tla` and write `SPECIFICATION Spec` and `PROPERTY ReachOne` on separate lines in `Cycle.cfg`. Run `check_tlc Cycle 0 "$cycle"`. Require success (3 / 2 / 2). Change **only** the configured property to `ReachTwo` and run `check_tlc Cycle 13 "$cycle"` with the pinned replacement. Remove the temporary fixture directory afterwards. Weak fairness rules out stuttering forever at a single state. Require exit 13, a temporal violation and the loop `0 → 1 → 0` (back to state 1), not just a nonzero status. The old checker names `ReachTwo` in the diagnostic; the replacement reports a generic temporal violation. Keep one property per control so the configuration identifies it.

```tla
---- MODULE Cycle ----
VARIABLE x
Init == x = 0
Next == \/ /\ x = 0 /\ x' = 1
        \/ /\ x = 1 /\ x' = 0
Spec == Init /\ [][Next]_x /\ WF_x(Next)
ReachOne == <>(x = 1)
ReachTwo == <>(x = 2)
====
```

## Next semantic review, before product implementation

1. **Follow the reference surface.** For each pinned repository group the source rows by capability. Start with public signatures, then follow validation, state changes, randomness, shape handling, helper calls, native dispatch, tests and examples. Record branch conditions and where the caller can observe a difference. Review disabled and negative tests explicitly. Expand the source list when an implementation depends on generated or embedded code outside the intake patterns.
2. **Resolve every group.** Record exact source revision and symbol ranges, behavior ID, model actions and properties or a reviewed exclusion with reason and owner. Mark aliases of the same contract, not multiple independent wins. A platform issue is a handoff, not evidence that no Priory semantics remain. A grouped exclusion must identify its member paths; an unexplained path blocks admission.
3. **Close immediate gaps.** Classical: missing values, unknown categories, weights, rank deficiency and grouped/temporal split leakage. Probability: constrained support and Jacobians, invalid initial points, chain adaptation and diagnostic failures. Effects: nested plates, masking, local variables, shape mismatch and discrete marginalization. Training: actual data cursors, partial accumulation, skipped nonfinite updates, manual optimizers, RNG and callbacks. Metrics: class ordering, missing labels, weights and zero denominators.
4. **Specify the refinement.** Give state and event maps, success and failure postconditions, representation bounds, explicit randomness and progress assumptions. Require an independent counterexample for each high-risk law. Define where exactness means discrete equality, a real-valued identity, an IEEE rounding bound, or equality of probability laws. Document intended differences rather than weakening an invariant until it passes.
5. **Review S0.** No unexplained source paths, no accidental promises about an external backend, no unreviewed numerical assumptions. Follow [the formal chain in the plan](../PLAN.md#5-how-to-tell-whether-the-answer-is-right). Actual Anneal/Lean verification of Rust requires a later implementation; model checking alone cannot provide it.
