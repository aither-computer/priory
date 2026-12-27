# CL-PIPELINE-001 · revision 2 addendum · grading record

A separate AI reader graded the [five rows](revision-2.md) from the contract and reports alone. No human decision or execution. The original deck and its evidence remain locked.

The standardized fits reduce to `1 + 2x` and `16 − x/2`. Thus `db = (−3,13)` and `eca = (14,16,15)`; scatter gives `(16,15,14,13,−3)`. Match by ID: `(400 + 0)/2 = 200`. Independent sorting gives `(256 + 16)/2 = 136`.

| ID | Verdict | First diagnostic |
| --- | --- | --- |
| A | Behavior mismatch | MSE 136, expected 200. Consistent with rank alignment, not evidence of its cause. |
| B | Behavior mismatch | First `db` prediction for `d` is 13, expected −3, despite correct scatter. |
| C | Pass | Both independent batches, scatter and score agree. |
| D | Insufficient evidence | No `db` observation. Do not reconstruct it from the public vector. |
| E | Behavior mismatch | Public `b` at position four is −3, expected 13. |

Recommend independent batch and scatter fields and this inverted-rank witness for the future grader. Maintainer disposition pending. No floating-point, timing, generator or TLC result for the extension.
