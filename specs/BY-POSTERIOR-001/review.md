# BY-POSTERIOR-001 · revision 1 · grading record

Separate AI reader, [contract](README.md) and [reports](reports.md) only. No key, upstream execution or human approval. Derivation: `−(3 mu² − 8 mu + 10)/2` gives derivative `4 − 3 mu` and posterior precision 3 centered on `4/3`. Independent residuals add 1 to each predictive variance, nothing to covariance. Both rows share posterior variance `1/3`. Discard raw index zero per chain; applying the tape to retained scaled latents `1,5,5,1` gives `(4,−2),(2,2),(8,8),(−2,4)` from `01,02,11,12`.

| ID | Verdict | First diagnostic |
| --- | --- | --- |
| A | Behavior mismatch | Covariance 0, not 1/3, despite correct marginals. |
| B | Pass | Gradients, latent and joint predictive moments agree. |
| C | Behavior mismatch | Future variance 1/3 omits unit noise. |
| D | Behavior mismatch | Gradient at 2 is −2, not 0. |
| E | Insufficient evidence | Missing covariance. |
| F | Behavior mismatch | First pair’s second row 4, expected −2. |
| G | Behavior mismatch | Raw 0 is warmup, not retained raw 1. |
| H | Pass | Partition, sources and tape replay agree. |
| I | Behavior mismatch | `12` instead of `01` despite matching latent value. |
| J | Pass | Trace published and conflict rejected before consumption. |
| K | Behavior mismatch | Consumed noise before rejection. |
| L | Insufficient evidence | Stale revision. |

No sampling, convergence, timing or memory verdict. A trace alone cannot establish independence. Hand off to the maintainer for F1 review; the [bounded check](../README.md#manual-qualification) is separate.
