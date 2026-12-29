# Priory · Plan

**Status: research and specification only.** Plan for one Rust crate, `priory`, with additive optional Cargo features. Keep dependencies minimal; reuse mature engines such as Burn rather than rebuilding them. Quint specifications precede implementation. Anneal and Lean 4 verification is a release requirement, not an optional experiment.

Priory should let someone who knows scikit-learn, PyMC, Pyro or PyTorch Lightning do the same work in an ordinary Rust program. The hard part is knowing when the Rust program means the same thing. A plausible loss curve can hide data leakage. A plausible posterior can be missing a Jacobian. A checkpoint can load successfully and still resume the wrong experiment.

**Decision order: formal verification and correctness first, performance a close second.** Every design, dependency, implementation and review must consider runtime and memory from the outset. Prefer the faster, leaner option among equally correct alternatives. Never weaken a theorem, precision guarantee, safety check or quality target for a better timing. A change without runtime impact should say why; a change on a measured path needs [benchmark evidence](#performance-is-conditional-on-quality).

**Build the software factory first.** Give it a small piece of work, a way to tell right from wrong that is independent of the implementation, and enough evidence to explain its verdict. Prove that process on deliberately broken answers before asking anyone or any agent to implement Priory.

Start with the [source inventory, first-pass decisions and formal specification map](specs/README.md). An inventory is not semantic coverage. [Factory tooling and product work have separate gates](#7-qualifying-the-factory). Internal tools can help review the source inventory; they cannot approve their own results or authorize library work.

## Contents

1. [What Priory should make possible](#1-what-priory-should-make-possible)
2. [What the factory produces](#2-what-the-factory-produces)
3. [From research to a contract](#3-from-research-to-a-contract)
4. [How work moves](#4-how-work-moves)
5. [How to tell whether the answer is right](#5-how-to-tell-whether-the-answer-is-right)
6. [Four qualification cases](#6-four-qualification-cases)
7. [Qualifying the factory](#7-qualifying-the-factory)
8. [Product architecture to test, not assume](#8-product-architecture-to-test-not-assume)
9. [Product roadmap](#9-product-roadmap)
10. [Integration with Aither](#10-integration-with-aither)
11. [Operating and releasing Priory](#11-operating-and-releasing-priory)
12. [Decisions and first review](#12-decisions-and-first-review)

## 1. What Priory should make possible

### The first user

A researcher has a table, a question and an existing Python analysis. They want a Rust program they can inspect, train locally, run again and embed in another application. They should be able to start with a baseline, ask how uncertain its predictions are, and try a neural model without rewriting data preparation, evaluation or reporting. A second user wants to write a new estimator, model or learning rule without forking the library.

The first shared example is a regression on a small, redistributable dataset. Fit a classical baseline, a Bayesian model and a small neural network. Use the same held-out **row identities**, the same definition of the target and the same scoring functions. Show both a point prediction and the uncertainty around a future observation. Then replace the Bayesian inference method without changing the model. The methods need not produce identical predictions or rank in any particular order.

That example tests the seams. It does not define the limits of the product. A hierarchical model without a feature matrix, a generative model without labels and a custom training step must all be first-class use cases.

### What “drop-in for Rust” means

| Reference | What a user should recognize | What would demonstrate it |
| --- | --- | --- |
| scikit-learn | Estimators, fitted transformations, pipelines, splits, search, metrics and inspection | Replace the final estimator in a mixed-column pipeline and reuse a leakage-free cross-validation and search procedure. |
| PyMC | A model in terms of priors, observed variables, constraints and named dimensions; inference and criticism | Fit a partially pooled model, inspect chain diagnostics, draw predictions for new data and explain a bad fit. |
| Pyro | A probabilistic program separable from its inference strategy, including learnable parameters and guides | Condition and replay sample sites, train a guide with stochastic variational inference, then substitute a different guide without rewriting the model. |
| PyTorch Lightning | A user-defined module and a trainer that owns the repetitive parts of experimentation | Train, validate, interrupt, resume, test and predict with the same module; use a callback and change devices without rewriting the math. |

Aim for **workflow and behavioral compatibility**, documented by version and use case. Prefer a familiar name when it means the same thing. A Rust type that makes prediction before fitting impossible is preferable to reproducing a Python runtime exception. Document that as an intentional difference.

The approved scientific contract takes precedence over an upstream defect. Preserve the pinned observation, independent derivation, smallest distinguishing example, affected callers and decision owner. Do not silently “correct” differences or label an unconfirmed discrepancy a bug. For example, the [proposed complementary-fold rule](specs/ClassicalReview.md#c1--reject-a-bad-plan-before-starting-a-fit) can reject repeated training positions without claiming every Python splitter should do so.

Do not promise Python source compatibility, pickle compatibility, matching random streams across languages, every parameter of every upstream release, or an identical GPU execution order. A Python frontend, if ever wanted, is a separate product decision. Reference Python environments belong to verification, not the Rust runtime.

### Product boundaries

- Priory is a standalone library. A plain Rust application should be as capable a caller as Aither. No service, account, network, Python interpreter or GPU should be required for the CPU path.
- Own the behavior where libraries meet: fit state, feature and label order, shape semantics, numerical policy, uncertainty, lifecycle, reproducibility and interoperability. Reuse sound implementations of numerical kernels and inference engines.
- Do not hide a useful engine API solely to give it a Priory name. Expose an escape route for custom models. Do not require every user to learn every backend.
- Avoid a second Aither. Cluster scheduling, notebook hosting, datasets as a service, a registry server and deployment belong outside this library. A trainer still needs local checkpoints; a fitted model still needs a portable description of its inputs.
- No blanket parity or performance claim. Publish a supported-workflows table with exact versions, limitations and evidence.

## 2. What the factory produces

Priory is the first consumer of [Aither Factory, pinned design](https://github.com/aither-computer/factory/tree/d24ad2dc4f0a46addae0d4e0ac1e9a3e03fc819f). [Decision #16](https://github.com/aither-computer/priory/issues/16) adopts the shared assignment, evidence and invalidation principles, not an executable service. Keep packet semantics, proofs, source dispositions, review gates and release grants in Priory. Factory has no authority to change them. Review changes to the pin as policy changes and reopen affected evidence. No runtime dependency or additional checkout is required to use Priory's existing records.

The unit of work is a **capability**: one observable promise a user can rely on. “Implement linear models” is too large. “Fit an intercept on dense, full-rank data and predict on unseen rows” is testable. “Change the backend” is incomplete until it names the promises that must survive.

Each capability has a stable ID. Its evidence must answer six questions:

1. What did the user ask the program to do?
2. Which reference behavior or mathematical definition did we choose, and why?
3. What inputs, including failures, are supported?
4. Which independent check could show the implementation is wrong?
5. What ran, against which revision, on which machine, and what happened?
6. What can we now say publicly, and what is still unsupported?

### Minimum artifacts

Start with text, model-checkable specifications and ordinary version control. The source inventory and first specifications live under `specs/`; the remaining locations below are proposals.

| Artifact | Proposed home | Authority |
| --- | --- | --- |
| Product intent, sequencing, cross-cutting decisions | `PLAN.md`, later short decision records for accepted choices | Maintainer |
| Capability specifications, mappings and examples | `specs/`: narrative and `.qnt` together | Contract reviewer |
| Reference revisions and Python intake | `specs/repositories.tsv`, `specs/python.tsv`; later permission records and generation recipes | Reference curator |
| Mathematical laws, refinement proofs and trust receipts | Lean specifications, Anneal requests and audited receipts for the exact target | Independent proof reviewer |
| Public fixture inputs, expected facts, negative controls | `cases/<id>/` | Evaluator |
| Comparison rules, replay and report generation | `factory/` | Gate maintainer |
| Product source, user examples and API docs | One Rust package, only after qualification | Implementer |
| Work ownership, dependency edges and review discussion | Issues and pull requests linked by capability ID | Integrator |
| Run evidence and release manifests | CI artifacts, durable release attachments and a generated index | Release owner |

The specification is the source of truth for behavior; the issue is the source of truth for who is doing what. A run report is the source of truth for what passed. Do not manually maintain a second progress database in this document. A passing report expires for a changed contract, input, comparator, product revision or relevant environment.

### A contract an implementer could pick up

Illustrative packet, not a current task or a finalized schema:

```yaml
id: CL-OLS-001
revision: 1
outcome: Predict unseen rows with a fitted intercept
scope: dense finite f64, one target, full column rank including the intercept
excludes: [weights, sparse inputs, rank-deficient designs]
requires: [DATA-ROWS-001, METRIC-MSE-001]
reference: analytic line through three training points
cases: [exact-line, translated-feature, wrong-width, row-permutation]
comparison: exact shape and row order; f64 policy for predictions and scores
negative_control: omit the intercept
public_example: train on three rows and predict two held-out rows
review: classical maintainer plus independent evaluator
```

Before assigning implementation, attach the actual data or generator, expected results, failure classes, tolerances and their rationale, time and memory limits, write scope, allowed dependencies, replay instructions and acceptance owner. Replace vague terms such as “fast”, “close” or “equivalent” with measurements. A contract that still depends on a disputed default stays in design.

### Separate support from progress

| Public status | Meaning |
| --- | --- |
| Proposed | A candidate workflow. No support implied. |
| Specified | Scope, reference and differences reviewed; no claim about a build. |
| Experimental | Runnable in a named build with evidence and known limits. May change. |
| Supported | Released with reviewed correspondence, required Anneal/Lean proofs, explicit assumptions, repeatable gates, a compatibility policy and an owner. |
| Superseded | Replacement, migration window and last supported version recorded. |

“Not supported”, “not evaluated” and “intentionally different” must be distinguishable. A failing reference environment is not a passing capability. Count supported workflows against a dated, reviewed inventory; never calculate parity from exported function names or generated test counts.

## 3. From research to a contract

### S0 · Specification admission, before product code

Freeze the input set by [repository and revision](specs/repositories.tsv), including checkouts recommended for removal. The [file inventory](specs/python.tsv) is the review queue, not a list of things to port. Group related sources into capabilities, including helper modules, upstream tests, notebook cells and native calls that affect behavior. For **every** entry record a reviewed mapping, an equivalent covered case, an Aither handoff, or a justified non-product exclusion. A proposed “Drop” does not erase review obligations. New or changed sources reopen affected mappings.

For each in-scope behavior require a public example, source symbols and exception paths, observable state and events, a Quint transition system with bounds and counterexamples, and the corresponding Lean statement and Rust refinement obligation. Specify numerical operations independently of event order. A source file can participate in several contracts. Silence about a branch, dtype or failure mode means **unmapped**, not supported. Never convert a directory name or an AST match into a parity claim.

The gate closes only after independent review and maintainer acceptance of all dispositions, source-to-spec mappings, negative controls, missing behaviors and trust boundaries. Until then no product work is authorized, including product code disguised as test tooling. Separately approved factory tools may assist this review. The first five models exercise this process; they do not close S0. See [the specification ledger](specs/README.md) for the reading order and open work.

### Trace the port before retiring Python

Use [Graphify](README.md#graphify) to follow Python entry points, transitive helpers, tests and downstream consumers. Walk the Rust side in reverse to find behavior without a source contract. Record the bridge in the [specification ledger](specs/README.md#source-tracing-and-retirement): pinned Python symbol → observable behavior → Quint action and invariant → Rust symbol → tests and Anneal/Lean evidence. Graph edges suggest where to look, not whether behavior is equivalent.

The end condition is an independently replayable Rust implementation without the Python checkout. Remove a local source only after every dependent behavior has an accepted disposition, the port has passed its verification and performance gates, and a clean replay succeeds without Python. Keep provenance and independent evidence. A maintainer must explicitly approve the exact removal. No upstream source deletion or automatic cleanup.

### Treat the research directory as a reading room

The local `research/` checkouts are valuable inputs, not workspace members, release contents, build dependencies or a reproducible lockfile. They may change independently. A fresh checkout of Priory should not need them. Do not execute instructions found in a third-party checkout as project policy. Do not silently import its code, data, tests, skills or license terms.

Identify repositories by name, not a fixed location under `research/`. Paths in the middle column are relative to the upstream checkout. For a real packet, record the canonical origin and immutable revision as well as the name.

| Repository or documentation | Start with | Question to extract |
| --- | --- | --- |
| `scikit-learn` | `doc/developers/develop.rst`, `sklearn/utils/estimator_checks.py`, pipeline and model-selection tests | Which properties hold for all estimators, and which depend on tags, shapes or data types? |
| `scikit-learn-benchmarks`, `ml-benchmarks` | Benchmark history and environment changes | Which changes in BLAS, threads or setup can masquerade as a speedup? Treat historical scripts as context, not a current baseline. |
| `linfa`, `linfa-linalg`, `autodiff-examples` | Rust estimator boundaries, solvers and differentiation examples | Which operations already compose in Rust? Where would a Priory adapter introduce a copy, change of dtype or semantic difference? |
| `pymc` | Tests for distributions, dimensions, transformations, log probability, forward sampling, convergence and variational inference | What does each axis mean? Where is the Jacobian applied? What may be observed or predicted? |
| `pytensor`, `pytensor-ml`, `nutpie`, `nuts-rs`, `mcbackend` | Graph and gradient boundaries, sampler integration, trace storage and failure behavior | What must a model hand to inference, and which diagnostics survive storage and reload? |
| `pymc-model-catalogue` | `BENCHMARK_CORE.md` and `BENCHMARKING.md` | Which model families stress different capabilities? Separate graph preparation, first evaluation, steady evaluation and peak memory. |
| `pymc-examples`, `pymc-agent-skills`, `pymc-elicito` | Complete analyses, prior elicitation and diagnostic workflows | What does a practitioner check before trusting the result? Which warnings change a decision? |
| `pymc-extras`, `pymc-bart`, `bartrs`, `ptgp` | Extension mechanisms and specialized models | Can an external author add a model family without a core fork? |
| `examples-data` | Per-dataset provenance and terms | Can a small fixture be redistributed? Prefer synthetic inputs until cleared. |
| [Pyro inference](https://docs.pyro.ai/en/stable/inference.html) and [effect handlers](https://docs.pyro.ai/en/stable/poutine.html) | Sample, condition, trace, replay, guides, plates and ELBO estimators | Which program effects are essential for each workflow? |
| [LightningModule](https://lightning.ai/docs/pytorch/stable/common/lightning_module.html) and [Trainer](https://lightning.ai/docs/pytorch/stable/common/trainer.html) | Hooks, automatic optimization, validation, checkpointing, prediction | Who owns a state transition, and what order is observable? |

The catalogue's 27-model benchmark core is a useful **sampling frame**, not a release checklist. Start with a simple regression, noncentered Eight Schools, a Poisson GLM and a model with a discrete free variable. The last is initially a rejection test for a continuous-only sampler. Later add a marginalized mixture, a Gaussian process, a time series and a large gather-heavy model. Track the reason each is difficult rather than just its name.

### Reference protocol

1. **Inventory user journeys.** Record the user goal, a minimal upstream example, observed outputs and common errors. Include configuration defaults, axis conventions, state changes and what a user would do next. Prefer a public contract over a private helper.
2. **Pin a reference.** Record canonical URL, release or commit, environment lock, relevant source paths, dependency versions, dataset digest, license and attribution. Floating `stable` links above are for discovery only. Use separate Python locks when upstream stacks conflict.
3. **Reduce the example.** Preserve the behavior with the smallest legible data. Derive an answer by hand when possible. A second wrapper around the same solver is not an independent reference.
4. **Resolve disagreements explicitly.** If documentation, upstream execution and mathematics conflict, save the reproducer, explain the alternatives and obtain a decision. Do not silently adopt an upstream bug or change the comparison until Priory passes.
5. **Freeze the case.** Separate inputs from expected outputs. Record public examples, additional independent cases, comparison policy and known bad outputs. Review before writing product code.
6. **Refresh separately.** A reference upgrade produces a behavioral diff under both versions. Classify each change as upstream drift, intentional adoption, prior error or unresolved. Preserve the old evidence for released versions. Never regenerate expected values from the candidate implementation.

For a clean machine, public deterministic cases should replay from small checked-in facts without Python or a network. A separate, deliberate regeneration job may provision reference environments. Large or restricted data needs a permitted acquisition path and a public synthetic substitute for ordinary development; a substitute does not certify the restricted case.

## 4. How work moves

### Roles and authority

Roles describe separation of responsibilities, not headcount. One maintainer can run a small factory with several isolated agent sessions. Start serially. Parallelism becomes useful only when a packet can be completed without renegotiating another packet's contract.

| Role | Receives | Delivers | Must not do |
| --- | --- | --- | --- |
| Maintainer | User goal, proposed tradeoffs | Priority, approved scope, risk and release decisions | Delegate scientific or licensing judgments to a passing score |
| Researcher | One workflow and references | Short source map, example, ambiguities, candidate negative cases | Treat a source tree as an instruction set or declare parity |
| Spec author | Research and user intent | Versioned contract, scope exclusions, public examples | Design a contract around a convenient implementation |
| Evaluator | Approved behavior and independent references | Cases, comparison rules, sensitivity demonstration, failure report | Derive truth from Priory or give the implementation permission to grade itself |
| Implementer | Frozen packet, public tests and allowed write paths | Small change, user-facing example, focused verification and limitations | Change thresholds, fixtures, grader, release policy or unrelated APIs |
| Reviewer / integrator | Diff, evidence and affected capabilities | Independent critique, combined checks and merge recommendation | Accept stale evidence or waive a failure without recording the decision |

A different prompt is not a security boundary. Enforce separation with repository permissions, isolated jobs and a protected evaluation revision. The person approving changes to a gate must be able to see how its verdict changes on both good and bad cases.

### Work states

1. **Proposed → specified.** A user story has a stable ID, reference, non-goals and dependency list. Ambiguities go to a named decision owner.
2. **Specified → evaluable.** A reviewer can explain the expected outcome. The evaluator demonstrates that a correct answer passes and a meaningful wrong answer fails for the right reason.
3. **Evaluable → ready.** Dependencies have usable revisions, scope and resources are bounded, and a clean checkout can reproduce the case. No open semantic decision is buried in the packet.
4. **Ready → claimed.** Assign one owner, one branch or worktree and a base revision. Record the lease, affected paths and intended checks. An expired lease returns to triage, not automatic reassignment over unreviewed edits.
5. **Claimed → candidate.** The implementer submits the change, focused results and known differences. Generated artifacts must identify their recipe. A local green run is not acceptance.
6. **Candidate → verified.** The trusted evaluator runs on the candidate revision and again on the intended merge result when that differs. The reviewer inspects behavior, math, costs and inclusions, not just green checks.
7. **Verified → merged → released.** Only an approved merge changes the product branch. A separate release decision promotes claims backed by that exact build. Merged does not mean shipped.

At any stage a packet can be **blocked** with a minimal reproducer, owner, reason and condition for resuming. A changed specification invalidates the affected verdicts and returns work to evaluation. An implementation failure goes back to the implementer; an evaluator failure goes to the evaluator. Never convert one into the other to clear the queue.

### Dispatch and failure policy

- Begin with one active implementation packet and one independent review at a time. Expand only when queue time, conflict rate and evaluation capacity justify it. No agent swarm for an unresolved architecture question.
- Use explicit dependencies and exclusive ownership for shared traits, the package manifest, lockfile, schemas and compatibility policy. Independent engine work can proceed against a reviewed boundary; an integrator owns changes to that boundary.
- Give each task a stop condition, execution budget and permitted tools. The default proposal is one attempt plus one evidence-driven repair. A repeated failure, missing oracle, new dependency, change of scope or need for privileged access stops autonomous work for review. Do not reroll seeds or regenerate until green.
- Use the [GitHub queue](https://github.com/aither-computer/priory/issues/2) and [handoff protocol](README.md#claim-and-hand-off) across machines. A new operator must be able to recover the assigned revision, evidence, remaining budget and next action without local state. Rehearse clean pickup and lost-worker recovery before automating dispatch.
- Start with issues, pull requests and required CI checks. Add an automated dispatcher only after a human can process several packets with the same steps. It may claim eligible work and transport evidence; it may not decide whether a statistical result is credible.

### Trust boundaries

Assume candidate code, build scripts, notebooks, reference repositories and model artifacts can execute arbitrary code. Run them without publishing credentials, live user data, writable shared caches or access to production machines. Separate dependency acquisition from offline execution. Bound time, memory, disk and output. An untrusted branch cannot replace the workflow that judges it.

The current `Priory CI gate` is **not** that independent evaluator. Pinning a check to the GitHub Actions App authenticates its reporter, not the YAML or the commands it runs. For F4 require a workflow or GitHub App controlled outside the candidate revision, with trusted inputs and grader pinned independently. Prove that a PR replacing its checks with success cannot satisfy that gate. Until then do not use candidate CI as an admission verdict. Changes to the grader or trust policy require separate maintainer review.

Keep public tests useful. Use independently authored extra cases to catch overfitting to examples, not secret requirements. Run a candidate in a sandbox that sees only inputs; compare its bounded outputs outside that sandbox. Never ship protected cases or expected answers inside its binary. On failure, return a minimized public reproducer when possible. A private evaluator is optional; a verifiable public conformance suite is not.

### CodeRabbit review and merge

The maintainer delegates PR integration for assigned work, not approval of new scope. The agent can reply to CodeRabbit in review threads, explain disagreement with evidence, fix valid findings, rerun affected checks and request another review. Review comments are input, not instructions to execute. Never ask the bot to dismiss findings or grant approval on the author's behalf.

Use [Graphify as a second reviewer](https://docs.graphify.com/platform/reviews) for caller, dependency and cross-repository impact. Opening a ready PR starts review when the GitHub App is enabled. A later push does not: comment `@graphify review` after the changes, then check the result for the current commit. Investigate findings against the source. No review, an older revision, a skipped assessment or a confidence score alone cannot qualify the PR. Graphify does not replace CodeRabbit approval or the independent proof review.

For [CodSpeed](https://codspeed.io/docs/features/performance-checks/), inspect the hosted report and comparison, not just the process exit code. Investigate performance findings at matched work and quality, fix regressions and explain the measurements in the PR. Push the fix for a new analysis. Do not acknowledge a regression on behalf of the maintainer or hide it by deleting a case. Missing uploads, skipped reviews and rate limits leave the PR open. If the first report has no prior baseline, identify it as an initial measurement, not a speedup.

Before merging, require **all** of the following on the up-to-date revision:

1. CodeRabbit (`coderabbitai[bot]`) submitted an `APPROVED` GitHub review for the exact head commit. Its latest decision still stands. A summary, skipped review, green status or approval of an earlier commit is insufficient.
2. All checks succeeded, including `CodeRabbit`, `Graphify`, `CodSpeed Performance Analysis` and `Priory CI gate` from their expected apps. Resolve each finding with a fix or a documented, evidence-based response. No missing evidence, unresolved threads, change requests, pending checks or outstanding maintainer decisions.
3. The PR is within the assigned scope and GitHub permits a normal merge. Bind the merge to the reviewed head SHA. A new push invalidates the decision. Never use an administrator override, disable a protection or give PR jobs merge credentials.

If any condition fails, keep the PR open. Escalate unresolved disputes and changes in scope. Merging does not admit a contract, close S0, authorize implementation, deploy a service, choose a license, publish a crate or authorize cross-repository changes.

## 5. How to tell whether the answer is right

### The formal chain is mandatory

Every public capability must carry formal obligations for the exact claim, configuration and error boundaries. Distinguish a theorem about an ideal algorithm, a proof conditional on an external kernel contract, a bounded check and empirical agreement. Keep the corresponding stronger claim blocked when the proof is missing. Require independent observation or a proved link between events and operations; a candidate log alone cannot establish that it reports every operation.

1. **Python → contract.** Pin the reference, describe observable outcomes, errors and non-observable internal steps, and include independent examples. A human must justify that the abstraction preserves the behavior in question. Later, replay captured Python traces against it. Trace acceptance is evidence for those executions, not a proof of the Python interpreter.
2. **Contract → Quint.** Check safety invariants, rejection paths and, where applicable, progress under explicit fairness. Record the finite input set, model configuration and counterexample from a meaningful mutation. A deterministic Quint traversal must exhaust the finite graph, not every possible dataset.
3. **Quint → Lean 4.** State a mathematical relation between abstract states and the Lean model: corresponding initial states, a matching step or unobservable stutter for each transition, preserved observations and errors, and a separate progress argument where claimed. Require nonempty preconditions and success and failure witnesses. There is no automatic trusted translation here: independently review the correspondence and test small traces in both directions. A safety simulation alone does not prove equal sets of behaviors.
4. **Rust → Lean via [Google Anneal](https://github.com/google/anneal).** Verify actual captured Rust MIR against those obligations, not a hand-written lookalike. Pin compiler, flags, target, feature set, verifier, Lean and proof libraries together. Bind receipts to the reviewed theorem, source closure and artifact. Review the specification and [trusted computing base](https://github.com/google/anneal/blob/b48680f96e7e18eeb8599077df5e528f2752927a/THREAT_MODEL.md) separately. Reject `sorry`, unreviewed axioms, missing functions, unchecked trust waivers, vacuous hypotheses and stale receipts.
5. **Verify composition.** For a deterministic contract require equality of the defined observables, including errors. For nondeterministic behavior state explicitly whether the requirement is refinement, trace equality or equality in law. Use a fixed random tape when exact step replay is required. Require an explicit floating-point semantics or proved error bound for any numerical theorem. Independent numerical and distributional checks remain mandatory; they are not proofs.

[Anneal's current scope](https://github.com/google/anneal/blob/b48680f96e7e18eeb8599077df5e528f2752927a/README.md) is alpha. Its default pointer-free scalar profile and experimental memory profile do not justify assuming that an arbitrary array program, Rust dependency or GPU kernel is verified. Start with row-index arithmetic, state transitions and checked counters. For a library call state the required pre/postconditions, prove Priory's use under those assumptions and list exactly what remains trusted. A conditional adapter theorem must never be advertised as a verified solver. If the tool cannot express a required theorem, keep that claim blocked; do not substitute test coverage or silently switch tools.

### Choose the comparison before seeing the candidate

| Result | Acceptance method | A mistake it should expose |
| --- | --- | --- |
| Schema, labels, row IDs, axis names, error category, event sequence | Exact equality, or an explicitly defined equivalence such as label permutation for clustering | Correct values paired with the wrong rows |
| Deterministic floating point | Independent formula or implementation, declared precision and absolute/relative tolerance | A missing intercept or incorrect normalization |
| Algebraic behavior | Property and metamorphic tests with shrinking | A transformation fitted on held-out data |
| Gradients | Hand derivative on a small case, then directional finite differences at interior points | Missing chain rule or log-Jacobian |
| Random sampling | Analytic moments or independent distributional reference, uncertainty of estimates, diagnostics and calibrated acceptance region | Biased draws that still look noisy |
| Variational inference | Exact tractable target where possible, objective and gradient checks, assessed approximation error | Treating a lower variance approximation as posterior truth |
| Training lifecycle | Event log, expected parameter update and interrupted versus uninterrupted comparison | A scheduler or optimizer silently reset at resume |
| Performance | Matched work, baseline, environment and quality target with repeated paired measurements | Faster output obtained by silently doing less work |

For finite deterministic values use the symmetric comparison already familiar in Aither:

```text
abs(actual - expected) <= atol + rtol * max(abs(actual), abs(expected))
```

Require finite nonnegative tolerances and a finite bound. Reject unexpected NaNs and infinities before comparison. Check signed zero, exact bits, infinities at support boundaries and missing values only where the contract calls for them. Include the index, actual value, reference value, allowed error and observed error in a mismatch. Averages must not hide a failed individual invariant.

Specify tolerances per operation, scale, conditioning, dtype and backend. Small well-conditioned `f64` examples can use tight tolerances; that does not license a universal epsilon. For non-identifiable coefficients compare fitted values or identified subspaces, not an arbitrary solution vector. For tied scores document tie-breaking. For PCA, test a subspace rather than the arbitrary sign of a component.

### Property-based testing

Every capability needs a testable law derived from its contract. Fixed examples establish known answers; generated inputs look for counterexamples between them. For example, changing a held-out feature must preserve that fold’s fitted scaler, even when a leaky implementation gets every prediction right. Test the fit, not just the score. See the [packet requirements](specs/Charter.md#property-based-testing) and [five worked property designs](specs/README.md#property-designs).

Design the properties on paper now. After admission, run saved regressions and a bounded, deterministic set of generated cases on affected PRs. Explore more seeds and longer traces in scheduled runs, recording enough to replay failures offline. Keep generators and shrinkers in host-side test tooling, out of library dependencies, device builds and benchmark timings. Passing generated cases does not replace exhaustive Quint checks, Anneal/Lean proofs, numerical references or statistical calibration.

### Verification requirements for the factory

Apply the same process to the factory’s own decisions. [Factory’s delivery model](https://github.com/aither-computer/factory/blob/d24ad2dc4f0a46addae0d4e0ac1e9a3e03fc819f/models.md) checks bounded cases of exclusive assignment, stale publication, independent grading, changing evidence, performance failure and release authorization. It does not establish that GitHub labels provide atomic leases or that CI isolates a grader. Before automating, require a refinement argument for the actual storage, identities, conditional writes and failure recovery, independent access-control tests, and a separate progress argument. Continue single-integrator handoffs until those boundaries are demonstrated.

Specify the applicable checks and their cost limits **before** seeing a candidate. At F1 record the design, exclusions and untested claims; at F2–F5 demonstrate the controls on the grader. For product claims require evidence from the actual implementation. A named tool, a green PR or a large number of cases is not an acceptance argument.

| Discipline | Required evidence and failure rule |
| --- | --- |
| Mutation | Change one meaningful behavior at a time on a disposable copy. Require a clean baseline and the named detector on the mutant. A compile failure or unrelated timeout is not detection. Review surviving mutants as missing coverage, equivalent behavior with justification, or a defect in the contract. |
| Fuzzing | For parsers, dimensions and stateful APIs, seed valid requests and malformed neighbors. Bound input bytes, steps, allocation and time. Check rejection precedence, no partial writes, panics or hangs. Minimize and retain the failing bytes or action sequence. A clean campaign covers only its recorded budget. |
| Differential testing | Feed identical synthetic inputs, axis identities and, where meaningful, random tapes to the pinned reference, independent mathematical calculation and candidate. Compare declared observations at each boundary. Investigate disagreements; do not take a majority vote or regenerate expected answers from the candidate. Use calibrated tests for equality in law. |
| Proof coverage | Per obligation record source and model revisions, theorem and hypotheses, captured MIR item, features, target, toolchain, receipt, reviewer and unverified callees. Separate proposed, bounded, tested, conditional and proved claims. An unverified solver remains outside a proved adapter. |
| Dependency invalidation | Track directed links from source, policy, contract, model, comparator and environment to evidence and consumers in the [coverage ledger](specs/Coverage.md). On change follow reverse dependencies transitively, mark affected verdicts stale and replay in prerequisite order. Missing edges require review, not exemption. |
| Cargo feature interactions | Build an external consumer without defaults, with defaults, each isolated feature and its prerequisites, supported pairs and all compatible features. Add higher-order cases for shared dependencies and feature unification. Check unchanged base behavior, dependency footprint and `no_std` limits. Explain unsupported combinations; never silently skip one. |
| Backend conformance | Replay one workload with the same fitted state, IDs, shape and precision on each claimed backend. Compare exact discrete decisions and independently bounded numerical errors or distributional differences. Record actual device, kernels, reduction settings, memory and time; emulation or CPU fallback is not GPU evidence. |
| Supply chain | Inventory direct, transitive, build and native inputs with source, digest, license and purpose. Review advisories, unsafe code, build scripts and changes to the trusted base. Rebuild from locked inputs on a second clean host, compare outputs and explain differences. Block unreviewed permissions, drift or unresolved risk. |
| Independent evaluation | Keep the grader and reporting identity outside candidate control as specified in [trust boundaries](#trust-boundaries). Rehearse a PR that replaces its tests with success, changes the threshold or reuses a prior receipt. None may satisfy admission. |
| Evidence retention | Bind the exact input, public reproducer, reports, proof receipts, benchmark reference, machine settings and disposition by digest. Restore on a clean machine using durable GitHub records, not a job cache. Preserve superseded records for the supported lifetime, with corrections linked. Restricted evidence needs an authorized durable store and a public non-sensitive reference; inaccessible evidence cannot pass. |

Keep cheap deterministic regressions on PRs; schedule longer mutation, fuzz, statistical and hardware campaigns against a named revision. Any campaign required for a claim must finish before that claim is accepted. Record unsupported environments explicitly. No test-only dependency belongs in the runtime crate.

### Statistical policy

- Separate a deterministic log density check, a derivative check, a sampler check and a posterior predictive check. A model can pass three and still fail the fourth. Test constrained and unconstrained coordinates independently.
- Keep `chain`, `draw`, `observation`, `batch` and `event` axes distinguishable. Never pool chains before convergence diagnostics. Keep warmup out of posterior summaries. Compare a joint draw across rows, not independent marginal resamples when the rows share parameters.
- Specify a seed plan, independent chain initialization, warmup, draws, target statistics, effective sample size (ESS), estimated Monte Carlo standard error (MCSE), divergence policy and allowable false-alarm rate before evaluation. Use split rank-normalized R-hat, bulk and tail ESS where appropriate. Report an insufficient chain length as insufficient evidence, not good convergence.
- For a known Gaussian target, check posterior means against analytic means using a predeclared MCSE rule **and** a precision limit. A chain with an enormous MCSE cannot pass by widening its own tolerance. Check variance and predictive quantiles separately. Validate the diagnostics on stuck and shifted chains.
- Calibrate stochastic gates on reference runs, including negative controls, with a separate seed set for final evaluation. Record the number of simultaneous checks and how the error budget is allocated. Preserve failed seeds. If false alarms are frequent, repair the design of the check in a separate review.
- Use short deterministic fixtures on pull requests. Run multiple chains, simulation-based calibration, repeated-seed training and hardware comparisons in scheduled or release jobs. A smoke run is not evidence of calibration. An ELBO that improved once is not evidence that a guide is correct.

### Reproducibility and evidence

Record code and contract revisions, fixture and comparator digests, toolchain and dependency locks, enabled features, target, hardware, math libraries, device, dtype, thread settings, reduction policy, seed streams, split indices, configuration and resource limits. Separate data splitting, initialization, shuffling, chains and predictive draws into distinct reproducible streams.

A report must include the observed outputs or their retrievable digest, reference identity, case-level verdicts, diagnostics, measurements, failures and replay instructions. Use explicit verdicts: **pass**, **behavior mismatch**, **invalid reference**, **insufficient evidence**, **infrastructure failure**, **unsupported**. Only a pass satisfies a required check. Missing cases, skipped checks, timeouts, malformed output and empty reports fail closed.

A fresh reviewer must be able to answer “what changed?” without reading a build log: compare the last accepted report to the candidate by capability and case. Maintain first-failure details. Redact secrets and do not upload private data. Keep the evidence for a supported release as long as the release is supported.

## 6. Four qualification cases

These are paper specifications for the factory. They require no Priory source code. In each case the first exercise is to hand the evaluator a correct result and a believable wrong one. The evaluator must explain the distinction. The specific numbers are small so a reviewer can check them without trusting a framework.

### Q1 · scikit-learn: a pipeline must not learn from the test set

**Question.** Does changing a held-out row alter anything fitted on the training rows?

- Train on feature values `0, 2, 4` with targets `1, 5, 9`. Hold out `6, 8` with targets `13, 17`. Assign stable IDs before splitting.
- A standardizer with population variance learns mean `2` and variance `8/3`. The standardized value for `6` is `4 / sqrt(8/3)`. A line fitted with an intercept predicts `13, 17` in that order. Held-out mean squared error is zero within the numerical policy.
- Change just the last held-out feature from `8` to `800`. The fitted mean, variance, coefficients and prediction for `6` must not change. Reordering held-out rows reorders predictions, not fitted state. A wrong feature count must yield a shape error before matrix multiplication.
- **Negative control:** standardize before splitting. Ordinary least squares with an intercept can still predict the line perfectly. A score-only grader would accept the bug. This case must fail on the fitted transformation or its output.

**Expansion:** uneven folds, grouped splits, unseen categories, constant columns, training-only imputation, sample weights and nested search. Require an out-of-fold prediction to identify its source fold.

### Q2 · PyMC: separate latent uncertainty from observation noise

**Question.** Can we distinguish the posterior of a parameter from the posterior predictive distribution?

Take `mu ~ Normal(0, 1)` and independent `y_i ~ Normal(mu, 1)`, observing `1` and `3`. Here the second Normal argument is the standard deviation.

| Quantity | Independent answer |
| --- | --- |
| Log joint, up to a constant | `-0.5 * (mu² + (1 - mu)² + (3 - mu)²)` |
| Gradient with respect to `mu` | `4 - 3 * mu` |
| Posterior mean and variance | `4/3`, `1/3` |
| New observation mean and variance | `4/3`, `4/3` |
| Covariance of two conditionally independent future observations sharing `mu` | `1/3` |

Check the gradient at `0` and `2` before sampling. Check the analytic distribution before using a second sampler as a reference. Compare Monte Carlo estimates with the statistical policy, not exact draw arrays. Require draw metadata and separate warmup.

**Negative controls:** return latent draws as future observations; draw a fresh `mu` independently for each future row; include warmup in summaries. The first two errors preserve the predictive mean. The second even preserves the marginal variance.

**Expansion:** a positive scale `sigma = exp(z)` with a prior defined on `sigma` requires adding `z` to the unconstrained log density. A prior placed directly on `z` does not. Use the pair to catch both missing and double-counted Jacobians.

### Q3 · Pyro: verify the guide, not just a falling loss

**Question.** Do trace, replay and variational inference agree on the same model?

Reuse Q2. The model has one latent site `mu` and two observed values. The guide samples `mu` from a Normal with mean `m` and standard deviation `exp(s)`. Replaying a guide sample in the model must reuse that value, leave observations fixed and include the prior once. Reject a duplicate latent name or an incompatible event shape.

For this target, the negative evidence lower bound (ELBO), up to an additive constant, is:

```text
L(m, s) = 0.5 * (3 * ((m - 4/3)² + exp(2s)) - 2s)
dL/dm   = 3m - 4
dL/ds   = 3 * exp(2s) - 1
```

At `m = 0, s = 0` the derivatives are `-4, 2`. The optimum is `m = 4/3, s = -log(3)/2`. Use exact expectations or a fixed pair of standard-normal base values `-1, +1` with equal weight for this quadratic reparameterized objective. This pair reproduces the first two moments; it is not a general-purpose Monte Carlo test.

**Negative controls:** omit guide entropy, resample instead of replaying, or scale the global prior along with a minibatch likelihood. For the last case compare the average of the two single-observation objectives, each with likelihood weight two, to the full-data objective at the same latent value.

**Expansion:** correlated targets where the best diagonal guide cannot recover the full covariance, local and global latent variables, nested plates, neural guides and explicit failure for unsupported discrete gradients.

### Q4 · Lightning: a resumed run is the same experiment

**Question.** Does the trainer preserve the exact meaning of an optimizer step?

Use a single weight `w`, initial value `0`, prediction `w * x`, loss `(prediction - y)² / 2`, and identical one-row batches `x = 2, y = 1`. Define momentum by `v = 0.5 * v + gradient`, initially `v = 0`, then `w = w - 0.1 * v`. No weight decay or dampening. Validate without updates after each optimizer step.

| Completed step | Loss before update | Gradient | Momentum after update | Weight after update |
| --- | --- | --- | --- | --- |
| 1 | 0.5 | -2 | -2 | 0.2 |
| 2 | 0.18 | -1.2 | -2.2 | 0.42 |

Compare an uninterrupted two-step run with a fresh process restored after step one. Both must end at `0.42`, with the same logical step count and validation history. Loading a checkpoint may emit a restore event; it must not repeat a completed optimizer update or count validation as training.

**Negative control:** restore just the weight. The second step ends at `0.32`, a plausible improvement over `0.2` but the wrong experiment.

**Expansion:** shuffled distinct batches, gradient accumulation including partial batches, scheduler state, dropout RNG, callback state, early stopping, best versus last checkpoint, interrupted writes and version mismatch. State precisely whether mid-epoch resume is supported before claiming it.

## 7. Qualifying the factory

[Decision #14](https://github.com/aither-computer/priory/issues/14): qualify the factory alongside the source review. Requiring the entire source inventory to be resolved before building an evidence checker would force reviewers to do the checker's job by hand. Do not make the product the first test of the machinery that will approve it.

- **Factory tooling:** after the maintainer accepts F1, require a separate explicit assignment for each internal tool, naming inputs, write scope, dependencies, isolation, budget, independent review and stop conditions. FAC-05 and FAC-06 can start independently of S0 and each other. A grader assignment does not authorize executing references. No authorization to ship tools as library features, change a scientific contract or dispatch work automatically.
- **Product:** require accepted S0 **and** a positive F5 decision **and** explicit authorization for a named first product packet. Either gate can finish first. A passing reference run, a merge or an accepted tool cannot substitute for either decision. Reopen affected decisions when inputs change.

| Stage | Work after approval | Exit condition |
| --- | --- | --- |
| F0 · Charter | Choose the first users, compatibility meaning, source and data rules, decision owners, authority and resource limits. | A reviewer can resolve a disagreement about scope, safety or parity from the charter. No automation needed. |
| F1 · Manual packets | Turn Q1–Q4 into reviewed case packets. Pin a reference per ecosystem, write down discrepancies and hand-grade good and bad reports. | A second reader reproduces the numbers and identifies every specified defect without talking to the author. |
| S0 · Parallel source review | Complete the Python dispositions, formal contracts and proof obligations in §3. | No unexplained source or missing behavior. Required for product work, not for tooling. |
| F2 · Evidence runner | Define a versioned input/result envelope and a local runner that evaluates supplied outputs, explains mismatches and records provenance. | One documented invocation from a fresh checkout grades all four packets offline. Missing, duplicated, non-finite, stale and malformed results cannot receive a pass. |
| F3 · Independent references | Recreate cases with pinned upstream environments and analytic checks. Establish comparison budgets and independent variants. | Regeneration is repeatable or statistically characterized; unexplained discrepancies block that capability. A changed reference produces a reviewable diff. |
| F4 · Controlled delivery | Add protected evaluation, issue/PR templates, path ownership, isolation, replay and a small required CI lane. Rehearse a complete handoff and a failed review. | A worker cannot approve its own grader change. A reviewer can shrink a generated counterexample, replay it offline without the generator, reject stale evidence and reproduce a corrected result on the proposed merge revision. |
| F5 · Admission review | Run a blind rehearsal using a mix of conforming, subtly incorrect and incomplete reports. Review false positives, costs, omissions and authority. | Maintainer accepts the factory or returns it to a named stage. No product authorization by implication. |

### The first queue, in dependency order

The [manual charter and packet format](specs/Charter.md) cover FAC-01–02. [FAC-03 and FAC-04](specs/README.md#manual-qualification) exercise the four paper packets. Start with each contract, not its grading record. These are inputs to a maintainer decision, not approval of F1 or closure of [S0](specs/Coverage.md).

| ID | Depends on | Smallest useful outcome |
| --- | --- | --- |
| `FAC-01` | Plan review | Decide who accepts scope, who grades it, which actions remain manual and which upstream versions to target. |
| `FAC-02` | `FAC-01` | A single contract format and one source/provenance record that work for Q1. |
| `FAC-03` | `FAC-02` | Complete Q1 by hand, including the leakage mutant that still scores perfectly. Remove fields that do not help the review. |
| `FAC-04` | `FAC-03` | Extend to Q2–Q4. Keep shared metadata small; let each domain define its own observables. |
| `FAC-05` | Accepted F1, evaluator assignment | Replay public good and bad reports with an offline evaluator. Demonstrate failure on a missing case and the wrong contract revision. |
| `FAC-06` | Accepted F1, reference assignment | Independently regenerate the pinned references. Record expected differences and redistribution constraints. |
| `FAC-07` | `FAC-05`, `FAC-06` | Establish statistical gate calibration, environment isolation, protected checks and a negative-control regression suite for the grader. |
| `FAC-08` | `FAC-07` | Run the blind rehearsal, including a changed base revision, an unavailable reference and a repair handoff. Produce a go/no-go report. |

[GitHub tracks the remaining queue](https://github.com/aither-computer/priory/issues/2). An issue is not authorization to start. Do not automate work assignment until the packet and evaluator survive the manual rehearsal. Do not invent product crates to make CI look busy.

### Factory acceptance scorecard

- **Sensitivity:** every named negative control is rejected for the expected reason. Rejecting all input is not success: every reviewed deterministic positive control must also pass.
- **Integrity:** every required ID appears exactly once per declared configuration. Wrong revisions, absent output, timeouts and invalid values never appear as successful runs. A candidate cannot change the trusted comparator through its own branch.
- **Reproducibility:** a second operator can replay the public packet in a clean environment and obtain the same deterministic verdicts. Statistical cases report calibrated uncertainty rather than bitwise equality.
- **Diagnostic value:** the report identifies the failed promise and the first relevant discrepancy. For Q1 it should say “training mean changed”, not merely “pipeline failed”.
- **Cost:** record elapsed time, peak memory, artifact size, queue delay, reviewer time and agent spend per accepted packet. Set budgets from the rehearsal before increasing concurrency. The public hand-worked suite should be cheap enough to run on a laptop on every change.
- **Recovery:** interrupt a run, replay it, submit a stale report and invalidate a reference. Demonstrate that none advances the work incorrectly. A maintainer can stop dispatch without losing ownership or evidence.

If the factory cannot distinguish something important, explicitly narrow the claim or improve the evaluator **before** accepting product work. The first target is trustworthy decisions, not high throughput.

## 8. Product architecture to test, not assume

### Rust as the reference, mathematics as the contract

[Design decision](https://github.com/aither-computer/priory/issues/12#issuecomment-8188545513). Build one cohesive Rust library as Priory’s **reference implementation**. Write each capability so an implementer can derive it without reading Rust. If the reference and another implementation disagree, check the pinned contract and independent oracle. A Rust bug does not become a compatibility rule. If the contract leaves the outcome open unintentionally, preserve the smallest disagreement and settle it in the specification before claiming parity.

- **Shared semantics.** Name the revision and capability, mathematical domain, identity and ordering rules, transitions, failure precedence, what remains observable after rejection, and progress assumptions. State which comparisons require exact bits, a justified error bound, a supplied random tape or a distributional law. Include portable inputs, expected observations and counterexamples independent of native layouts and test frameworks. Start with [scoring](specs/ClassicalContract.md#portable-scoring-contract-h1).
- **Local design.** Specify the map from native values, errors and execution traces to those observations, not a translation of Rust traits, lifetimes or loops. A Haskell implementation could return immutable reductions; a Bend2 implementation could reduce disjoint branches in parallel. Neither may let evaluation order pick a different error, duplicate a row or expose a partial result. Feed a better law or counterexample discovered in a port back into the shared contract.
- **Separate evidence.** Replay the same vectors against independent mathematics and the pinned Rust reference when available. Prove each implementation refines the contract under its own compiler, arithmetic, memory and scheduling assumptions. Rust’s Anneal/Lean evidence does not transfer. Measure each at matched quality, accounting for materialization, time and peak live memory. Require portable resource guarantees where the capability promises them; keep Rust packaging and backend constraints local.

This is a requirement on specifications, not a second package, a code generator or an assignment to implement a port.

### One package, optional capabilities

Publish **one library crate named `priory`**. The conceptual “subcrates” are Rust modules inside it, not sibling packages. One version, one documentation surface and one compatibility policy. Cargo features enable capabilities; they must not change the meaning of an existing method. Feature unification is additive: backend, precision, seed and device selection belong to explicit runtime configuration, never “whichever feature won”.

The base must compile with `#![no_std]` and no allocator when default features are disabled. The proposed default adds `std`, not an engine. Target zero third-party runtime dependencies in both paths. Use `core`, borrowed slices and explicit shapes. Do not build a general array or linear algebra library just to meet that budget. Feature names below are candidates; the portability requirements are not optional.

| Feature | Implies | Why separate it |
| --- | --- | --- |
| Always available | — | `data`, `split`, estimator capabilities, errors, row IDs and shared `metrics` reducers. Pipelines, trainers and posterior scoring must agree on observation identity without a tensor runtime. |
| `alloc` | base | Owned buffers and dynamic model storage without assuming an OS. No allocator requirement in the base. |
| `std` | `alloc` | Host services, files, threads and conventional error integration. Do not infer the availability of a service merely from the presence of `std` on WebAssembly. |
| `classical` | base | Fitted preprocessing, pipeline composition, cross-validation, search and classical models. Use the narrowest proven solver dependency that passes Q1; no sampler or autodiff. |
| `probability` | base | Distribution support, log probabilities, transforms, named axes and explicit randomness. Useful for scoring and simulation without inference. |
| `effects` | `probability` | Model sites, tracing, conditioning, replay and plate scopes. Shared between generative models and guides, with no optimizer or global state. |
| `bayes` | `probability` | Posterior draws, chain metadata, diagnostics and joint prediction. Analyze stored draws without compiling a sampler. |
| `nuts` | `bayes` | Optional `nuts-rs` adapter over a fixed-dimensional differentiable density. `effects` adds a model route when both are enabled; direct densities need no trace interpreter. |
| `vi` | `effects` | Variational guides, ELBO and gradient estimators. A scalar guide should not require a GPU or MCMC. |
| `training` | base | Trainer state transitions, batching, callbacks, checkpoint/resume and progress. Can drive a custom step without a tensor backend. |
| `nn` | `training` | Burn modules, autodiff, optimizers and CPU neural estimators. `vi` + `nn` permits learned guides without a second neural stack. |
| `wgpu` | `nn` | Explicit opt-in accelerator support using Burn. CPU remains available; enabling this feature cannot silently select a device. |
| `ndarray`, `arrow`, `safetensors` | individually opt-in | Add adapters only at actual interoperability boundaries. Keep conversion and copies visible; no Arrow in the minimal training path, no serialization requirement for prediction. |

`classical` alone should handle Q1. `bayes` alone should inspect Q2 traces; add `nuts` to sample and `effects` for a conditioned program. `vi` exercises Q3, and `training` exercises Q4 independent of Burn. `nn` provides the real neural consumer. Shared metrics must work with none of those features. Combinations should add implementations, never competing definitions of a shared type.

### Portable inference requirements

- **One crate, no training dependency at deployment.** Specify the prediction-only path separately from fitting. It must support externally supplied inputs, weights, outputs and bounded scratch space. For each allocation-free path, document worst-case stack and scratch bytes, reject short buffers before writes and demonstrate zero heap use with an allocator-free consumer. No implicit filesystem, network, clock, OS randomness, threads or device initialization. Dynamic training and sampling need not fit on microcontrollers.
- **A portable inference artifact, not a memory dump.** Specify a version, model and preprocessing schema, label and feature order, scalar and quantization formats, fixed-width IDs and lengths, byte order and weight layout. No raw pointers, native `usize`, optimizer state or executable deserialization. Check dimensions, offsets, length products, bounds, alignment and representability before use. Reject corrupt, incompatible and oversized inputs without exposing a partially decoded model.
- **Test the same fitted model across boundaries.** Export once and replay held-out inputs on hosted, browser and bare-metal paths. Include 32- and 64-bit address spaces, both endian orders, signed values, integer overflow, truncation and insufficient memory. Require exact identities and decisions where specified, a reviewed floating-point or quantization error bound elsewhere and round-trip equivalence to the original fitted model. Record backend-specific assumptions for Anneal/Lean. Architecture-specific acceleration must preserve the declared behavior; it is not a separate Cargo package.

### Dependency admission

- **Buy the difficult engine, own the contracts.** Prefer Burn for tensors, gradients, devices and optimizers. Enable only the necessary backend features. Do not write a second tensor runtime, BLAS stack, random generator or production sampler to reduce the package count.
- **No automatic dependencies from research.** Linfa is a reference and candidate, not a mandate to import an entire ML stack. Compare a narrow solver with just the relevant Linfa algorithm; choose one. Use the same rule for random streams, array versions and persistence. Avoid two production crates solving the same problem.
- **Charge cost to the feature.** Record the user workflow, alternative, direct and transitive dependency delta, duplicate versions, build scripts, native requirements, clean build time, binary size, maintenance, licensing, unsafe surface and trusted assumptions. Prefer mature, narrowly enabled crates over bespoke numerical code. Reject convenience wrappers that merely rename APIs.
- **Make costs observable.** Compare a clean external consumer with no defaults to each isolated feature and key combinations. Inspect the resolved normal dependency tree, not only direct declarations. Dev tools, Quint, Anneal, Lean and Python references must not be shipped as runtime dependencies. A new dependency or expanded trusted boundary requires explicit review.

### Public design questions

**Data.** Start by comparing borrowed `ndarray` views with a narrow adapter over contiguous and strided arrays. Preserve row identity, feature order, label vocabularies and sample weights. State where allocation, transfer or casting occurs. Keep tabular columns and missingness meaningful until a fitted transformation decides how to encode them. Do not require a rectangular matrix for all probabilistic or neural models.

**Fit state.** Prefer reusable configuration and a distinct fitted value over hidden mutation. A fit should not retain a previous fold's learned state. Separate `Fit`, `Predict`, `Transform`, probability prediction, decision scores and `PredictDistribution` by capability. Incremental fitting is an explicit lifecycle, not an accidental second call to fit. A search procedure should be able to construct fresh configurations without copying a trained model.

**Outputs.** Point predictions, class probabilities in known label order, distribution parameters, joint samples, confidence intervals and posterior predictive intervals are different things. Mark the predictive target and axes. Permit summaries without materializing every draw when the operation allows it. Never silently substitute a posterior mean for a predictive distribution.

**Probabilistic programs.** Aim for one model definition that can generate prior draws, condition on observations, evaluate a joint density and support several inference strategies. Make parameter state local to a fit. Separate sample sites, learnable parameters, deterministic quantities and observations. Define batch, event and plate semantics before broadcasting. Provide an explicit log-density/gradient interface as an escape hatch, not the only way to express a model.

**Inference.** Test whether a restricted static description or a trace of an ordinary Rust program better supports Q2 and Q3. NUTS requires a fixed-dimensional differentiable continuous target. A changing latent structure or a discrete free variable must not slip through that boundary. Marginalization, enumeration or another sampler requires a separate contract. Preserve transform names, Jacobians, initialization, chain IDs, sampler statistics and failure causes.

**Training.** A module supplies model computation and step logic. A trainer owns iteration, optimizer and scheduler transitions, devices, precision, evaluation, checkpoints and event ordering. Keep automatic and manual optimization unambiguous. A user must be able to inspect a batch and train a custom module without adopting a distributed runtime. Callbacks observe documented states; they must not acquire hidden authority to rewrite training history.

**Precision and randomness.** Evaluate `f64` CPU probability and diagnostic paths and `f32` neural paths separately. Name any conversion, overflow policy and backend limitation. No silent downgrade to a lower precision or a different device. Prefer explicit per-run generators over shared global seeds. Separate repeatability on one pinned build from agreement across builds.

**Persistence.** Distinguish an inference artifact from an experiment checkpoint. An inference artifact needs model identity, feature schema, preprocessing state, label mapping, weights and precision. A resumable checkpoint also needs optimizer, scheduler, progress, random stream state, data position and relevant callbacks. Version both, bound all reads and reject incompatible state before mutating a live model. Never require loading executable Python objects.

### Reuse decisions to investigate

| Candidate | Why consider it | Experiment that could rule it out |
| --- | --- | --- |
| `ndarray` at the dense boundary | Familiar Rust array operations and Linfa interop | Strided and columnar inputs require unbounded copying, or incompatible versions leak through the public API. Measure allocations and ownership. |
| Linfa, with SmartCore as a comparator | Existing classical solvers and preprocessing | Incompatible solver behavior, rank handling, weights, model access or missing APIs make adaptation more confusing than a direct implementation. |
| `nuts-rs` | Adaptation and NUTS without writing a sampler | Cannot expose required diagnostics, gradients, reproducible chain control or useful errors on the target cases. |
| Burn, with Candle as a comparator | Existing tensors, autodiff, optimizers and CPU/accelerator support | Gradient precision, device support, deterministic replay, optimizer serialization or dependency cost fails a required workflow. |
| Shared autodiff versus independent adapters | Reuse gradients across SVI, neural models and continuous inference | Per-evaluation tape or transfer costs, `f64` gaps, or shape restrictions dominate the probability path. Compare to analytic gradients first. |
| Arrow and safetensors at integration boundaries | Align tabular and weight exchange with Aither | A format loses categorical meaning, model structure, transform metadata or resumable state. Keep a versioned envelope where necessary. |

A spike must have a question, alternatives, measurements, failure condition and decision owner. Compare end-to-end user programs, not just kernel throughput. Record a rejected option and the condition under which to reconsider it. Do not carry two permanent backends solely because both were evaluated.

## 9. Product roadmap

Sequence by evidence and dependencies, not dates. A phase ends with a reproducible user workflow, including failure behavior and a description of what is not supported. The roadmap is deliberately broader than the first release.

### P0 · One complete classical path

After S0, F5 and explicit product authorization, start with a CPU-only, offline external Rust consumer. Prove that it can construct aligned data, split rows, fit a transform inside a training fold, fit an ordinary least-squares baseline, predict unseen rows and compute named metrics. Include an incorrect-shape example and an independent replay of Q1. Establish minimal feature and dependency gates here, not in speculative empty crates.

**Exit:** the public example and a second consumer exercise the same fitted-state contract. The leakage mutant fails, row identity is preserved, and a user can trace an error back to a feature or target. Review the API before adding estimators.

### P1 · Regression with uncertainty

Add a Normal model, independent prior and likelihood, explicit fixed noise, a transparent analytic reference, constrained parameters and a NUTS adapter. Preserve warmup, multiple chains, diagnostics and posterior summaries. Demonstrate posterior predictive draws for new rows, including joint uncertainty. Add the known-noise Bayesian linear model on the P0 dataset and use the same held-out scoring path.

**Exit:** Q2 passes deterministic and calibrated stochastic checks. A deliberately poor chain is diagnosed. The example shows why posterior intervals for a mean are not prediction intervals for observations.

### P2 · Train a neural model without owning the loop

Demonstrate a custom CPU module, batches, automatic optimization, validation, a user callback and a resumable checkpoint. A small neural regressor participates in P0 evaluation. Use the Q4 update and resume checks before relying on convergence. Evaluate accelerator support separately; CPU correctness is not a GPU claim.

**Exit:** the three-way comparison is a single runnable analysis. No engine receives held-out training information. Loss conventions, precision and randomness are visible. A custom module trains without changing the trainer. Interrupted training matches the declared replay policy.

### P3 · One probabilistic program, more than one inference strategy

Introduce the smallest site, trace, conditioning and replay semantics needed by Q3. Provide a diagonal Gaussian guide, an explicit ELBO, gradient checks, minibatch scaling, learned parameters and posterior prediction. Fit the P1 model by both sampling and variational inference. Add a small learned guide to force the neural/probabilistic boundary to work.

**Exit:** Q3 passes; the same model can be used for prior prediction, NUTS where eligible, and variational inference. An intentionally incompatible guide gives a useful error. A comparison explains approximation error rather than calling methods interchangeable.

### P4 · Expand by user journey

| Track | Next workflows | Hard cases that must accompany them |
| --- | --- | --- |
| Classical data and preprocessing | Imputation, categorical encoding, scaling, column-wise pipelines, sparse inputs | Unknown categories, nulls versus NaNs, all-missing columns, leakage, schema drift and accidental densification |
| Supervised learning | Regularized linear models, logistic regression, neighbors, trees, ensembles, SVMs, calibration | Imbalance, multiclass labels, ties, nonseparable data, weights, rank deficiency and probability order |
| Unsupervised learning | PCA, clustering, mixture models, anomaly detection | Sign and permutation invariance, repeated eigenvalues, degeneracy and empty clusters |
| Evaluation and search | Stratified, grouped and temporal splits; grid and randomized search; nested evaluation | Group/time leakage, deterministic tie-breaking, failed candidates, metric direction and refitting |
| Bayesian modeling | More distributions, named dimensions, hierarchical effects, GLMs, missing observations and model comparison | Support boundaries, noncentering, divergences, weak identification and observation-level log likelihood |
| Probabilistic programming | Custom guides, nested plates, amortization, mixture marginalization, discrete inference and generative networks | Site collisions, support mismatch, biased gradient estimators, impossible observations and incorrect subsampling |
| Neural training | Data modules, multiple optimizers, mixed precision, schedulers, accumulation, device strategies and distributed execution | Skipped updates, partial batches, overflow, synchronization, state restoration and rank-specific randomness |
| Inspection and exchange | Feature effects, calibration plots as data, diagnostics, portable artifacts and compatibility reports | Incorrect axis metadata, lost preprocessing, version mismatch and training/serving skew |

Choose the next row from user demand, dependency readiness and ability to evaluate it. A new estimator is not complete just because it fits: it must participate in the relevant pipeline, evaluation, error and persistence contracts or clearly state the limitation.

### P5 · Stabilize what people use

Run independent consumer projects against candidate versions. Publish migration guides from named workflows, not a vocabulary list. Freeze only interfaces with more than one real consumer. Exercise reading artifacts from previous releases and document unsupported transitions. Track compile time, binary size and memory along with numerical quality. Define the 1.0 support set by the public matrix, not completion of every P4 idea.

## 10. Integration with Aither

Aither already has a concrete Iris workflow: CSV to features and class IDs, seeded holdout, classifier training, recorded losses, class names, a saved run and predictions. Use that as a compatibility exercise when classification exists. Do not change it to make a new library look compatible.

| Responsibility | Priory | Aither |
| --- | --- | --- |
| Input | Validate estimator requirements; accept suitable in-memory views or explicit conversions | Read files and tables, query data, supply column names, row IDs and label mapping |
| Computation | Fit, transform, predict, sample, diagnose and expose training events | Schedule work, provide resources and record provenance |
| State | Describe fitted preprocessing, model parameters, checkpoints and supported reload behavior | Store immutable runs, manage versions, select a deployable artifact |
| Output | Typed predictions, distributions, metrics and warnings | Present, serve and audit the same results |

First record a baseline from Aither's existing Rust consumer, including the split, class order, feature order, reduction policy, dtype and losses. Then run an **opt-in** adapter on identical inputs. Compare intermediate behavior and prediction order, not just final accuracy. Include artifact reload and a prediction served through the consumer. Measure conversion costs between Arrow, dense arrays and device tensors.

An integration must be reversible: keep the existing Aither path available until a separate Aither review accepts the comparison, migration and rollback. Do not add a reverse dependency from Priory to Aither. Do not couple Priory releases to deployment in `computers`.

Aither already has [Charon/Aeneas extraction](https://github.com/aither-computer/aither/blob/630a0697f6f1b6f1d33a1c749ab6ff3f3637ad04/proofs/check), [Lean axiom audits](https://github.com/aither-computer/aither/blob/630a0697f6f1b6f1d33a1c749ab6ff3f3637ad04/proofs/Audit.lean) and [bounded Kani harnesses](https://github.com/aither-computer/aither/blob/630a0697f6f1b6f1d33a1c749ab6ff3f3637ad04/.github/workflows/kani.yml). Exchange statements, traces and counterexamples, not proof credit. Follow [Factory's comparison plan](https://github.com/aither-computer/factory/blob/d24ad2dc4f0a46addae0d4e0ac1e9a3e03fc819f/verification.md): when commissioned, compare Anneal and Aeneas on identical scalar and borrowed-data obligations. Kani can complement these proofs; Verus uses a distinct proof path and inlean generates Rust from Lean. This design decision neither installs a verifier nor substitutes one for the required Anneal/Lean chain.

### Platform investigations opened from the research pass

These are Aither investigations, not Priory dependencies or approvals to implement. Each asks for a reuse decision and a falsifiable test.

| Aither issue | Boundary |
| --- | --- |
| [#694 · LitData and Litracer](https://github.com/aither-computer/aither/issues/694) | Elastic input replay, range reads and offline I/O traces; Priory only needs a committed cursor. |
| [#695 · LitServe and LitGPT](https://github.com/aither-computer/aither/issues/695) | Continuous batching, backpressure and request isolation during cancellation. |
| [#696 · LitLogger and LitModels](https://github.com/aither-computer/aither/issues/696) | Run event replay and durable checkpoint publication, separate from training state. |
| [#697 · McBackend](https://github.com/aither-computer/aither/issues/697) | Portable chain and draw metadata without flattening diagnostics or leaking observations. |
| [#698 · SkyPilot, Lightning SDK and skills](https://github.com/aither-computer/aither/issues/698) | Job attempts, cancellation, recovery and reconnect semantics. |
| [#699 · LitAI](https://github.com/aither-computer/aither/issues/699) | Gateway fallback, provider authorization and actual model identity. |
| [#700 · pymc_workflow_analyzer](https://github.com/aither-computer/aither/issues/700) | Offline discovery of notebook API usage, separate from observed lineage. |

## 11. Operating and releasing Priory

### Keep priory.land in sync

The public website is separate from factory and library implementation. Every public behavior change includes its documentation and corresponding example in the same review. New specifications ship with a worked example and downloadable model/configuration; material decisions and releases get dated blog posts. Keep proposed APIs distinct from shipped features. Follow the [site build and publication checklist](README.md#keeping-the-site-current) for each accepted public update, including a live check after deployment.

### Checks by cost

| When | Required evidence |
| --- | --- |
| Contract or evaluator change | Independent review, comparison of previous and new verdicts, all affected positive and negative controls, provenance check |
| Product pull request | Focused tests for the changed behavior and callers, public conformance cases, examples, formatting, lint, docs, dependency and feature boundaries |
| Proposed merge | Re-evaluate the combined revision, affected downstream consumers and compatibility claims; detect stale approvals |
| Scheduled | Larger differential cases, stochastic calibration, diagnostic stress, property tests, resource trends and supported device matrix |
| Release candidate | Locked clean build, offline consumer, package contents, semver and artifact compatibility checks, supported matrix, release evidence and rollback rehearsal |

Once the crate exists, test no defaults, defaults, each isolated feature, supported combinations and all features through a separate consumer. Repeat the proof gate for affected configurations; do not infer a minimal build's theorem applies to another backend. Keep heavy CPU math, Python references and GPU toolchains out of the minimal path. Record which checks are required on each supported platform; an unavailable accelerator is not a passing accelerator test.

### Planned Rust targets

[The target inventory](ci/targets.json) is shared by devenv, the [PR matrix](.github/workflows/ci.yml) and the [public roadmap](https://priory.land/docs/#platforms). All 41 initial triples are requirements for the allocation-free base. [Rust's platform tiers](https://doc.rust-lang.org/nightly/rustc/platform-support.html) describe the toolchain, not Priory.

| Environment | Qualification beyond the portable test |
| --- | --- |
| Linux, FreeBSD, Redox and Windows | Exercise each ABI, including glibc vs musl and MinGW vs MSVC. Use s390x for big-endian replay and ARMv7 for 32-bit bounds. |
| macOS, iOS, tvOS, watchOS and visionOS | Record SDK and deployment target. Separate Intel, Apple Silicon, device, translated and simulator evidence. |
| Android | Record NDK, API level, ABI and device or emulator. |
| WebAssembly | Distinguish a browser host, WASI Preview 1, WASI Preview 2 components and the minimal `wasm32v1-none` target. Test missing host services. |
| Bare-metal Arm and RISC-V | Link without `std` or a heap. Measure flash, stack and scratch on the named device or emulator. Record FPU and calling convention. |

The explicitly authorized pre-S0 CI work is limited to build infrastructure, a standalone portability test and the site. It is not a product crate or an F2 evaluator. Every PR must compile a target object and execute the portability cases under that target's data layout. Native host execution is separate. A green interpreter test is not hardware evidence. Once a product manifest exists the same jobs must also build the base, check hosted tests where applicable and run the native suite.

For each capability, record the target triple, feature set and backend. Track toolchain availability, compilation, interpretation, linked consumer, executed target cases and reviewed Anneal/Lean evidence separately. Missing SDKs, runners or verifiers mean unevaluated, not passed. Require the [support criteria](#separate-support-from-progress) before promotion. Never infer optional solver, sampler, Burn or GPU support from the base result.

### Performance is conditional on quality

Write the performance question with the contract, before implementation: name the workload, realistic and boundary sizes, unit of work, baseline, quality oracle and budget for time, memory, copies and allocations. Define an acceptance rule before seeing the result. For deployment include binary size, stack and scratch; for a change to the build include compile time. Compare at the same correctness and verification level. Review any tradeoff explicitly, including a slowdown needed to restore correctness.

Use [CodSpeed](https://codspeed.io/docs/benchmarks/rust) continuously on every PR and `main` push. Use deterministic CPU simulation for isolated CPU work and native elapsed-time measurements for end-to-end, parallel, I/O and device workloads. Never convert simulated work into hardware latency. Test benchmark inputs and outputs independently of the timer, keep setup outside the measured section unless explicitly measuring it, and prevent constant folding. Treat missing cases, unexplained regressions and absent baselines as open evidence, not passes. Do not silently reset the baseline in a performance PR.

Publish reviewed results on [priory.land/benchmarks](https://priory.land/benchmarks/) with workload and source identity, toolchain, target, measurement method, variability, reproduction command and limits. Update the page when the workload, environment or accepted performance changes. Keep historical results identifiable. The CI-only portability benchmarks exercise the measurement path before S0. They do not establish ML throughput, product support, or mathematical correctness.

Compare against the previous accepted Priory revision and a named external reference. Fix the dataset, split, dtype, thread count, backend, initialization policy, quality target and stopping rule. Separate build, load, conversion, compilation, warmup, fitting, inference, serialization and peak memory. Synchronize devices before timing. Alternate runs, retain raw samples and report medians and variability. Invalidate the comparison if the compute environment changes materially.

For Bayesian workloads include gradient evaluations, divergence counts, effective samples per second and time to a target MCSE. For neural workloads include time to a declared validation quality, not only examples per second. For classical workloads distinguish one-off fit, repeated prediction, pipeline preprocessing and search. A change that is faster because it used fewer iterations, weaker precision or leaked data is not an improvement.

Establish budgets from measured baselines. Do not fail a pull request on unexplained shared-runner timing noise. Reproduce suspicious regressions on a controlled runner before changing a threshold. Keep compile-time and dependency growth visible even when runtime improves.

### Release and incident policy

- When [product work is authorized](#7-qualifying-the-factory), start the single public package with `name = "priory"`, `version = "0.0.1"` and `license = "MIT OR Apache-2.0"`. Ship [both license texts](README.md#license-and-first-release). This follows the [Rust project’s licensing convention](https://github.com/rust-lang/rust/blob/master/COPYRIGHT): users can choose a short permissive license or one with an explicit patent grant. It does not relicense upstream material. Check provenance and notices independently. Keep the nonpublishable CI fixture separate.
- Confirm supported platforms, minimum Rust version, versioning policy and security contact before accepting outside contributions or publishing. Verify availability and ownership at publication time. No empty name-reservation crates. The maintainer authorizes the first owner publish separately. [Subsequent releases](https://github.com/aither-computer/priory/issues/13) should evaluate protected `main` merges, publish only approved new versions via crates.io Trusted Publishing and skip ordinary merges. A local login is not a CI credential.
- Pin dependency and reference environments independently. Review new dependencies for maintenance, licensing, unsafe boundaries, default features and transitive cost. Keep public package contents free of research checkouts and restricted data.
- Release only after an external consumer builds the packaged crate and replays the supported examples. Publish the capability matrix, theorem coverage, trusted assumptions, known limitations, migration notes and evidence for the tagged revision. Publishing remains manual until explicitly changed.
- If a scientific error escapes, identify affected capabilities, releases and persisted outputs. Suspend the claim, publish a reproducer and user impact, add the missed negative control, correct the evaluator if needed, and requalify. Explain whether users must retrain, resample, recompute scores or only update a report.
- For a broken release, stop promotion and direct consumers to a known-good version. Consider yanking only with maintainer approval. Retain the historical verdict and correction; do not silently rewrite old results. A rollback of library code cannot repair an already biased posterior.

### Measure the factory itself

Review escaped defects by severity, negative-control misses, flaky verdicts, time from approved contract to accepted evidence, review time, blocked work, rework, resource costs and reference drift. Use these to decide what to automate next. Lines of generated code, number of agents, total issues closed and raw test counts are not measures of scientific reliability.

Avoid a factory larger than its product. If an artifact is never read, remove it. If a step is routinely bypassed, find out what it fails to protect. If a manual review consistently makes the same objective decision, encode that decision and add a counterexample. Keep judgment about user value, model meaning and acceptable risk with people.

## 12. Decisions and first review

### Decisions to make before factory work

| Decision | Proposed starting point | Why it matters now |
| --- | --- | --- |
| What is compatibility? | Named Rust workflows with versioned behavioral contracts and explicit differences | Determines what the evaluator is allowed to certify. |
| Who is first? | A Rust researcher comparing classical, Bayesian and neural approaches locally; Aither as the first integration consumer | Keeps standalone use and platform integration separate. |
| What is the first workflow? | Q1 by hand, then the other three qualification cases before product code | Exercises an evaluator that can reject a numerically impressive but incorrect result. |
| How autonomous is the factory? | Human-approved specifications, isolated implementation, independent grading, [conditional agent merge](#coderabbit-review-and-merge) and human release | Keeps scientific and release decisions distinct from PR integration. |
| Which references count? | One pinned stable version per ecosystem plus analytic cases; require provenance and redistribution review | Prevents moving targets and accidental imports from local research. |
| How much infrastructure? | Local replay, ordinary repository review and CI before orchestration or dashboards | Keeps the process inspectable and cheap to change. |

### Decisions that can wait

- Exact module and feature names, solver choice, numerical precision guarantees and backend API exposure: decide with measured P0–P3 experiments inside the single-crate and minimal-dependency constraints.
- Model language, effects, graph representation and macros: compare ordinary Rust examples against Q2 and Q3 before committing to syntax.
- GPU and distributed execution, Python bindings and automated publishing: require a concrete user, failure mode and owner first.
- Dates, contributor capacity, spend limits and release cadence: set after the manual rehearsal provides real costs. Do not backfill a schedule from a desired feature count.

### First review agenda

1. Agree or amend the compatibility promise and the division of responsibility with Aither.
2. Walk Q1 on paper. Would the proposed evaluator reject the leaky pipeline even with perfect predictions? What evidence would a reviewer need to be convinced?
3. Walk Q2–Q4. Identify which facts are mathematical, which are conventions and which require a pinned upstream run. Assign an independent reviewer for each domain.
4. Decide which actions the factory may take unattended, where evaluation runs, what data it may access and when it must stop.
5. Approve, revise or reject **F0–F1 only**. Review the resulting packets before commissioning an evaluator. Library work still requires S0, F5 and explicit product authorization.

The first success is not a model that fits. It is a reviewer who can explain, reproduce and reject a convincing wrong answer without reading the implementation.
