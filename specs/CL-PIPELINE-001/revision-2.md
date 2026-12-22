# CL-PIPELINE-001 · revision 2 addendum

F1 paper proposal, awaiting maintainer acceptance. Preserve [revision 1](README.md), its reports and all original verdicts. This separate exercise addresses the two gaps in its [review](review.md#what-this-establishes). Inherit the release, limits, property and proof boundaries. **Do not** expand Pipeline.cfg or claim model coverage of this case.

## Contract

Grade the `ok` path with original IDs `caebd`, features `0,2,4,6,−2` and targets `1,5,9,13,17`. Train independently on `cae` and `bd`, with population standardization and unweighted least squares with intercept. Request `db` then `eca`; publish in original order. Require each batch independently of the scatter, with fold 1 producing `db` and fold 2 `eca`. Score only fold 1 by ID, not by rank. Exact arithmetic. Check fits, batches, scatter, then MSE. Missing observations are insufficient evidence; wrong values are behavior mismatches. A later correct observation cannot repair an earlier error.

## Candidate reports

All rows report the specified training IDs. Common fitted tuples `(mean, variance, standardized intercept, standardized slope)` are `(2,8/3,5,2√(8/3))` and `(2,16,15,−2)`. Batch and public vector orders and source folds are as specified; the three vectors are separately observed, not aliases.

| ID | db | eca | caebd | MSE |
| --- | --- | --- | --- | ---: |
| A | −3,13 | 14,16,15 | 16,15,14,13,−3 | 136 |
| B | 13,−3 | 14,16,15 | 16,15,14,13,−3 | 200 |
| C | −3,13 | 14,16,15 | 16,15,14,13,−3 | 200 |
| D | absent | 14,16,15 | 16,15,14,13,−3 | 200 |
| E | −3,13 | 14,16,15 | 16,15,14,−3,13 | 200 |

For future generation preserve the inverted rank of held-out predictions and targets during shrinking. Replay the concrete case before any generated ones. Capture both observation boundaries independently without charging instrumentation to inference benchmarks. No executable evidence or changed numerical tolerance. Grade all five rows before opening [the grading record](revision-2-review.md).
