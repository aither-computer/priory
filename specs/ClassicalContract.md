# One fitted line, two consumers

[Design C](https://github.com/aither-computer/priory/issues/12#issuecomment-8108168996) · [Source review](ClassicalReview.md) · [S0](Coverage.md) · [P0](../PLAN.md#p0--one-complete-classical-path)

**Proposed contract, not an API or an admission decision.** A researcher wants out-of-fold predictions for every observation. A second consumer wants to use a fitted line, without carrying the training set or fitting another scaler. Both must see the same transformation, model and row identities. This design covers one dense real feature, one scalar response, an intercept, unit observation weights and ordinary complementary folds. It does not change [Q1](CL-PIPELINE-001/README.md) or its [addendum](CL-PIPELINE-001/revision-2.md) and makes no claim of a new TLC result, numerical guarantee or proof.

## What crosses each boundary

| Value | Promise | What it cannot imply |
| --- | --- | --- |
| Aligned table | A fixed ordered sequence of distinct opaque IDs, a feature schema and one finite `(x,y)` pair per ID. A physical row offset is not an ID. | Same lengths alone do not establish alignment. |
| Validated plan | Ordered, nonempty train and test views tied to **this** row universe and table revision. No sorting of user views. | A valid split does not imply that a model can fit it. |
| Training view | The only rows available to fitted preprocessing and the estimator, in the supplied order. No holdout or prior learned state. | A view is not a promise to allocate a copy. |
| Fitted predictor | One immutable result: input schema, population center and scale, standardized intercept and slope. Training identities belong to a separate fit record for audit. | Prediction requires neither training rows nor labels. No implicit full-data refit after cross-validation. |
| Prediction batch | One `(ID, prediction)` per request row in request order. An out-of-fold record additionally carries its source fold. | Sorting by value, completion order or ID is not scatter. |
| Squared-error summary | A named scope and `(sum of squared errors, count)` over matched identities. Divide once at finalization. | Two numbers alone cannot prove disjoint membership. |

The researcher supplies a table and plan, obtains a complete out-of-fold result in **original table order**, and chooses a score scope. A second consumer receives a selected, already-fitted predictor and schema-compatible rows with their own distinct IDs; it can predict new IDs without a plan. A request with two features is rejected before any transform even if the first feature alone would give a plausible answer. No public type names, solver, ownership mechanism or serialization format are fixed here.

## Rejection and publication

[Row alignment and publication](RowCommit.md) exercises a finite subset of these rules, including a rejection after both batches succeed. It does not establish atomicity for a Rust implementation.

Proposed precedence for a **single operation**, not a universal ordering across unrelated calls:

1. **Align.** Validate required widths, then lengths, then uniqueness and equality of the feature and target ID domains. Join targets by ID. Reject an empty training table. For this finite workflow reject missing or nonfinite values in table order, feature before response at the same row. Never silently drop rows or impute. Preserve the offending field and row ID or, when unavailable, input position.
2. **Validate the entire plan before dispatch.** Require at least two folds. In supplied fold order check nonempty train then test; check known IDs and multiplicity in the train list then test list; finally check complement. Across all tests require exactly one occurrence per table ID. A late bad fold permits **zero fits**, even if earlier folds were admissible. Do not reuse this rule for bootstrap, repeated, grouped or temporal splitting.
3. **Check estimator domain separately.** On an otherwise valid plan require at least two training observations per fold and two distinct feature values in each training view. Check all training counts before any rank checks; check rank in fold order. No fit is dispatched if either check fails. With an intercept a constant feature is rank deficient, not an instruction to fit an intercept-only model. A constant response is fine. A standalone fit applies the same training conditions without requiring a test view.
4. **Fit and predict privately.** Recompute every fitted quantity from the new view. For a prediction call on a fitted predictor, validate schema, nonempty request, distinct IDs and finite features before arithmetic. For out-of-fold prediction also require the prescribed test IDs and order. A malformed request injected *after* fit is not a split error. Other folds may have finished privately. For concurrent failures select the earliest failing fold by plan order, then that fold's first failing stage, not the fastest worker. Never publish a partial evaluation.
5. **Score by identity.** After choosing a scope, require a nonempty batch and exactly one finite label per predicted ID, no extras. Preserve the original batches and fold association independently of scatter. Reordering label rows cannot change the exact score. A separate failed score call cannot retract already returned predictions; an evaluation that promises a score publishes nothing until the score succeeds.

Construct a candidate before replacing the previous result. Rejected refit, prediction or evaluation leaves the previous fitted predictor, published outputs and any observable cached counts unchanged. A successful **replacement** must be observationally equivalent to a cold fit of the same data, regardless of prior fit. An incremental update would be a different operation. Discarding temporary work is allowed; retaining a partially updated fitted state is not. The existing [metric merge control](MergeCheck.tla) is not a proof for refitting.

**Small counterexamples.** With two IDs, the two folds `(train both, test none)` and `(train none, test both)` satisfy complement and exactly-once test coverage. Reject as a split, not as a solver failure. Two singleton complementary folds over the same two IDs are structurally valid but each has too few training rows. With four IDs and `x=(0,0,1,1)`, holding out each equal-valued pair in turn leaves both training views constant. Crossing the pairs instead can fit both. An invalid final split must outrank an earlier rank defect. To distinguish count-first from fold-first checking, use `x=(0,0,1)` and complementary training views `(first,second)` then `(third)`. Report the second fold’s count failure before the first fold’s rank failure. For failed refit, first fit `[10,14] → [21,29]`, then try `[5,5] → [1,2]`; after rejection the old predictor must still return `13` at `6` and retain its fit record. Repeat with a missing final response to exercise a different failure boundary.

## Why standardization cannot be tested by accuracy alone

For a training view of size `n`, write `μ = mean(x)`, `η = mean(y)`, `Q = Σ(x−μ)²`, `C = Σ(x−μ)(y−η)`, and `s = √(Q/n)`. In exact arithmetic, `Q > 0` is equivalent to two distinct feature values. The intercept column `1` and the centered column `z = (x−μ)/s` are orthogonal, with squared norm `n` each. Thus unweighted least squares has the unique standardized solution

```text
a = η                    b = C / (n s)
predict(u) = a + b (u−μ)/s = η + (C/Q)(u−μ).
```

This identity is a proof obligation over the reals, **not** a recommendation to form normal equations in floating point. Any fixed invertible affine rescaling of the feature spans the same family of lines when there is an intercept. A globally fitted scaler can therefore yield the right predictions for the wrong reason. Require the fitted moments and training projection as separate observations. Changing a held-out feature from `8` to `800` in Q1 must not change fold 1's `(μ, s²) = (2, 8/3)` or learned line. It can change the held-out prediction and the other fold's fit. This noninterference law compares admitted inputs; a malformed table may instead fail preflight.

**Numerical boundary.** Rank here is a mathematical condition on input values, not an arbitrary tolerance on a computed variance. Take distinct exactly representable binary64 features `2^52` and `2^52 + 1`: the exact mean is halfway between them and population variance is `1/4`. Rounding the mean first and summing squared deviations around it can give `1/2`. A positive-variance answer is not enough. Before a floating implementation, fix representability, accumulator widths, rounding and reduction policy, overflow/underflow behavior, a conditioning domain and justified per-observation error budgets. Distinguish a mathematical rank failure from inability to resolve a finite answer. Never map a nonfinite intermediate to success or silently change estimator. No floating threshold or guarantee is accepted here.

## Design E · a bounded numerical reference

[Proposal for review](https://github.com/aither-computer/priory/issues/12#issuecomment-8174538933), not a restriction on every future solver. Can a small fitted predictor reproduce the correctly rounded line **without rounding the fitted moments first**? Start with an exact grid that includes both Q1 inputs and the unequal folds below. It deliberately excludes many ordinary measurements, including binary64 `0.1`. It is a reference for one fit and its predictions, not a general floating-point policy, a score rule or a change to the locked decks.

### Domain and refusal order

Let `h = 2⁻¹⁰`. Interpret each finite binary64 value exactly. Admit `x = h X`, `y = h Y` and request `u = h U` for integer ticks of magnitude at most `2²⁴` (physical magnitude `16,384`). Both zeros mean tick zero. No snapping, clipping, or conversion to an integer before checking membership. The smallest positive subnormal and `h/2` are off-grid. `16,384 + h` is on-grid but outside the range.

Keep the validation order above, including the complete plan, all minimum counts and all mathematical rank checks on the **original** values. Then, before any fit, visit training views in plan order. In each, reject more than `65,536` training rows, then the first unsupported value in training order, feature before response. For each value check magnitude before grid membership. Report the reason, fold and, for a value, ID and field. Apply the same rule without a fold to a standalone fit. Thus `[2^52, 2^52 + 1]` fails magnitude, not rank; `[h/2, h/2]` fails rank. A valid constant response needs no special fit.

For prediction, after the existing request checks, validate **all** features in request order against the same range and grid before transforming any. A bad final row cannot expose a prefix. Preserve the prior fit on a rejected replacement.

### Exact observations, one rounding boundary

For training count `n`, let `A = ΣX`, `B = ΣY`, `D = n ΣX² − A²`, `H = n ΣXY − AB`. In exact integers `D = Σᵢ<ⱼ (Xᵢ − Xⱼ)²`; the corresponding sum of paired differences `(Xᵢ − Xⱼ)(Yᵢ − Yⱼ)` gives `H`. Hence `D > 0` throughout the admitted domain. Even one tick of separation counts. No conditioning cutoff or intercept-only fallback.

```text
μ = h A/n                 s² = h² D/n²           s = h √D/n
a = h B/n                 b = h H/(n √D)         z(u) = (n U − A)/√D
p(u) = h [B D + H (n U − A)] / (n D)
```

The exact tuple `(n, A, B, D, H)` suffices for all these observations without training rows. It is not a wire format. Compare each reported quantity with **one** round-to-nearest, ties-to-even binary64 conversion of its exact value, exact zero to positive zero. Require identical bits, not a common absolute epsilon. In particular `s` is not the square root of a previously rounded variance, and `p` is not computed from displayed coefficients. The rational formula cancels the roots, not the obligation to observe a training-only scaler. For a rounding oracle, bracket the exact value by adjacent representable numbers; compare with their exact midpoint, choosing the even low significand bit on equality. For a radical compare magnitudes by squaring nonnegative sides and restore the sign. Resolve exact representable values directly.

**Width obligation.** With the stated limits, `|A|, |B| ≤ 2⁴⁰`, sums of squares and absolute products are at most `2⁶⁴`, `D ≤ 2⁸⁰`, `|H| ≤ 2⁸¹`, and `|n U − A| ≤ 2⁴¹`. Thus the bracketed numerator has magnitude at most `2¹²⁰ + 2¹²²`, and the denominator after absorbing `h` is at most `2¹⁰⁶`. Widen **before** multiplication. Signed 128-bit integers suffice for these reductions and the rational prediction pair, not necessarily for midpoint tests or squaring. Exact reductions make the observations independent of traversal order, not the fit record or error order. Prove the bounds for all partial reductions, root comparisons, final conversion and captured operations separately. A nonzero prediction has magnitude at least `2⁻¹⁰⁶`; an in-domain overflow, flushed result or unresolved rounding is a failed implementation, not a license to reject hard rows.

### Distinguishing cases and future checks

- For `(x,y) = (0,0), (1,0), (2,2)`, `μ = 1`, `s² = 2/3`, `a = 2/3`, `b = √(2/3)`. At zero, `p = −1/3` rounds to `−0x1.5555555555555p−2`; rounding `a` before subtracting one gives `−0x1.5555555555556p−2`. A tolerance could hide the difference.
- Train on `(0,−16384)` and `(h,16384)`. `D = 1`, `s = h/2`, `a = 0`, `b = 16384`. At `u = 16384`, return `16384 × (2²⁵ − 1)` exactly. The **input** ceiling is not an output clamp.
- At `n = 65,536` take equal halves of `(−16384,16384)` and `(16384,−16384)`. `ΣX² = 2⁶⁴`, `D = 2⁸⁰`, `H = −D`, `p(u) = −u`. A 64-bit sum fails even though the output is small. One extra row fails the count limit. Replacing a good fit with an off-grid final response must not change predictions from the good fit.
- **E1, exact line.** Enumerate ordered triples of tick pairs from `{-1,0,1}²`. Separate constant-feature triples; for each other triple and each request tick in `{-1,0,1}`, compare the raw-sum formula to independently centered rational residuals and pairwise differences. Reverse the training order; require identical numeric observations. For larger generated cases shrink by removing rows and reducing tick magnitudes while preserving rank and the same discrepancy. Retain the original and smallest witness. **E2, rejection.** Vary one field at a time at the boundaries above; shrink toward the nearest offending value without changing the first diagnostic or observable old fit. Include the premature-rounding and narrow-sum controls before any new seeds.

Future proof work must connect these observations to the real minimizer, deterministic refusals and atomic publication, not just the arithmetic identities. Benchmark exact and alternative implementations only at equal output bits, including conversion costs, widely separated and adjacent ticks, and late refusal. Target linear work in supplied training and request rows and constant numeric storage per fit; measure wide arithmetic and scratch on 32-bit targets separately. No theorem, timing, score precision or general binary64 fit is claimed.

## Design F · measurements outside the grid

[Reference proposal](https://github.com/aither-computer/priory/issues/12#issuecomment-8176241814). A feature read as binary64 `0.1` is neither exactly one tenth nor an E tick. Fit the value that was supplied, without snapping it to either. F extends the **input** domain, not the range of a binary64 output. Keep E independently reproducible. Neither proposal specifies score arithmetic or requires a particular production solver.

### Same line, different unit

Keep alignment, split, minimum count, exact rank, the 65,536-row training limit per fit, and request validation. Reject nonfinite inputs as before. Replace only E's magnitude and grid restrictions with admission of every finite binary64 bit pattern, including subnormals. Do not apply the training limit to prediction values or request length. Interpret both input zeros as mathematical zero.

Set `q = 2⁻¹⁰⁷⁴`, the smallest positive binary64 value. For sign bit `sᵢ`, biased exponent `e` and 52-bit fraction field `f`, the signed integer tick is

```text
X = (−1)^sᵢ × f                         if e = 0
X = (−1)^sᵢ × (2^52 + f) × 2^(e−1)     if 1 ≤ e ≤ 2046.
```

Decode `Y` and `U` likewise. This is a bit interpretation, **not** floating division by `q`. Use E's exact formulas with `h` replaced by `q`. In particular, `D > 0` is decided before rounding. The exact fitted state, not a tuple of displayed binary64 moments, defines prediction. On E inputs every tick grows by `k = 2¹⁰⁶⁴`; `A,B` grow by `k`, `D,H` by `k²`, and the unit shrinks by `k`. Substitution leaves all seven exact observations unchanged. Require bitwise agreement on the common domain.

### When an observation does not fit

Round once per observation, nearest with ties to even. Use gradual underflow. Exact zero gives `+0`; a nonzero value rounding to zero retains its sign. At the midpoint between zero and `q` choose zero. A positive exact scale can therefore **display** as zero. Never divide by that display value, substitute unit scale or reclassify the fit as singular.

Let `M = 2^1024 − 2^971` be the largest finite value and `T = M + 2^970` the midpoint to the next unbounded-exponent value. If the exact magnitude is at least `T`, reject with numerical overflow, including at equality. In `(M,T)` round to signed `M`. Compare exact magnitudes to the thresholds, not to a floating representation of `T`. For a root, square the nonnegative threshold and compare rational squares. An overflowing intermediate in a particular algorithm is not evidence that the required observation overflows.

F requires finite reports for `μ, s², s, a, b` in that order, then for each request row in order `z(u)` before `p(u)`. After structural validation, report the first overflow with its stage, quantity and applicable row and fold. Preserve plan-order selection across folds and the existing all-or-nothing publication rule. A finite prediction cannot excuse an unreportable transform. This is a deliberate cost of making preprocessing observable; a prediction-only contract would be a separate decision.

| Training pairs or boundary | Required discriminator |
| --- | --- |
| `(0,0), (q,−q)`; request `0,q` | `D = 1`. Exact `μ = s = q/2`, `s² = q²/4`, `a = b = −q/2`. Display `+0,+0,+0,−0,−0` in fit order. Exact transforms `−1,1`; predictions `+0,−q`. Flushing input subnormals incorrectly rejects the fit. |
| Same features, both responses zero; request `0,1` | The second transform `2/q − 1` overflows although the line is zero. No first-row output. |
| `(−M,0), (M,0)` | `s = M` is finite but `s² = M²` overflows. Reject the fit at variance; retain the previous fit. |
| `(0,M − 2^971), (2,M)`; request `3` | `z = 2`, `p = T` exactly. Reject at prediction, not at the finite fitted intercept halfway between the two responses. |
| `x = 2^52, 2^52 + 1`, `y = 0,1` | E refuses magnitude. F displays center `2^52` but exact variance `1/4`; predicting at both training inputs gives `0,1`. Using the displayed center changes both transforms. |

### Verification boundary

**BIN64-REP.** Check both signs of zero, `q`, the greatest subnormal, the least normal, binary64 `0.1`, `1` and `M` against independent integer ratios. Check both signs of `q/2`, `3q/2`, the midpoint across the normal boundary, `M + 2^969` and `T`. Distinguish the bits of positive and negative rounded zero.

**BIN64-AGREE.** Repeat E1 in both units. Compare exact tuples after rescaling and compare predictions to independently centered rational residuals. For off-grid pairs with distinct features use two-point interpolation as an independent oracle. Shrink failures toward adjacent values, retaining rank, sign and the first failing stage; retain original bits and the minimized witness.

**Cost and proof obligations.** Each tick has magnitude below `2^2098`. With `n ≤ 2^16`, sums `A,B` have magnitude below `2^2114`; sums of absolute products are below `2^4212`. Hence `D < 2^4228`, `|H| < 2^4229`, `|n U − A| < 2^2115`. The integer numerator `B D + H (n U − A)` has magnitude below `2^6345`, and `n D × 2^1074 < 2^5318`. These are bounds for the rational prediction pair, **not** for every rounding cross-product, scratch buffer or native instruction. Prove decoding, equivalence to the real minimizer, exact midpoint decisions and refusal ordering separately. Compare time, peak scratch and retained predictor bytes at identical result bits and errors, including widely separated exponents and late overflow. A wide reference calculation is not a requirement to ship a big-integer dependency or a heap on an inference target.

## A new worked example: unequal folds, imperfect predictions

This is **not** another Q1 grade. Use IDs `p q r s t`, features `0 1 2 3 4`, responses `0 0 2 3 5` in that order. The first training triple is not collinear. An oracle that interpolates just its endpoints will fail.

| Train → request | Training `(μ, s²)` | Raw line at `u` | Batch in request order | Squared-error sum / count |
| --- | --- | --- | --- | --- |
| `pqr → ts` | `(1, 2/3)` | `u − 1/3` | `(11/3, 8/3)` | `(17/9, 2)` |
| `st → rpq` | `(7/2, 1/4)` | `2u − 3` | `(1, −3, −1)` | `(11, 3)` |

Scatter to `p q r s t`: predictions `−3, −1, 1, 8/3, 11/3`, folds `2, 2, 2, 1, 1`. The **per-row out-of-fold MSE** is `(17/9 + 11)/5 = 116/45`. The **equal-fold mean of MSEs** is `(17/18 + 11/3)/2 = 83/36`. Both answer reasonable but different questions. Require the name and scope; do not average means when aggregating rows. For the independent ID-versus-rank discriminator keep [the inverted-pair witness](ClassicalReview.md#c2c3--isolate-fitted-state-and-preserve-row-identity): MSE `200`, not `136`. Q1 still scores only its first fold.

## Design G · score the predictions the caller received

[Proposal for review](https://github.com/aither-computer/priory/issues/12#issuecomment-8187236857). Saving a binary64 prediction batch and scoring it later against the same labels must give the same result bits as scoring inside the evaluation. Use **reported** `p` and supplied `y`, not the exact line before F's final rounding. For example, if the line gives `1/3` and the label equals the nearest binary64 value to `1/3`, the loss is zero. Scoring the hidden rational instead gives a positive loss. This distinction does not revise the exact paper answers above or in Q1.

### Identity and transactional merge

Fix an evaluation revision, prediction and label versions, metric, score scope, expected row IDs and, where applicable, the mapping from ID to fold. Distinguish a selected fold, pooled rows, and equal weight per fold. Choose before reducing. For this proposal each scored ID occurs once. Repeated CV, weights, distributed delivery and importing unauthenticated summaries are outside the claim.

1. Require a nonempty scoring domain, at most `2^64 − 1` rows and nonempty selected folds. Validate prediction and label membership separately, predictions first: check lengths, then scan in supplied order for unknown and repeated IDs and incorrect fold tags. Equal lengths alone do not establish a bijection. Join by ID. In prediction order reject nonfinite predictions then labels **within each pair** before any loss arithmetic. A permuted valid label list cannot change the score.
2. A shard is a verified subset of that joined domain, not a new scoring request. Keep its membership with its exact statistics. For a merge check scope and revision first, then membership and fold assignment, overlap with accumulated IDs, and checked count capacity before committing. A different shard name does not make a duplicate row new. A valid empty contribution is an identity; it cannot make an empty result scoreable.
3. Merge by disjoint union and exact addition, retaining per-fold statistics for equal-fold scoring. Reject the whole update on any error; preserve membership, totals, counts and any cached observations. Invalidate a cached result on a successful nonempty update. Finalization is read-only: require complete coverage before division or overflow checks. A failed score cannot publish a partial evaluation or mutate a previously returned batch.

This is a law for summaries derived from validated rows. For a trusted in-process reduction, disjoint ranges of a frozen bijection can witness membership. For arbitrary shards, counts and a digest alone are not a proof of disjointness or of correct arithmetic.

### Exact reductions, one final rounding

Use F's `q` and integer decoding for both binary64 fields. For each matched pair let `P = p/q`, `Y = y/q` be exact signed ticks. Accumulate the nonnegative integer `L = Σ(P − Y)²` and count `n`. Do not round the subtraction, square, shard total or fold mean to binary64. Preserve the exact sum as `q² L`, not a mandatory floating-point SSE field.

| Requested observation | Exact value before conversion |
| --- | --- |
| MSE of the declared rows, including a single fold | `q² L / n` |
| Equal-fold MSE for `K` selected folds | `q² (Σⱼ Lⱼ / nⱼ) / K` |
| Separate global binary accuracy control | `(tp + tn) / (tp + tn + fp + fn)` |

The accuracy control takes integer classes `0,1` on both sides, not probability thresholds. Apply the same identity and merge laws with four exact nonnegative counts. Retain the individual counts: at `2^54` rows one mistake and no mistakes can both report accuracy `1` after rounding. The [binary model](Metrics.tla) and [atomic merge example](MergeCheck.tla) do not prove the new membership or precision laws.

Round only the requested final ratio using F's nearest-even, gradual-underflow and overflow boundaries. A zero score is `+0`. Reject a requested score at or above `T`; do not reject an unrequested shard or fold just because its separate score would overflow. Equal-fold scoring requires the original fold denominators, not the number of shards. If both scores are requested, check pooled rows first, equal folds second, and publish together or not at all.

**Cost boundary.** Each tick difference has magnitude below `2^2099`. With the stated count cap `L < 2^4262`; the pooled denominator `n × 2^2148` is below `2^2212`. These are mathematical bounds, not a requirement to allocate that width per row. They do not bound the extra work of combining unlike fold denominators. For example, with `d = lcm(n₁,…,nₖ)` use `Σⱼ Lⱼ (d/nⱼ)` over `K d × 2^2148`. Prove the needed widths separately; `d ≤ ∏ⱼ nⱼ ≤ 2^n` is only a loose ceiling. Measure exact reduction, membership checks, peak scratch, and final conversion separately at identical bits and error behavior. Compare many uneven folds to the pooled case. A fixed-size pooled statistic does not imply constant memory for arbitrary membership or equal-fold finalization.

### Distinguishing cases and proof obligations

- For the unequal folds above, both `8/3` and `11/3` round down by `δ = 1/(3 × 2^51)`. The first fold's exact SSE on reported values increases by `Δ = (10/3)δ + 2δ²`. Start from `116/45 + Δ/5` for pooled rows and `83/36 + Δ/4` for equal folds **before** final rounding. The exact paper line and the delivered batch are different oracles.
- A single pair `(1, 2⁻⁵⁴)` gives `1 − 2⁻⁵³` after squaring the exact difference and rounding. Rounding the subtraction first gives `1`. With residuals `(2^512, 0)` the first square exceeds `M` but pooled MSE is `2^1023`; scoring the first row alone overflows. With `(2⁻⁵³⁷, 0)` the exact mean is `q/2`, rounding to `+0`. With `(2⁻⁵³⁷, 2⁻⁵³⁷, 0)` it rounds to `q`.
- **SCORE-JOIN.** Fix the five reported predictions and fold tags above. Permute labels alone in all `120` orders. Compare integer reductions against exact ratios of the supplied floats joined by ID. Preserve the inverted-pair control (`200`, not `136`). Duplicate an ID across shards while omitting another: even a correct total count cannot admit it.
- **SCORE-MERGE.** Assign each of the five IDs independently to one of three named shards, allowing empty shards. For every assignment and delivery permutation compare both binary parenthesizations to a direct joined reduction, including every fold count and sum. Compare to an independent mean of exact row losses, not to the same reducer run twice. Shrink a failure by removing rows while retaining the disputed scope, nonempty folds, and first discrepancy. For rejection retain the prior state and the offending delivery order. Prove disjoint-union associativity, cache preservation on error, checked widths and final rounding separately; arithmetic checks do not exercise a transaction or constitute a proof.

## Portable scoring contract H1

[Decision](https://github.com/aither-computer/priory/issues/12#issuecomment-8188545513) · [reference policy](../PLAN.md#rust-as-the-reference-mathematics-as-the-contract) · [model](ScoreMerge.tla) · [configuration](ScoreMerge.cfg) · [public vectors](ScoreMerge.tsv). H1 is a finite instance of G, not a change to its precision policy. Its inputs are already validated, single-revision batches. The evidence must travel without a Rust API, integer layout or chosen execution schedule.

### Observable operations

1. Join the reported predictions in order `1,2,3` with labels `(1,0), (2,2), (3,5)` supplied in any order. Fold 1 owns rows `1,2`, fold 2 owns `3`. A batch `1,4,2` gives losses `1,4,9`; `1,4,3` gives `1,4,4`. Start with no accepted IDs and two zero `(sum of squared errors, count)` pairs.
2. Offer three subsets in order. If **any** ID is already accepted, reply `overlap` and preserve the entire prior state, including contributions and any cached observations. Otherwise reply `ok`, adding exactly those IDs and their per-fold statistics. The empty subset changes nothing. A rejected call consumes one offer, not a row. The caller may continue. The abstract state is an observation for refinement, not a demand to export internal buffers.
3. Finalize once after the third reply. Missing IDs mean `coverage` with neither result. Otherwise return `ok` with the pooled and equal-fold values in that order, using G. No earlier publication. Preserve state in both cases. For `1,12,23`, the middle offer contributes **neither** ID. The last offer must still succeed. By contrast `1,12,-` supplies three row occurrences but covers only row 1.

A sequential fold and a parallel tree may compute the same disjoint sums differently. Preserve the specified offer order for deciding which calls commit. Force enough of a lazy result at each observation to expose required errors then, not when a later consumer forces the score. Grant no credit for an exception after publication. Compare outcomes at every boundary, not execution time or addresses. Prove checked representation, failure atomicity and progress for the actual implementation separately.

### Replaying ScoreMerge.tsv

H1 vectors are UTF-8, tab-separated with one header, LF lines and no quoting. The first field names the case. Commas separate predictions (exact decimal integers in row order), offers, replies and the two half ticks within their respective fields. **`label_order` concatenates single-digit IDs without separators**: `312` means labels for rows 3, 1, 2 in that order, not new targets. Each offer and `accepted` encode a set by increasing single digits, `-` for empty. `fold1_sse_n` and `fold2_sse_n` are literal pairs `sum/count` **without division**; `0/0` means no rows. The remaining fields after `final` are absent (`-`) on rejection. Otherwise compare the two exact ratios by cross multiplication with positive denominators.

- **Model observation:** `half_ticks` is the pair of nearest-even integers for twice each exact ratio. `23/4` lands between ticks 11 and 12; `13/4` between 6 and 7. Choose 12 and 6 respectively. In the second batch both scores display as 6 ticks despite unequal exact values.
- **Binary64 observation:** convert each exact ratio directly, never via the half ticks. The last two fields encode IEEE 754 bits as 16 hexadecimal digits, most significant first, without a host byte-order assumption. For `14/3`, the normalized significand is `14 × 2^50 / 3` before integer rounding. It rounds up. The other three ratios are dyadic. These fields exercise G, not the bounded TLC rounding operator.

For replay, compute a direct ID-to-loss table independently of the implementation. At every prefix, scan the accepted IDs to reconstruct each fold pair; check replies, exact state, final status and the chosen observation profile. Retain input order and the first divergence when shrinking. In addition to the six examples, cross both batches, all six label orders and all `8³` offer sequences. Preserve both tie directions and cases where a rejected overlap contains a new ID.

### Bounded checks and limits

Use the [pinned replay](README.md#replaying-the-specifications) with `check_tlc ScoreMerge` for the unmodified model. Require `AtomicOffers`, `ExactByID`, `Publication` and eventual `Returns` under weak fairness of `Next`. The membership oracle replays the offer prefix; independent fixed losses and hand-derived ratios check the reducer. The helper’s exit-12 mode is specific to Pipeline. For each ScoreMerge mutation require **exit 12 with the named invariant**:

| Single change | First distinguishing observation |
| --- | --- |
| In `Loss`, read `Labels[r].value` instead of `Labels[j].value` | `ExactByID`: a permuted label order changes an accepted row’s loss. |
| In `Offer`, replace `seen \cap s = {}` with `(s = {} \/ ~(s \subseteq seen))` | `AtomicOffers`: the empty offer still succeeds but a partial overlap admits new members. |
| In `Report`, change `low % 2 = 1` to `low % 2 = 0` | `Publication`: a midpoint goes to the odd tick. |

After the unmodified run passes, run this block from the repository root in the same site shell. Each control starts from the original source and removes its scratch directory on exit.

```sh
score_control() (
  set -eu
  printf '%s  %s\n' c953c663948041f6b198935952233aacc09bef81784c929acb26eae07bedc72c "$TLA_JAR" | sha256sum -c -
  work=$(mktemp -d)
  trap 'rm -rf -- "$work"' EXIT
  cp specs/ScoreMerge.cfg "$work/"
  sed "$2" specs/ScoreMerge.tla > "$work/ScoreMerge.tla"
  cd "$work"
  status=0
  timeout -k 1s 60s java -Djava.io.tmpdir="$PWD" -Xmx512m -cp "$TLA_JAR" tlc2.TLC \
    -workers 1 -seed 42 -fp 0 -config ScoreMerge.cfg ScoreMerge.tla > log 2>&1 || status=$?
  cat log
  test "$status" = 12
  grep -Fq "Invariant $1 is violated" log
)
(
  set -e
  score_control ExactByID 's/Labels\[j\]\.value/Labels[r].value/'
  score_control AtomicOffers 's#seen \\cap s = {}#(s = {} \\/ ~(s \\subseteq seen))#'
  score_control Publication 's/low % 2 = 1/low % 2 = 0/'
)
```

The finite model assumes valid labels and fixed folds. It does not model G’s structural and numeric validation, binary64 rounding, arbitrary merge trees, cache storage or concurrent execution. Those require separate evidence. Neither a finite replay nor Rust agreement establishes a proof for another language.

## Review and falsification plan

| Claim to prove | Independent check or mutation | Boundary still open |
| --- | --- | --- |
| Exact complementary multiplicities imply a bijection from test slots to input IDs; inverse scatter preserves source fold and value. | Enumerate below; duplicate a final training ID with test coverage unchanged. Compare batches before scatter. | [FoldPlan](FoldPlan.tla) covers a finite catalogue, not every length or new error priority. |
| Equal ordered training projections yield equal fits; a failed replacement preserves the last public state. | Vary the holdout and old fit independently; reset the old mean before rejecting a refit. | [Pipeline](Pipeline.tla) and [RefitScore](RefitScore.tla) do not establish general failure atomicity. |
| The standardized solution minimizes squared loss uniquely when `Q > 0`. | Check independent raw coefficients and both residual sums `Σe = Σxe = 0`; substitute endpoint interpolation. | Prove orthogonality, positive scale and uniqueness in Lean. Numerical bounds and solver refinement separate. |
| An ID bijection preserves exact `(sum,count)` under label permutation. Addition is valid over disjoint scopes. | Swap predictions but not IDs, omit a row, repeat a shard, or weight folds equally. | Prove membership, checked count/index arithmetic, no partial commit and order-independent exact sums; not bitwise floating associativity. |

**Finite checks for this proposal.** Reproduce with integer counts and exact fractions, not a package fit:

- Four IDs with features `(0,0,1,1)`. Assign each test ID to one of two named folds, listing each test view in table order. Independently enumerate each train sequence of length 0 through 4 over the four IDs with replacement (`341` sequences). Of `16 × 341² = 1,860,496` plans, `120` pass per-fold multiplicity, `72` also have no empty views, `24` have at least two training rows in each, and `16` pass both rank checks. Compare multiplicity against duplicate-free set complementation. This intentionally does **not** generate invalid test coverage or vary test order.
- Enumerate all ordered lists of 2, 3 or 4 pairs from `{-1,0,1}²`. Of `7,371`, `351` are singular. On the other `7,020`, solve the two-by-two raw normal equations with determinant `n Σx² − (Σx)²`. Check slope against `C/Q`, the intercept against `η − μ C/Q`, both residual sums and invariance under reversing the training order. These checks do not evaluate a square root or a machine solver. Hold the five predictions in `pqrst` order and permute **only** the `(ID, label)` records. Rebuild a lookup each time. The ID join gives `116/45` in all `120` cases. Positional pairing fails in `118` of them: for `rqpst` it gives `52/9`. Permuting the two zero labels alone cannot detect the mutation. These paper probes do not run a dispatcher, scatter implementation, refit or error selector.

**Source boundary.** Additional static reading at [scikit-learn development pin](https://github.com/scikit-learn/scikit-learn/tree/f8b5af7c3b8b4187b2f27417239a2cfda7e332d9/sklearn), paths relative to `sklearn/`. Not release 1.10.0 parity, source acceptance or a specification of upstream error order:

- `preprocessing/_data.py:873–884,910–914,958–968,1062–1068,1076–1086,1114–1141` and `preprocessing/tests/test_data.py:327–338,352–390,1039–1052`: the transformer resets state before replacement validation, permits missing values, can track unequal observed counts and can assign unit scale to a constant column. A preserved NaN or a unit scale does not establish estimator admissibility. The finite P0 path rejects missing data; the full-rank fit rejects constant training features, not constant responses.
- `linear_model/_base.py:676–684,746–755` with `utils/validation.py:1082–1088,1166–1182,1310–1343,3058–3062`: ordinary dense estimator validation routes through paired feature/target checks with finite defaults. The dense solve exposes a rank decision to an external numerical routine. Neither the transformer's handling of a constant nor the estimator's solve supplies a Priory rank policy or rollback guarantee.

**Refinement and cost.** Later map model transitions to the actual captured Rust operations, including aliasing, early returns, bounded indexing and progress. Separate algebraic proof, finite model checking, floating error and measured hardware evidence. Measure by row count, total supplied indices and folds. Include an invalid last fold, rank rejection, a failed replacement with an old fit, sequential versus reversed gathers, and batch versus single-row prediction. Report wall time, peak live bytes, allocations and bytes moved for validation, fit, prediction, scatter and score at matched precision and output quality. A one-feature predictor should require constant learned numeric storage, not an `n`-row payload; measure audit storage separately. No benchmark claim, feature freeze or source retirement follows from this proposal.
