# Portable capability profiles · format 1

[Assignment](https://github.com/aither-computer/priory/issues/6#issuecomment-8194850161) · [Rust reference policy](../PLAN.md#rust-as-the-reference-mathematics-as-the-contract) · [packet format](Charter.md#packet-format--revision-1)

A profile names **one observable promise** inside a capability. An implementer should be able to derive it without Rust source. The Rust reference and each port must meet the same promise; neither serves as its own oracle. A pure fold, a parallel reduction and a loop over borrowed memory need not resemble one another.

## Section to put in the packet contract

Copy these headings into the packet’s `README.md` under its contract. Fill every row, or explain why it cannot apply. Link to shared definitions instead of copying them. This is Markdown, not a wire protocol, an additional grading artifact or a prescription for a public API.

```md
### Portable profile · <capability ID> / <profile ID> / <revision>

| Field | Contract |
| --- | --- |
| Domain | Valid inputs and invalid classes; stable IDs, shapes, units, ranges, order and aliasing. Identify omitted behaviors. |
| Transitions | Initial state, legal calls, mathematical update and publication boundary. State which reorderings, interleavings and internal steps are invisible. |
| Failure | Ordered checks, first observable error and location, committed prefix, preserved state, forbidden effects and whether the caller may continue. |
| Observations | Ordered fields at each boundary, comparison rule per field, progress and fairness assumptions. Specify tape consumption separately from a law. |
| Witnesses | Named public inputs and actions, independently derived expected observations, a distinguishing mutation and first detector. Link properties and shrinking rules. |
| Refinement | Map native inputs, states, errors and events to these observations. State representation, transition, arithmetic and progress obligations and what the bounded model omits. |
| Resources | Required services and storage, ownership and materialization points. Name matched workloads, quality, timing and peak memory boundaries. |
```

Use the triple as the compatibility key, distinct from format version 1. Bind each report to the exact packet, model/configuration, vector and implementation revisions and applicable comparison profile. A change to a domain, observable, allowed schedule, failure, comparison rule or resource promise needs a new profile revision and reopens dependent evidence. Changing a compiler or representation reopens that implementation’s evidence without silently redefining the mathematics. Preserve the old cases. A port supporting only one profile must name it, not claim the whole capability.

### Comparing two implementations

1. Specify a projection from each implementation’s values and events to the same mathematical observations **before** collecting results. For each allowed input and action order, map initialization, each call and each return or rejection. Internal work may take extra steps only if they preserve the observable state and cannot prevent required completion. A speculative update visible to the caller is not an internal step.
2. Compare identities, order, multiplicities and decisions exactly unless an explicit equivalence says otherwise. Define units and a lossless encoding for cross-language examples: distinguish an absent field from an observed empty sequence, a rational from rounded bits, and a logical index from a byte offset. State rounding, overflow, signed zero, nonfinite handling and tolerance per numerical domain. No implicit epsilon. A supplied tape tests a deterministic function of its entries, not a generator, seeding policy or distribution.
3. Keep the implementation-specific projection, toolchain, runtime assumptions, bounds and **observed** trace in `reports.md`. In `review.md` check revision and completeness first: an unrecorded required event stream is insufficient evidence. For a complete trace, locate the first differing observation in contract order; a later correct answer cannot repair it. Check each side independently against the mathematics. Matching implementations can share a defect. If the contract is ambiguous, keep the disagreement open rather than choosing the Rust answer by default.
4. Use the existing [property, mutation and replay rules](Charter.md#property-based-testing). Preserve the first failing prefix, including schedule and tape, when shrinking. Prove each native transition refines the relation, with separate progress evidence. For nondeterminism, trace inclusion alone does not establish equality of all allowed behaviors. Compare time and memory only after matching quality and forcing promised outputs. Do not charge a lazy implementation only for constructing an unevaluated result.

## Reading the public corpus

Download [Conformance.json](Conformance.json) with the existing [H1 vectors](ScoreMerge.tsv). Follow the [format 1 decoding and comparison guide](Conformance.md) for the eleven public traces below. Bind both files to a single revision. These fixtures supplement the worked profiles, not the locked decks or grading records.

## Worked profiles

These are public design examples, not revisions to locked decks, new reference runs or acceptance decisions. They use exact integer or rational arithmetic except for explicitly identified binary64 observations. There are no nonfinite inputs, overflow, signed-zero distinctions or tolerance bands in the small exact domains. A wider domain needs its own rules.

### Portable profile · ScoreMerge / ordered-offers / H1

| Field | Contract |
| --- | --- |
| Domain | [H1](ClassicalContract.md#portable-scoring-contract-h1): fixed validated IDs 1,2,3; folds `{1,2}` and `{3}`. Predictions `(1,4,2)` or `(1,4,3)` against targets `(0,2,5)` joined by ID. Label presentation may vary. Three ordered subset offers, including empty. No imported totals. |
| Transitions | Start with empty membership and zero `(sum,count)` per fold. Accept a disjoint offer as one unit. Add exact squared residuals. Only after the third reply may finalization publish pooled and equal-fold scores together. Disjoint additions may be reassociated, not the decisions on overlapping offers. |
| Failure | Overlap rejects the entire offer at its turn; retain membership, both fold pairs and any cache, then allow the next offer. At finalization reject missing coverage before division, without either score. |
| Observations | Compare each reply and resulting membership and fold pairs, then final status. Compare ratios by cross multiplication. For the model observe nearest-even half ticks; for binary64 compare the bits rounded directly from each ratio. Never convert from ticks. Require `Returns` under weak fairness of `Next`. |
| Witnesses | [Vector `recover`](ScoreMerge.tsv): label order `213`, first batch, offers `{1}`, `{1,2}`, `{2,3}`. After `ok,overlap` only row 1 contributes: `(1,1),(0,0)`. Final `ok` gives `(5,2),(9,1)`, hence `14/3,23/4`. Committing row 2 early breaks `AtomicOffers` after the second call. [Mutations and generation](ClassicalContract.md#bounded-checks-and-limits). |
| Refinement | Project a bitmap or immutable ID set to mathematical membership. Prove disjoint addition, atomic commit, checked widths and rounding separately. [ScoreMerge](ScoreMerge.qnt) does not model binary64 or concurrent execution. |
| Resources | Immutable joined inputs; keep exact summaries and evidence of membership through finalization. No external service needed for this fixed case. Compare the same three offers and both results; count membership storage and final conversion, including rejected work. |

### Portable profile · BY-POSTERIOR-001 / supplied-pairs / 1

| Field | Contract |
| --- | --- |
| Domain | [Trace case](BY-POSTERIOR-001/README.md): immutable chains 0 and 1 with raw `3μ` values `(1,1,5)` and `(1,5,1)`. Keep iteration 0 as warmup. Retain iterations 1,2 as draws 0,1. Supply successive noise pairs `(+1,−1),(−1,−1),(+1,+1),(−1,+1)`. Not a sampler. |
| Transitions | From empty traces, record raw iterations in order within each chain. Publish both partitions before the request. With freeze selected and resample off, use each retained latent unchanged for both rows and two indexed noise entries, `3yᵣ = 3μ + 3eᵣ`. Chains may be computed in parallel; publish chain-major then draw-major, rows 1 then 2. |
| Failure | Requesting both freeze and resample of `μ` rejects at request validation. Preserve the published partition, consume zero pairs and emit no predictions. Terminal for this request. |
| Observations | Compare partition and request outcome first. At each pair compare `(chain,draw)`, both source `(chain,raw iteration)` identities, tape entries and both integer outputs exactly. Require four pairs on successful completion. [Posterior](Posterior.qnt) checks safety only, not eventual completion. |
| Witnesses | The four `3y` pairs are `(4,−2),(2,2),(8,8),(−2,4)` from sources `(0,1),(0,2),(1,1),(1,2)`. Broadcasting the first residual gives `(4,4)` immediately: `JointPrediction` fails at row 2. Vary only that row’s sign and shrink to the first unequal pair with its source. |
| Refinement | Map a flat offset `k` in the zero-based pair stream to `(k div 2,k mod 2)` and raw iteration `1 + k mod 2`. Prove the index bijection, tape usage and rejection before writes. Equal latents are not interchangeable IDs. No Gaussian law follows. |
| Resources | Borrow both inputs, retain independent trace and output storage, no clock or entropy service. Compare partition and four materialized pairs separately, including peak scratch. See the packet’s allocator-free Rust target. |

### Portable profile · TR-RESUME-001 / validated-boundary / 1

| Field | Contract |
| --- | --- |
| Domain | [Two epochs](TR-RESUME-001/README.md), one `(x,y)=(2,1)` batch and validation each. No randomness. Start `(step,w,v,history)=(0,0,0,[])`. Continue or interrupt only after validation 1, with a full image or weights export. |
| Transitions | Observe batch loss `(2w−1)²/2` and gradient `2(2w−1)` at old weight. Set `v ← v/2 + gradient`, `w ← w − v/10`, increment once, then validate without updating. A full image restores all four fields in a fresh worker before batch 2. The external event log survives. |
| Failure | A weights export `(step,w)` lacks velocity and history. Reject as `IncompleteCheckpoint` before changing fresh state, consuming another batch or returning a trained result. The three prior events remain observable. |
| Observations | Compare ordered batch, update and validation events including multiplicity, image and restored state at their boundaries, then rejection or terminal tuple. State, gradient and velocity are in hundredths and losses in ten-thousandths below; steps are unscaled. Compare exact integers. `Terminates` assumes weak fairness of `Next`. |
| Witnesses | `B(1,5000,−200), U(1,−200,20), V(1,1800)` gives image `(1,20,−200,[1800])`. Continue and full restore both append `B(2,1800,−120), U(2,−220,42), V(2,128)` and end `(2,42,−220,[1800,128])`. Zeroing velocity fails `Progress` at restore, before the next update. Shrink to the checkpoint and one remaining batch. |
| Refinement | Map native optimizer state and committed updates, not log messages, to the abstract tuple and events. Prove exact scaling, suffix preservation and fresh-state rejection. [Training](Training.qnt) models a reset, not process isolation or a checkpoint file format. |
| Resources | Hosted fresh process for the restart comparison. Parent retains immutable image and ordered log; no borrowed alias into the previous worker. Compare the same two updates and validations, separating transport, restart, optimizer time and peak live bytes. |
