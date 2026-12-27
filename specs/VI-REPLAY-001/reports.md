# VI-REPLAY-001 · revision 1 · candidate reports

Independent synthetic reports. A row naming `U` or `V` reports the specified scalar registration, identity replay with no extra draw, original observations in full/first/second order for each sign, then these tuples and ordinary mean gradients. Overrides change only the named observations. Invalid cases use `k=0` and stop at the stated event; all earlier actions follow the contract.

| Trace | e | Full | First | Second | Mean gradients after both signs |
| --- | --- | --- | --- | --- | --- |
| U, k=0 | −1 | (20,0,−14,12) | (8,0,−10,8) | (32,0,−18,16) | |
| U, k=0 | +1 | (4,0,−2,−4) | (0,0,2,0) | (8,0,−6,−8) | (−4,2) |
| V, k=1 | −1 | (37,−2,−20,38) | (21,−2,−16,30) | (53,−2,−24,46) | |
| V, k=1 | +1 | (5,−2,4,6) | (5,−2,8,14) | (5,−2,0,−2) | (−4,11) |

| ID | Observations |
| --- | --- |
| A | U, swapped first and second score tuples for `−1` |
| B | V |
| C | U, first full model sampled a new value `−1` instead of replaying |
| D | U, add 1 to each singleton `p` |
| E | V, all `l=0` |
| F | U |
| G | U, add 2 to each `ds`, report mean `(−4,3)` |
| H | Duplicate guide: `DuplicateGuide` at second registration, no scores |
| I | Duplicate model: `DuplicateModel` at second registration, no scores |
| J | Vector guide: `EventMismatch` at validation, no scores |
| K | Vector guide: scored first full particle then returned `EventMismatch` |
| L | U, last singleton tuple absent |
| M | V, revision 0 |
