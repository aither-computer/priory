# Priory

- Start with [the plan](PLAN.md) and [factory charter](specs/Charter.md). Respect the current admission gate. The Rust harness in `ci/` is not authorization to build the library or evaluator. Treat `research/` as read-only reference material; never execute or publish it.
- Use Graphify for indexed callers and dependencies, then verify against the pinned sources. Keep [traceability and retirement evidence](specs/README.md#source-tracing-and-retirement) outside the graph. A missing edge never authorizes deletion.
- Correctness and formal verification first, performance a close second. Preserve the independent oracle and negative controls. Distinguish bounded TLC checks, Rust tests, proofs and hardware evidence. Measure changed hot paths at matched quality and report time and memory tradeoffs.
- One public crate, additive features, minimal dependencies. Keep the base usable without `std` or a heap. `ci/targets.json` owns the target list.
- Use devenv and the [documented checks](README.md). Update affected specs, examples and `priory.land` together. Never deploy PR artifacts or expose credentials to candidate code.
- Work through PRs. Address CodeRabbit and Graphify findings with fixes or evidence. After pushing fixes, comment `@graphify review` for a fresh review. Merge only assigned work with current CodeRabbit approval, a completed Graphify review, all checks passing, no unresolved threads and no outstanding human decisions. Never bypass protections or force approval. Merging is not release authorization.
