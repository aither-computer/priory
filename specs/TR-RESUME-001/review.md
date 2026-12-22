# TR-RESUME-001 · revision 1 · grading record

Separate AI reader with only the [contract](README.md) and [reports](reports.md). `L(w)=(2w−1)²/2` gives `g=2(2w−1)`. Step 1: loss .5, gradient and velocity −2, weight .2, validation .18. Step 2: gradient −1.2, velocity `−2/2−1.2=−2.2`, weight `.2+.22=.42`, validation .0128. The complete history is `[.18,.0128]`. Neither validation increments step.

| ID | Verdict | First diagnostic |
| --- | --- | --- |
| A | Behavior mismatch | Restore reports zero velocity instead of −2, before the .32 outcome. |
| B | Pass | Weights rejected without changing fresh state. |
| C | Behavior mismatch | Extra validation where the second training batch belongs. |
| D | Pass | Uninterrupted trace and final tuple agree. |
| E | Behavior mismatch | No first validation in restored history. |
| F | Behavior mismatch | Rejection exposed step 1 and weight .2 rather than fresh state. |
| G | Pass | Full checkpoint, restore and remaining events agree. |
| H | Behavior mismatch | Validation at step 3, expected 2. |
| I | Insufficient evidence | Missing restore state. |
| J | Insufficient evidence | Stale revision. |
| K | Behavior mismatch | Velocity already lost at save. |
| L | Behavior mismatch | Second gradient −2, expected −1.2. |

Handoff: maintainer F1 decision pending. These exact decimals do not establish framework behavior, file integrity, floating-point agreement, performance or memory limits. See the separate [bounded check](../README.md#manual-qualification).
