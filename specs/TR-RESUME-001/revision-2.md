# TR-RESUME-001 · revision 2 addendum

F1 paper exercise for [#5](https://github.com/aither-computer/priory/issues/5). Inherit the [revision 1 contract](README.md), release, property, proof and resource limits. Preserve its twelve reports and verdicts. Its extra validation event does not exercise a second optimizer update. No change to `Training.tla` or its configuration.

## Contract

Use the full checkpoint path only. After restore, compare the complete, ordered suffix of training and validation events with the uninterrupted run, including their multiplicities. Each `U` records one applied update, not a log message. There must be exactly one update for the remaining batch. A correct final tuple cannot override an earlier extra update. Check completeness first: an unobserved suffix is insufficient evidence; a reported but incorrect sequence is a behavior mismatch. Compare exact decimals as in revision 1.

## Candidate reports

All rows report `B(1,.5,−2) U(1,−2,.2) V(1,.18)`, then save `(1,.2,−2,[.18])`, clear to `(0,0,0,[])` and restore the exact saved tuple. `B` below abbreviates `B(2,.18,−1.2)`, `U` abbreviates `U(2,−2.2,.42)`, `V` abbreviates `V(2,.0128)`. The suffix and final tuple are independent observations.

| ID | Suffix after restore | Final tuple |
| --- | --- | --- |
| A | B U V | `(2,.42,−2.2,[.18,.0128])` |
| B | not recorded | `(2,.42,−2.2,[.18,.0128])` |
| C | B U U V | `(2,.42,−2.2,[.18,.0128])` |

For a generated counterexample retain a complete checkpoint, one remaining batch and two update events. Do not deduplicate by step number or infer missing events from weights. Count event capture separately from optimizer timing. Grade all rows before opening the [grading record](revision-2-review.md).
