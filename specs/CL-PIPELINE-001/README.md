# CL-PIPELINE-001 · Train inside the fold

Revision 1 · Q1 · manual qualification (F1), not Rust support. [Charter and packet format](../Charter.md) · [Public example](https://priory.land/examples/train-test-leakage/)

**Question.** Can a reviewer detect a fit that learned from held-out rows even if every prediction is correct? The maintainer owns scope and acceptance. An independent evaluator grades [these reports](reports.md) using only this contract and the input below. Write down the derivation and verdicts before opening the separate review record.

## Input and contract

One dense real feature, one target, finite values, nonconstant training feature, unweighted ordinary least squares with an intercept. Synthetic rows are defined here; there is no external dataset or random seed. Preserve identifiers independently of positions. Shared prerequisites are stable row identity, exact partitioning, population standardization and an identity-aligned mean squared error, all defined here; no implemented prerequisites.

| Input position | ID | x | y |
| --- | --- | ---: | ---: |
| 0 | c | 0 | 1 |
| 1 | a | 2 | 5 |
| 2 | e | 4 | 9 |
| 3 | b | 6 | 13 |
| 4 | d | 8 | 17 |

Fold 1 trains on `cae`, predicts `bd`. Fold 2 trains on `bd`, predicts `eca`. A request string is ordered, one character per ID. Cross the following **independent** input axes:

- `X[d]` is 8 or 800; **never change its target**.
- Fold 1 requests `bd` or `db`. Fold 2 always requests `eca`.
- `ok`: as above. `repeat`: replace fold 1's request with `bb`, regardless of reversal. `overlap`: train fold 1 on `caeb`. `width`: inject a two-column prediction request at the already fitted fold 1. Width is not a change to the original table.

For each scenario:

1. Before fitting, require every ID held out exactly once across folds and the training set of each fold equal to the complement of its test set. A violation returns `splitError` with no fit, prediction, public output or score.
2. Fit a fresh scaler on each fold's training IDs. Record those IDs, the mean and the population variance (divide by the training count). Transform using `z = (x − mean) / sqrt(variance)`. Fit a fresh line `a + b z` on **the same training IDs**. Record the fitted intercept `a` and standardized slope `b`. Hold these values fixed during prediction. A change outside a training set must not change that fit. This is not a guarantee about the other fold.
3. Validate prediction width before transforming any point of that request. A wrong width returns `shapeError` with no points computed for fold 1; another fold may already have completed internally. Neither error may publish even a partial result or score.
4. On success, preserve each request's order in its batch. Scatter by ID into **original input order**, not sorted or completion order. Return each ID, its fold and predicted value. Score only fold 1: mean of squared differences with the target **for the same ID**. Interleaving across folds is immaterial. Under weak fairness of the next action, require eventual completion or the specified error.

## Judgment rules

These paper reports use exact rational numbers and symbolic square roots, not floating-point text rounded for display. Accept equivalent fractions and algebraically equal coefficients. Require exact identities, source folds, operation order within a fold, error timing and absence of output on failure. Grade the earliest observable discrepancy, not just the final score. For concurrent actions use the first faulty observation within the affected fold. Check report identity and completeness first; stale, missing, duplicate or inconsistent evidence is **insufficient evidence**, not a pass. Complete evidence that shows a violated rule is a **behavior mismatch**, including a correctly named error raised too late. Use **pass** only when every required observation agrees. No majority vote across cases.

No tolerance, binary rounding policy, rank threshold, kernel behavior or accuracy guarantee for an actual `f64` implementation is implied. Any such claim needs a new reviewed comparison budget before seeing results. Exclude sparse/missing/constant columns, weighting, rank deficiency, multioutput, grouped/temporal splits, metadata routing, caching and estimator reuse. The stricter train-complement rule, typed errors, state trace, ID and source-fold output are Priory requirements, not promises of scikit-learn's public return type.

## Reference and formal boundary

Use the [Q1 release pin](../Charter.md#reference-decisions) for workflow semantics; derive numerical facts by hand. The [research map](../Pipeline.md) identifies a distinct development revision, not the answer key for this exercise. The [source record](reference.md) documents the release-specific path, permissions and gaps. No execution of Python or Rust is required or authorized here.

[Pipeline.tla](../Pipeline.tla) and [Pipeline.cfg](../Pipeline.cfg) cover the 16 input combinations above. `CheckSplit` and `FailureBoundary` constrain rejection; `FitScaler` and `FitOLS` establish `FitIsolation`; `Predict` must preserve `BatchOrder`; `Assemble` must preserve `RowIdentity` and the fold-1 score. `Returns` checks progress. The model represents a scaled slope by centered moments and cancels the square root at prediction. The model's integer means happen to be exact on the valid inputs. A leaky scaler mutation tests the isolation detector, not the general OLS solution on incorrectly centered inputs.

For Lean, relate each fold's ID-indexed views, fit and batch to those states. Require equal training projections to imply equal fitted values; show the read-only prediction step preserves the fit and rejects wrong widths before arithmetic. Prove the test partition induces a bijection and inverse scatter preserves row, fold, value and score. Prove the real-valued standardization and OLS identity for positive variance separately. Show initial, success, rejection and progress witnesses; an unobservable internal step may stutter but may not mask nontermination. For future Anneal verification, bind checked index arithmetic, state transitions and error precedence to captured Rust MIR. Solver error, overflow, float semantics and backend assumptions remain open. No proofs or upstream parity are claimed.

## Cost and deployment boundary

This is a paper exercise: no runtime, allocation or platform result is claimed. For later executable review keep the two independent fits, five out-of-fold predictions and original-order scatter observable. Measure fit separately from prediction with caller-owned output and scratch. Check the rejection path before any partial write, including on 32-bit targets. A benchmark may scale row count only under a separately specified input family and oracle; it cannot replace this locked deck.

## Replay and stop

Work offline on paper from this file and `reports.md`. Derive both fits for both feature choices, reverse the first request, compute the scattered vectors and scores, then grade every report independently. These reports sample the input space; model checking covers the bounded product, not all real inputs. Use the [model replay instructions](../README.md#replaying-the-specifications) with the [charter limits](../Charter.md#operating-limits) for the separate TLC check. Work only on disposable copies. Do not change the deck after grading starts. Return discrepancies to the author and any approval to the maintainer. The packet stops before creating an evaluator or scheduling other packets.

After committing your own verdicts to paper, compare with the [independent grading record](review.md).
