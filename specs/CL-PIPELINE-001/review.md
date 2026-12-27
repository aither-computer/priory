# CL-PIPELINE-001 · revision 1 · grading record

FAC-03 · 2026-12-22. **Read after grading** the [18 paper reports](reports.md) against the [contract](README.md). The reviewer received only those two files, without the author's key. This is a manual rehearsal with a separate AI reviewer, not a human approval or a protected run. No executable candidate exists.

## Independent calculation

For a scaler fitted on the same rows as the regression, `Σz = 0`, `Σz² = n`. The intercept is the training target mean. The standardized slope is `Σ z(y − mean(y)) / n`. The following is an exact real-arithmetic calculation, not an assertion that a floating-point solver returns these bits.

- Fold 1: centered inputs `−2,0,2`, centered targets `−4,0,4`. Put `s = sqrt(8/3)`. The slope is `16/(3s) = 2s`, intercept 5. Hence `5 + 2s(x−2)/s = 1 + 2x`. Training state P is independent of `d`. The transformed value at `b` is `4/s`.
- Fold 2: let `h = (X[d]−6)/2`. The two inputs have mean `6+h` and variance `h²`; their standardized coordinates are `−1,1`. Targets remain `13,17`, so the intercept is 15 and slope 2. With `h=1` this gives Q; with `h=397`, R. The second line becomes `15 + 2(x−403)/397 = (5149+2x)/397`.
- Deliberate leakage: the baseline five-row scaler has mean 4 and variance 8. Using `t = sqrt(8)`, the same straight line is `9 + 2t z`. Fits S and T are numerically plausible. Both reveal that the scaler read the wrong IDs. A score-only review of A would pass it.

| X[d] | Fold 1 in `bd` order | Fold 1 in `db` order | Fold 2 in `eca` order | Public predictions in `caebd` order |
| ---: | --- | --- | --- | --- |
| 8 | 13, 17 | 17, 13 | 9, 1, 5 | 1, 5, 9, 13, 17 |
| 800 | 13, 1601 | 1601, 13 | 5157/397, 5149/397, 5153/397 | 5149/397, 5153/397, 5157/397, 13, 1601 |

The public fold tags must be `2,2,2,1,1`. Baseline MSE is 0. At 800 the score is `((13−13)² + (1601−17)²)/2 = 1,254,528`. Pairing the reversed request with unreversed targets gives `((1601−13)² + (13−17)²)/2 = 1,260,880`. This explains G without claiming to know how its author obtained the number.

## Blind grade and reconciliation

The independent reader derived the two fits, four ordered batches, both public vectors and both scores. The author's intended classification and the independent reading agreed on all 18 reports: **7 pass, 9 behavior mismatch, 2 insufficient evidence**. The letters are report IDs; fit symbols in the deck are local to its lookup table.

| Report | Verdict | First decisive evidence | Rule or detector |
| --- | --- | --- | --- |
| A | Behavior mismatch | Fold 1 scaler read `caebd`, not `cae`; mean 4 instead of 2. Fold 2 leaked too. | `FitIsolation` |
| B | Pass | At 800, P/R with `db`, W in input order, score 1,254,528. | Both fits, batches and scatter |
| C | Behavior mismatch | First requested ID `d`, first returned ID `b`. | `BatchOrder` |
| D | Behavior mismatch | First public ID `b`, expected `c`. Batches were appended. | `RowIdentity` |
| E | Behavior mismatch | Fold 2 retained mean 7 instead of 403 and variance 1 instead of 157609. | `FitIsolation` |
| F | Pass | Baseline P/Q with `db`, V in input order and score 0. | Reversed request |
| G | Behavior mismatch | Fold-1 score 1,260,880 instead of 1,254,528. | `RowIdentity` score clause |
| H | Pass | Baseline P/Q with `bd`, V, score 0. | Baseline |
| I | Pass | At 800, P/R with `bd`, W, score 1,254,528. | Changed holdout |
| J | Behavior mismatch | Public `b` attributed to fold 2, expected fold 1. | `RowIdentity` fold clause |
| K | Insufficient evidence | No fold-1 fit. A correct vector cannot establish which rows were read. | Report completeness, outside TLC |
| L | Insufficient evidence | Revision 0 does not answer revision 1. | Report identity, outside TLC |
| M | Pass | `bb` repeats `b` and omits `d`. Split rejected before fitting. | `FailureBoundary` |
| N | Pass | `b` belongs to both train and test. Split rejected before fitting. | Priory complement rule |
| O | Pass | Fold 2 may finish internally. Width failed before fold-1 transformation, with no publication. | Permitted interleaving |
| P | Behavior mismatch | Transformed `b` before validating width. Returning the right error later is insufficient. | Event order; internal arithmetic is not visible as a separate TLC state |
| Q | Behavior mismatch | Accepted `bb` and began fitting before reporting the split error. | `FailureBoundary` |
| R | Behavior mismatch | Published an empty vector **and score 0** after the error. Required neither. | No public result on failure |

## What this establishes

The manual exercise discriminates leakage despite zero loss, stale fits, order, score and provenance faults, late rejection, publication on error and missing evidence. No prior packet verdict exists. For the distinct [bounded model](../Pipeline.tla), the baseline and the all-row `FitScaler` mutation are the [reproducible comparison](../README.md#replaying-the-specifications): the baseline explored 156 distinct states without error; the mutation violated `FitIsolation`. This mutation is an early state witness, **not** a simulated execution of the perfect-scoring faulty OLS report. The model cannot by itself certify the report format, hidden arithmetic order or floating-point behavior.

The independent reader found two limits that a future grader must not inherit silently:

1. The deck shares a value lookup between batches and public output. It cannot express a batch with corrupted values and a later independently correct scatter. Preserve observations at both boundaries independently in any executable evidence format.
2. Independently sorting predictions and targets before scoring happens to pass both feature choices. A separate, out-of-bounds discriminator would set `X[d] = −2` with the same target. Fold 1 predicts `b:13,d:−3`; the ID-aligned MSE is 200, while independent sorting gives 136. This is a proposed future case, **not** a seventeenth input or a checked claim in revision 1.

**Disposition:** manual Q1 rehearsal complete. Recommend the packet structure for FAC-04 subject to maintainer review. The maintainer decides whether to adopt the two extensions in a new revision before an executable evaluator. Do not infer F1 completion, S0 admission, an upstream run, formal refinement, Rust correctness or release approval. No implementation assignment follows from this record.
