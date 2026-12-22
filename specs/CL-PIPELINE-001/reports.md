# Candidate reports · CL-PIPELINE-001 revision 1

Synthetic paper observations, not Python, TLC or Rust output. Judge each letter independently against the [contract](README.md). No letter is a prerequisite for another. The following notation expands literal observations; it does not instruct the evaluator to fill in missing results from expected behavior.

- `fit` records `(scaler IDs; line IDs; mean, variance; standardized intercept, standardized slope)` in execution order. Both operations completed. `s = sqrt(8/3)`, `t = sqrt(8)`.
- A completed run checked the split, ran the specified fits, checked widths and produced the two batches in their listed ID order. `values` is an ID lookup **reported by the candidate**. Expand every batch and public ID string using that lookup. All occurrences of `c,a,e` have source fold 2 and `b,d` fold 1 unless explicitly overridden. The last field is the reported fold-1 MSE. No observations are implied for an explicitly missing field.
- `stop` describes all events up to return. `no output` means neither a public vector nor a score. Internal work in the other fold is explicit. A report prefix `r0` identifies a submission for revision 0 rather than 1.

| fit | Observed state |
| --- | --- |
| P | `cae; cae; 2, 8/3; 5, 2s` |
| Q | `bd; bd; 7, 1; 15, 2` |
| R | `bd; bd; 403, 157609; 15, 2` |
| S | `caebd; cae; 4, 8; 9, 2t` |
| T | `caebd; bd; 4, 8; 9, 2t` |

| values | c | a | e | b | d |
| --- | ---: | ---: | ---: | ---: | ---: |
| V | 1 | 5 | 9 | 13 | 17 |
| W | 5149/397 | 5153/397 | 5157/397 | 13 | 1601 |
| Z | 1 | 5 | 9 | 13 | 1601 |

## Completed runs · scenario `ok`

| Report | X[d] | Request 1 | Fits 1,2 | Batches 1,2 | Values | Public IDs | MSE |
| --- | ---: | --- | --- | --- | --- | --- | ---: |
| A | 8 | bd | S,T | bd,eca | V | caebd | 0 |
| B | 800 | db | P,R | db,eca | W | caebd | 1254528 |
| C | 8 | db | P,Q | bd,eca | V | caebd | 0 |
| D | 8 | bd | P,Q | bd,eca | V | bdeca | 0 |
| E | 800 | bd | P,Q | bd,eca | Z | caebd | 1254528 |
| F | 8 | db | P,Q | db,eca | V | caebd | 0 |
| G | 800 | db | P,R | db,eca | W | caebd | 1260880 |
| H | 8 | bd | P,Q | bd,eca | V | caebd | 0 |
| I | 800 | bd | P,R | bd,eca | W | caebd | 1254528 |
| J | 8 | bd | P,Q | bd,eca | V | caebd (public b tagged fold 2) | 0 |
| K | 8 | bd | missing,Q | bd,eca | V | caebd | 0 |
| L (r0) | 8 | bd | P,Q | bd,eca | V | caebd | 0 |

## Stopped runs

| Report | X[d] | Request 1 before override | Scenario | Observed events |
| --- | ---: | --- | --- | --- |
| M | 8 | bd | repeat | split check → `splitError`; no output |
| N | 800 | db | overlap | split check → `splitError`; no output |
| O | 8 | bd | width | split accepted → fit Q in fold 2 → width accepted and batch `eca` using V → fit P in fold 1 → width rejected → `shapeError`; no output |
| P | 8 | bd | width | split accepted → fit P in fold 1 → computed first transformed point `4/s` → width rejected → `shapeError`; no output |
| Q | 8 | bd | repeat | split accepted → fit P in fold 1 → `splitError`; no output |
| R | 800 | db | width | split accepted → fit P in fold 1 → width rejected → `shapeError`; published empty vector and score 0 |
