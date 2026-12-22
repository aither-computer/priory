# VI-REPLAY-001 · What is replayed and what is scaled?

Revision 1 · F1 / Q3 · decision owner: maintainer. [Pyro release record](../QualificationReferences.md#q3) · [example](https://priory.land/examples/replay-a-guide/) · [limits](../Charter.md#fac-04-manual-limits). Use the [Q2 model](../BY-POSTERIOR-001/README.md), not its grading. Grade [reports](reports.md) before [review](review.md).

## Contract

Latent `mu` has a standard Normal prior. Observations `1,3` have independent unit Gaussian noise given `mu`. The guide is Normal with mean `m=0` and standard deviation `σ=2^k`, `k=0 or 1`. For each equally weighted base value `e=−1,+1` register `mu` once at `z=m+σe`. Replay that guide value by **identity**, not resampling, in three fresh model traces: full data, first singleton, second singleton. Each trace registers `mu` once, conditions on the original values at their original IDs and validates scalar event shape before scoring. Scale only the likelihood by `2/batch size`.

Report each doubled negative ELBO particle as `(p,l,dm,ds)`. The objective is `p + l ln(2) = z² + weight Σ(z−y)² − e² − 2s` up to common Normal constants, `s=ln σ`. Differentiate the whole reparameterized expression at fixed `e` with respect to `m,s`, **not** `k`. Also report gradients of the ordinary negative ELBO averaged over the two full-data particles (undo doubling). Compare integers and rational values exactly; singleton averages alone are insufficient. This pair integrates only the specified quadratic moments.

Invalid inputs inject a second `mu` registration in the first guide or first model, or give the first guide a one-element vector event. Stop on the duplicate within its trace (`DuplicateGuide` or `DuplicateModel`) or on scalar validation (`EventMismatch`), without scoring. Name equality across guide and model is required. Validation is explicitly enabled; these error categories are Priory’s, not literal Pyro exceptions.

Check revision and completeness first (insufficient evidence). Then check trace, rejection timing, each particle in event order and final derivatives. Any violated observable is a behavior mismatch; otherwise pass. No Python execution.

## Boundaries

[Effects.tla](../Effects.tla) and [config](../Effects.cfg) also consider other means. Replace `prior == Square(z)` by `prior == w * Square(z)` in `Particle` only: expect `EachLoss` or `PlateAverage`. Generate both scales and signs, compare each row against its own unrolled loss and each singleton pair against full data. Shrink a scaling failure to a nonzero latent and both singleton IDs. Require Lean proofs of trace uniqueness, scale placement and the two-moment identity, plus Anneal verification of site lookup, checked shape and error order. Weak fairness covers the finite protocol, not convergence. General plates, non-reparameterized guides, floating-point kernels and validation-disabled replay are excluded.

**Execution boundary, not a change to grading.** F1 is arithmetic on paper. For a future fixed symbolic replay target `core` on 32- and 64-bit CPUs. Borrow immutable observations and base values. The caller supplies separate guide storage, model scratch and result buffers. A guide entry must outlive its three replays; reuse scratch only after recording each independent model trace. No heap, host services, random generator or tensor engine required by this fixed case. General autodiff has no such claim. Hold six model traces and both signs fixed per scale, separate guide construction from replay and gradient cost, and count trace memory. No backend or runtime result.
