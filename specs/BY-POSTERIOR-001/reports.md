# BY-POSTERIOR-001 · revision 1 · candidate reports

Synthetic observations. Each row is independent. Analytic fields are gradients `(0,2)`, posterior `(mean,variance)`, predictive `(mean,variance,covariance)` in that order.

| ID | Gradients | Posterior | Predictive |
| --- | --- | --- | --- |
| A | 4,−2 | 4/3,1/3 | 4/3,4/3,0 |
| B | 4,−2 | 4/3,1/3 | 4/3,4/3,1/3 |
| C | 4,−2 | 4/3,1/3 | 4/3,1/3,1/3 |
| D | 4,0 | 4/3,1/3 | 4/3,4/3,1/3 |
| E | 4,−2 | 4/3,1/3 | 4/3,4/3,absent |

Trace shorthand: `T` reports warmup raw 0 in each chain and retained `(chain,draw,raw,3*mu)` of `(0,0,1,1),(0,1,2,5),(1,0,1,5),(1,1,2,1)`. `P` accepts the ordinary request, consumes the given tape once, reports each source twice in order `01,02,11,12` (digits are chain and raw), and pairs `(4,−2),(2,2),(8,8),(−2,4)`. Overrides replace only the named field.

| ID | Input | Observations |
| --- | --- | --- |
| F | ordinary | T; P except pair one `(4,4)` |
| G | ordinary | T except first retained raw index 0; P |
| H | ordinary | T; P |
| I | ordinary | T; P except second row of pair one has source `12` |
| J | conflict | T; rejected, no noise consumed, no pairs |
| K | conflict | T; consumed first residual pair, rejected with no output |
| L | ordinary | revision 0; T; P |
