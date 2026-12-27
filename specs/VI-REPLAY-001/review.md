# VI-REPLAY-001 · revision 1 · grading record

A separate AI reader received only the [contract](README.md) and [reports](reports.md). With `T = weight Σy`, `Q = weight Σy²`, the full/first/second pairs `(T,Q)` are `(4,10),(2,2),(6,18)`. At the specified zero mean the independent expansion is `(3z² − 2Tz + Q − 1, −2k, 6z − 2T, z(6z − 2T) − 2)`. Full gradients summed across signs and divided by four give `(−4,3σ²−1)`. The reader checked each singleton, not just the averages.

| ID | Verdict | First diagnostic |
| --- | --- | --- |
| A | Behavior mismatch | First singleton at −1: 32, expected 8 despite unchanged average. |
| B | Pass | V: all six tuples and mean `(−4,11)` agree. |
| C | Behavior mismatch | First full trace resampled instead of reusing the site. |
| D | Behavior mismatch | First singleton at −1: 9, expected 8. |
| E | Behavior mismatch | First full log coefficient 0, expected −2. |
| F | Pass | U: all six tuples and mean `(−4,2)` agree. |
| G | Behavior mismatch | First full scale derivative 14, expected 12. |
| H | Pass | Second guide registration rejected before scoring. |
| I | Pass | Second model registration rejected before scoring. |
| J | Pass | Shape rejected during validation. |
| K | Behavior mismatch | Scored before rejection. |
| L | Insufficient evidence | Last singleton absent. |
| M | Insufficient evidence | Wrong revision. |

Handoff: maintainer F1 decision pending. Identity is reported, not instrumented. This checks neither Pyro execution nor a general gradient engine, convergence, runtime or memory. See the separate [bounded check](../README.md#manual-qualification).
