# Factory charter · revision 3

FAC-01 and FAC-02 · 2026-12-22 · Operating rules for the manual rehearsal. [Factory stages](../PLAN.md#7-qualifying-the-factory) · [First packet](CL-PIPELINE-001/README.md)

## Mandate

A researcher should be able to compare a classical fit, a Bayesian analysis and a neural model locally in one Rust crate. Aither is an integration consumer, not a prerequisite. Certify **a named workflow at a pinned revision**, including its errors and state, not Python syntax or a whole library. Track deliberate differences. Prefer no third-party dependencies in the base; an optional engine such as Burn needs a bounded interface and explicit trust assumptions.

The current scope covers FAC-01–04 [manual packets](README.md#manual-qualification), verification requirements and the [S0 source ledger](Coverage.md). No product, evaluator, dispatcher, reference-regeneration code or new runtime dependency is assigned. An example on the website is not a supported capability.

[Revision 2 decision](https://github.com/aither-computer/priory/issues/14): the maintainer must accept the four F1 packets before separately commissioning any internal factory tool. Use [the assignment limits](../PLAN.md#7-qualifying-the-factory). S0 can remain open while tools help collect evidence. No tool approves the evidence it produces. Product implementation still requires accepted S0, a positive F5 decision and explicit maintainer authorization of the named packet. This replaces revision 1's tooling dependency only; it does not change the locked scientific observations.

**CI scope exception.** The maintainer separately authorized PR infrastructure and a standalone target portability fixture. The [deployment requirements](../PLAN.md#portable-inference-requirements) apply to every relevant packet. Declare the minimum of `core`, `alloc` or `std`, required host services, memory limits, artifact representation and numerical policy. Record compiled, interpreted, native and proved results separately. These checks do not certify a capability or authorize product work.

**Performance review.** Correctness and formal verification come first, performance immediately after. Every packet and review records expected time, memory and allocation costs or explains why they do not change. For executable work specify the matched baseline, representative sizes, quality check, metric and budget before measuring. Attach CodSpeed evidence and any required native measurements, investigate regressions and publish reviewed results [with their limits](../PLAN.md#performance-is-conditional-on-quality). The authorized CI-only benchmarks do not open the product gate.

**Verification scope.** For each [verification discipline](../PLAN.md#verification-requirements-for-the-factory), record the applicable check, acceptance rule, resource budget and evidence or explain why it is outside the claim. Reuse a shared review for common limits. Do not infer executable coverage from a paper packet. Review changes to the grader separately from the candidate.

## Who decides

| Decision | Accountable party | Required separation |
| --- | --- | --- |
| Scope, compatibility differences, dependency, data rights, exception or priority | Priory's human maintainer (the repository owner until explicitly delegated) | A disputed default stays blocked. Record the decision in the packet and bump its revision. No agent can waive a gate. |
| Source record and mathematical claim | Researcher and specification author | Cite the release and trace the behavior, including errors. The author cannot approve their own contract. |
| Expected facts, comparison and verdict | Independent evaluator, separate from the author and any future implementer | Derive from the input and independent mathematics or an approved reference. Grade before reading the author's key. Never infer expected values from the candidate. |
| Counterexample, proof boundary and integration review | Independent reviewer | Check sources, assumptions, positive and negative controls and the scope of the claim. A different session is a useful second reading, not an access-control boundary. |
| Accept a contract, admit tooling or release | Human maintainer, as separate decisions | Require the exact revision, evaluator record and unresolved issues. No answer or an absent reviewer means no approval. |
| Review and merge assigned work | The assigned agent handles CodeRabbit review, Graphify impact findings and CodSpeed performance feedback, then merges under the [merge policy](../PLAN.md#coderabbit-review-and-merge) | Require current CodeRabbit approval, Graphify review, hosted CodSpeed acceptance, passing CI, resolved discussions and all applicable human decisions on the same head. |

A researcher may also author the specification. A future implementer may write only the assigned product paths and example, never the reference, evaluator, proof policy or thresholds judging that change. Before untrusted execution, F4 must enforce isolation and protected evaluation; a role label alone is insufficient.

### Shared Factory boundary

[Revision 3 decision](https://github.com/aither-computer/priory/issues/16): use the [pinned Factory design](../PLAN.md#2-what-the-factory-produces) for reusable assignment, evidence and handoff rules. Priory keeps its stricter permissions, budget, scientific and integration criteria. Every public capability needs formal obligations. Resolve upstream discrepancies against mathematics and the reviewed contract; record differences and distinguishing cases. Verify the delivery mechanism itself before trusting it. Updating the shared design, accepting a paper packet, commissioning a tool and admitting a product remain separate decisions.

## Operating limits

- One active packet, one owner per artifact. Review the locked packet independently; no live coaching. One attempt and at most one evidence-driven repair per assignment. Escalate repeated failures, a new dependency, unverifiable provenance, incompatible evidence, unbounded work or a change of scope to the maintainer with the smallest counterexample. No retry until a new decision.
- For packet work: read public sources as data; write assigned review documents; perform hand calculations; run the named bounded Quint checks on disposable copies. Fetch public release artifacts separately and check their hashes before use. No executing research checkouts, installing upstream Python environments, private datasets, privileges, credentials, cross-repository mutations, deletion of clones or publishing. PR integration is a separate role, never a privilege granted to an evaluator or an Actions job. Site publication is a separate maintainer-authorized task limited to reviewed public assets under the [site policy](../README.md#keeping-the-site-current); never expose review inputs or the grading key as downloads.
- For Q1: one reviewer at a time per decision, one complete deck, no random samples. Quint: one deterministic exhaustive test with the pinned Rust evaluator, 120 seconds per model invocation, 16 input combinations, no expanding the bounds to chase a result. Stop on missing inputs or a resource limit and report insufficient evidence or infrastructure failure; do not call it a behavioral mismatch. These are rehearsal limits, not release performance targets.
- A review binds the contract ID and revision, input, reference, model/config, comparison rules and the exact report graded. Change any of these and reopen affected verdicts. Preserve disagreement rather than taking a majority vote. Keep a public, synthetic witness for each defect. Never relabel an upstream discrepancy to obtain a pass.

### Decisions from review

When review changes what future implementations must do, update the owning specification **in the same PR**. Record the accepted rule, why it matters, the smallest distinguishing case and a link to the decision. Route behavior and errors to the capability contract, state transitions to its Quint module and bounds, mathematical claims to proof obligations, and shared operating limits here. Leave incidental fixes, rejected suggestions, timings and service outages in the PR or evidence record. A reviewer suggestion alone cannot change the contract.

If expected behavior changes, obtain the decision owner’s agreement, revise the packet, preserve the prior verdict and reopen dependent cases, proofs and benchmarks. Add a negative control for the old failure where applicable. Run the affected checks and obtain fresh reviews before merging. Never change an oracle simply to match the implementation.

Two portability requirements apply across packets:

- [Preserve target coverage](https://github.com/aither-computer/priory/pull/1#discussion_r5022199368). The [inventory](../ci/targets.json) must retain all agreed Rust targets, currently at least 41 distinct entries. Reject 40 targets or 41 entries with a duplicate. Review the actual names too: a count alone cannot detect a substitution.
- [Propagate replay failures](https://github.com/aither-computer/priory/pull/1#discussion_r5022116061). If the first target fails and the last succeeds, the batch must still fail. A successful final command cannot stand in for evidence across the matrix.

### Untrusted contributions

Treat the entire PR tree as executable, including Nix inputs, workflow files, benchmarks, build scripts and site generation. Before approving a fork run review the exact revision, new dependencies and every changed execution path. Approval to run is not approval to merge. Use disposable GitHub-hosted runners, read-only checkout without persisted credentials, full-SHA action pins and no secrets, OIDC, privileged triggers or deployment. Do not execute a PR locally with a maintainer session. Never reuse its artifacts, cache or generated pages for a trusted build. Build releases and site updates afresh from reviewed sources. See [the repository checks](../README.md#ci-trust-boundary).

## Reference decisions

Use these stable **source targets** for F1. Select the source distribution in the linked release metadata by the SHA-256 below. The [54 research pins](repositories.tsv) identify what was read, not what will be certified. A moving checkout does not override a release. A release pin is not an environment lock or a Python execution. The independent authority for the numeric examples is the stated mathematics.

| Packet | Distribution | Source archive SHA-256 |
| --- | --- | --- |
| Q1 | [scikit-learn 1.10.0](https://pypi.org/pypi/scikit-learn/1.10.0/json) | `e69db5781da26e02a7b626538ca35738036431239ca29b45ce7c37a9bdc2c219` |
| Q2 | [pymc 6.5.1](https://pypi.org/pypi/pymc/6.5.1/json) | `0c2cdf574c9067879195db8af113b6955bfd01b380998d93df623c0a0f7a1786` |
| Q3 | [pyro-ppl 1.9.3](https://pypi.org/pypi/pyro-ppl/1.9.3/json) | `716decb35fb402ea18bfce02e3ef8986adc970d5ab5e0db1fe1d5ffa61d1fbbf` |
| Q4 | [pytorch-lightning 2.6.6](https://pypi.org/pypi/pytorch-lightning/2.6.6/json) | `52c52b20522dd3d3feb3bb3aae2dbe3f291e8e836d4111a74cfd72e9df018834` |

A release refresh is its own review: compare old and new observations, classify differences, retain old evidence. F3 must independently lock the interpreter, transitive packages, native libraries and execution settings before claiming replay. Do not import source, tests or datasets from the reference into Priory. Use synthetic data unless rights and attribution have been reviewed.

## FAC-04 manual limits

One author and one separate reader per deck, one complete grading pass before opening the record. For Q2–Q4 use the checked-in module and shared checker unchanged, then one named mutation per disposable copy. Same deterministic replay and 120-second limit **per invocation** as Q1. Do not widen bounds. The Q1 and Q4 revision 2 addenda are separate paper discriminators; no change in model coverage. Keep decisions on F1 and S0 with the maintainer.

For all four paper packets, the differential comparison is a hand derivation against synthetic observations. The mutation, rejection and property designs name concrete counterexamples. No parser, Rust features, backend, proof receipt or production dependency is under test; fuzzing, compiled feature combinations, device equivalence and reproducible product builds remain unevaluated. Pin release identity and rights separately. Keep the inputs, grading and limits in GitHub, invalidate dependent claims on change and require independent protected evaluation before any product verdict.

## Packet format · revision 1

One directory `specs/<capability-id>/` per packet. Write plain Markdown. Refer to a shared model by relative link; do not fork it. These are the required fields, not a serialization protocol.

For new or revised capabilities, use the [portable profile section](Portable.md#section-to-put-in-the-packet-contract) inside the contract. Specify the observable promise independently of a language, then give each implementation’s mapping and evidence in the existing report and review. The examples cover deterministic scoring, supplied noise and stateful restart. No change to locked packet revisions or verdicts.

| Artifact | Required contents | Why a reviewer needs it |
| --- | --- | --- |
| `README.md` · contract | ID, revision, stage and decision owner; goal, dependencies, scope, exclusions and differences; reference record; inputs, observables, errors, comparison, progress, proof obligations, public example, limits and replay | Derive the answer without looking at the key. |
| `reports.md` · candidate evidence | Packet revision, case IDs, exact inputs or named variants, observed outputs/state/events or error. Declare any lossless shorthand. No verdict labels. | Distinguish behavior from an absent, malformed or stale report. |
| `review.md` · separate grading record | Same ID/revision, independent derivation, per-case disposition and first diagnostic, negative control and detector, evidence actually obtained, remaining trust assumptions, reviewer role, handoff and decision | Reconcile two readings; distinguish model checking, conformance and approval. |

For each new contract specify memory ownership, minimum runtime, target assumptions and [matched performance cases](README.md#performance-evidence). Include observed costs or a reason they are unevaluated in the review, separately from correctness. Preserve existing locked reports and grading decisions; changes to performance policy alone are not revised scientific outputs.

### Property-based testing

For each new or revised capability, include these fields in the existing packet. At F1 design cases on paper; do not claim an executable run. See the [property designs](README.md#property-designs).

- **Contract:** Give each property an ID. State its preconditions, the input or action sequence to generate, and the observable relation to check. Name the independent oracle or metamorphic comparison, numerical policy and a plausible defect it catches. Generate valid inputs by construction and specified rejection cases separately. For randomized behavior, keep the generator seed separate from the model’s random tape.
- **Candidate evidence:** Before execution, lock the generator revision, seeds, required input classes, accepted case counts and limits on discards, shrinking and runtime. Report actual counts by class, discarded cases and replay instructions. A missing class or exhausted generation budget is insufficient evidence, never a pass.
- **Review:** Verify a negative control fails for the intended reason. On failure, preserve the original input and shrink toward a smaller example that still meets the property’s preconditions and fails the same check. Save the concrete witness, including any action order and random tape, as a regression independent of the generator. Replay it before new cases. Never reroll a failing seed to obtain a pass.

### Reference and handoff

The reference record, inline or linked as [reference.md](CL-PIPELINE-001/reference.md), names the canonical origin and immutable release identity, research pin if different, exact paths/symbols, relevant defaults, permitted use, data origin, observed differences and execution status. Declare exact discrete observations separately from numerical or distributional policies. Use the [verdict vocabulary](../PLAN.md#reproducibility-and-evidence). Only a complete passing report can satisfy a case. A deck qualifies a grading exercise when correct reports pass, faulty ones fail **for the intended reason**, and incomplete evidence earns no pass. It does not qualify a library.

Use the [GitHub handoff](../README.md#claim-and-hand-off) for ownership and cross-machine recovery. A paper review records the packet revision, decision, discrepancy and next owner; link the immutable packet instead of inventing a branch or execution report for an offline reading. Machine transfer does not reset a review, disclose the grading key or authorize another attempt.
