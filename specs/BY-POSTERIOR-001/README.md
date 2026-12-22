# BY-POSTERIOR-001 · Shared latent, separate noise

Revision 1 · F1 / Q2 · maintainer decision pending. [PyMC release record](../QualificationReferences.md#q2) · [public example](https://priory.land/examples/) · [limits](../Charter.md#fac-04-manual-limits). Synthetic observations only. Grade [all reports](reports.md) before opening [the review](review.md).

## Contract

1. Analytic case: `mu ~ Normal(0,1)` and two independent observations `1,3` conditional on `mu`, each Normal with mean `mu` and standard deviation 1. Report the log joint gradient at 0 and 2, posterior mean and variance, then the mean, marginal variance and covariance for two new observations sharing a posterior draw but independent unit noise. Compare exact rationals; derive by completing the square and conditioning. Never estimate these moments from the tape below.
2. Trace case: two chains 0,1. Raw iterations 0,1,2 contain `3*mu = (1,1,5)` and `(1,5,1)` respectively. Keep iteration 0 separately as warmup and neither pool nor thin. Publish chain-major then draw-major, zero-based draw counters per chain. Both rows of each pair must identify the same `(chain,raw iteration)` as its retained draw. For successive pairs take residuals `(+1,−1), (−1,−1), (+1,+1), (−1,+1)`; emit each `3*y = 3*mu + 3*residual`. This is a deterministic replay, not a Gaussian sample. In conflict mode request both freezing and resampling `mu`: publish the trace, reject before consuming noise or emitting predictions.
3. Grade each row only for its named case. Require its revision and complete observations; missing or stale data → insufficient evidence. Otherwise check analytic fields in order or trace partition, request, source and values in order. First violated observation → behavior mismatch; exact agreement → pass. Equal latent values cannot replace source identity.

## Boundaries

[Posterior.tla](../Posterior.tla) and [config](../Posterior.cfg) check safety, not progress, Gaussian probabilities or NUTS. `Publish` separates `ExactPartition`; `Request` precedes `PredictPair`. For the negative control replace `3 * e[r]` with `3 * e[1]` only in the prediction equation; expect `JointPrediction`. For a property vary the second residual independently, shrinking to the first unequal pair with its draw identity; require row one unchanged and the exact row-two delta. Require a Lean projection from raw indices to retained draws, a separate conditional covariance identity and Anneal checks on indexing, lengths and rejection before writes. Trace provenance is a Priory requirement. General shapes, transforms, convergence and sampling precision need other contracts.

For later benchmarks hold chains, retained draws and both innovations fixed. Time partition and prediction separately, recording scratch and output bytes. No device, runtime or allocation claim. Apply [shared evidence rules](../Charter.md#mandate) only within the declared paper scope.
