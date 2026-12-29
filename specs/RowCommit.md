# Which result can the caller see?

[Design D](https://github.com/aither-computer/priory/issues/29) · [classical contract](ClassicalContract.md) · [Quint model](RowCommit.qnt)

**Proposal for a single evaluation that promises predictions and a score.** A researcher already has a good result. The next run computes every prediction but cannot finish the score. The researcher should still have the old result, not a mixture of two experiments. This is a value-level contract for one call, not crash recovery or a concurrency guarantee about memory.

## A case small enough to audit

Feature rows in table order:

| ID | c | a | d | b |
| --- | ---: | ---: | ---: | ---: |
| x | 0 | 0 | 1 | 1 |
| y after joining | 1 | 3 | 8 | 12 |

Read the labels either in this order or as `(b,12) (d,8) (c,1) (a,3)`. In the second case the **one-based** lookup for `c a d b` is `3 4 2 1`. Equal lengths do not justify positional pairing.

| Fold | Train | Fitted line | Request | Private predictions |
| --- | --- | --- | --- | --- |
| 1 | c d | `1 + 7x` | b a | `8, 1` |
| 2 | a b | `3 + 9x` | d c | `12, 3` |

Both lines interpolate a pair of distinct x values. At these two support points only, looking up the training response at the same x gives the exact prediction. `Predict` exploits this fact; it **does not test a solver or a standardizer**. Nor does it justify matching observations by x: c and a have the same x but different responses.

The four inverse slots `(fold, request position)` in table order are `(2,2) (1,2) (2,1) (1,1)`. Publish predictions `3 1 12 8`, source folds `2 1 2 1`, and squared-error summary `(40,4)` because `2² + (−2)² + 4² + (−4)² = 40`. The per-row MSE is **10**. The old result in this example has zero predictions and summary `(218,4)`. Replacing just the predictions would attach an MSE of `54.5` to the new lines. The old value represents another run, not another answer to the same fit.

## Proposed boundary for a caller

1. **Borrow and align.** Use immutable, ordered feature rows and separately keyed labels. Check the [alignment rules](ClassicalContract.md#rejection-and-publication) before projecting targets. Here matching sample counts means equal column lengths, not the estimator’s minimum training size. Bind the feature key as well as width. The aligned view can store a permutation rather than a reordered label column. A prediction-only caller does not supply labels.
2. **Bind the plan.** A checked plan is usable only with its originating immutable table snapshot. Prefer a plan that contains the borrow and accepts no second table at execution. Equal lengths, equal ID sets and matching lifetimes alone do not identify a snapshot. For an imported plan validate against the actual table again. `PlanRevision` models a trusted binding predicate, not a user-provided integer sufficient to establish it.
3. **Resolve rows, then validate the entire plan.** Preserve train and test order. Within each fold require nonempty views, known IDs, no repeated members and exact complement. Then check global test ownership. Check **all** training counts before any ranks. Issue no training view to a worker on failure. Resolve structural errors in supplied order, not by which worker is fastest.
4. **Stage privately.** Each job sees just its training projection for learning, then its own unlabelled request for prediction. Check each returned batch against its own request for length, identity and order **as part of that fold's outcome**. Record valid batches in fixed fold slots. If several folds fail, report the earliest failing fold in plan order with its own first error. Do not expose staged values. A serial implementation need not run later jobs after a failure is known to be first.
5. **Commit once.** Only after every fold succeeds, apply the inverse map and finish the requested score. Return the new aggregate value only on success. Previously returned values are never invalidated by a separate failed call. A prediction-only call followed by a separate score call has two publication boundaries instead.

**Competing errors (paper case only).** Suppose fold 1 returns the right values `8,1` but tags them `a,b` instead of `b,a`, and fold 2 fails during fitting. Report the malformed batch in fold 1 even if fold 2 failed first in time. The model below has no independently returned ID fields: it indexes numeric batches by the prescribed `Test` slots. `BatchOrder` checks values in those slots, not this malformed-tag case. Require a separate discriminating test at any boundary that accepts tagged batches.

**Why a slot exists and is unique.** Let `U` be the row IDs and `S` the disjoint union of indexed test slots `(f,j)`. Map each slot to its test ID. Membership gives a map into `U`. A count of one for every ID gives both a preimage and uniqueness, so the map has an inverse. Applying that inverse to a value and its fold recovers the requested observation in table order. This argument makes no claim about training multiplicities: independently require `count(train_f,r) + count(test_f,r) = 1` for every `f,r`. Neither equality rules out empty views. The `empty` input below witnesses that gap.

## What is checked

`initial` contains exactly 16 named records, **not** their Cartesian product. Four distinct feature IDs, four labels, two folds. Unless overridden, use shuffled labels, width one, revision 7 and the table and plan above. The specification keeps inputs fixed. Quint list offsets start at zero; fold IDs remain 1 and 2. The oracle is a literal table of hand-derived outcomes, not a second invocation of the validator.

| Record | Change | Required outcome |
| --- | --- | --- |
| `ordered`, `shuffled` | Two equivalent label layouts | `done`, identical batches, result and score |
| `duplicate`, `foreign` | Replace final label ID a by c or z | `duplicateLabel`, `domain` respectively |
| `width` | Width two **and** duplicate label | `shape` first |
| `stale` | Revision 6 against 7 | `revision` before dispatch |
| `empty` | Train all / test none, then train none / test all | `emptyView`, despite exact ownership |
| `repeat`, `overlap` | Second training list `a b a` or `a d` | `partition`, no first fit either |
| `coverage` | Second fold trains on `c d` and requests `a b` | `ownership` despite two valid local complements |
| `small` | Set d's x to 0; train `c a d` then `b`, with complementary tests | `size` in fold 2 takes precedence over singular fold 1 |
| `singular` | Train `c a` then `d b`, with complementary tests | `rank`, not a split error |
| `fail1`, `fail2`, `both` | Inject private fold failure(s) | `fold1`, `fold2`, `fold1` respectively |
| `scoreFault` | Reject at score boundary after both batches succeed | `scoreError`, old value still visible |

`Align` checks the fixture's width and label IDs. `Check` validates the plan and estimator domain. These are abstract steps: no observable job exists before `run`. Each admitted input explores **both** `Finish` orders, including failures. `Collect` selects the diagnostic. `Score` models one atomic replacement or refusal. Fold and score faults are injected outcomes, not derivations of numerical errors. The old public value must remain unchanged in **every** state other than `done`, not just at return.

### Replay and try to falsify it

Use [the pinned checker procedure](README.md#replaying-the-specifications) with `check_quint RowCommit`. The graph must close at **87 distinct states, depth 7**. Use `check_quint RowCommit edit` for each single change in a fresh copy. Require the named assertion failure, not a timeout, parse error or count mismatch.

| Single change in the disposable model | Distinguishing observation | Detector |
| --- | --- | --- |
| In `Align`, replace `Index(LabelIds(s), id)` with `Index(Ids, id)` | `shuffled` reaches `check` with positional labels | `Aligned` |
| In `Align`, replace `Width(s) != 1` with `false` | `width` reports `duplicateLabel` instead of `shape` | `Preflight` |
| In `Check`, replace `PlanRevision(s) != TableRevision` with `false` | `stale` enters `run` | `Preflight` |
| In `Partition`, replace `Unique(Train(s, f))` with `true` | `repeat` enters `run` | `Preflight` |
| In `FoldError`, replace `Train(s, f) == [] or Test(s, f) == []` with `false` | `empty` reports `size` | `Preflight` |
| In `Check`, replace `not(Complete(s))` with `false` | `coverage` enters `run` without global ownership | `Preflight` |
| In `Check`, swap the entire `else if (not(Sized(s))) "size"` and `else if (not(Ranked(s))) "rank"` lines | `small` reports `rank` | `Preflight` |
| In `Finish`, add `published: { ...s.published, pred: s.published.pred.replaceAt(0, 3) },` after `batches: batches,` | One completion already changes the result | `Atomic` |
| In `Collect`, replace `Faults(s).contains(1)` with `Faults(s).contains(1) and not(s.sample == "both" and s.completion.head() == 2)` | `both`, order `2,1` reports `fold2` | `Verdict` |
| In `Scatter`, replace `s.batches.get(f).nth(Index(Test(s, f), id))` with `s.batches.get(1).concat(s.batches.get(2)).nth(Index(Ids, id))` | `ordered` publishes concatenated requests | `Result` |
| In `Score`, replace `if (s.sample == "scoreFault") s.published else Candidate(s)` with `Candidate(s)` | `scoreFault` publishes even on refusal | `Atomic` |

Under weak fairness of `Next`, `Returns` requires eventual success **or rejection**. At most six nonstuttering steps are possible: align, check, finish twice, collect, score. This is not a scheduler, cancellation or timeout proof.

## From the model to a library

- **Proof obligations.** Generalize the bijection argument to all finite valid inputs in Lean. Relate each action to its abstract state and observable error, then relate captured Rust MIR via Anneal. Show candidate and public storage do not alias, counters and byte offsets are checked before use, and every early return preserves prior observations. The final write must be infallible under exclusive access, or publish an owned value instead. No such refinement is claimed here.
- **Allocation-free design to test.** With `n` rows, `k` folds and `m` supplied train plus test entries, a sorted scratch index of `(ID, table offset)` allows deterministic lookup without a heap. Sort the index, **never** a user view. Account for index construction, label permutation, `m` resolved offsets, a reusable `n`-entry multiplicity array, `n` private predictions, `n` inverse slots and per-fold offsets and diagnostics. Old output must stay live until commit. A batch can be a slice of the private arena and table order a view through the inverse; measure any materialization separately. Keep the fitted predictor independent of this storage.
- **Costs to compare.** Proposed sorted lookup takes `O((n+m) log n)` comparisons for `n ≥ 2`, followed by linear validation in `m` for explicit complementary plans (`m = kn` on success). Reject malformed plans without repeatedly clearing an `n`-row array per short fold; reuse touched positions. Compare with an owned index at the same output and error quality. Measure peak live bytes, copies, allocations and time separately for joining, validation, staging and commit. Include an invalid last fold and a one-slot-short output, not just the happy path. No product benchmark here.
- **Future properties.** Permute only the label records. Generate nonempty test groups, independently reorder complementary train views and inject exactly one bad membership. Compare a per-ID count oracle against the plan. Vary completion order with two faults. Shrink with the conflicting stages or reversed completion order intact and keep the cases above as regressions. For fault injection, inspect prior outputs and caches after every attempted write, including a failure on the last score term.
- **Scope gaps.** No arbitrary dimensions, feature-key checks, duplicate feature inputs, empty table, missing values, numeric rank tolerance, actual buffers, memory ordering, fitted-state replacement, partial-worker failures or public cache are modeled. Several diagnostics are deliberately coarser than the proposed row/field errors. The old and new output tuples cover predictions, fold provenance and loss only. The model adds no research anchors, changes no Q1 grades and establishes no upstream parity, product proof or support.
