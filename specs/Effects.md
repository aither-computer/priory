# Effects: one guide draw, three model scores

First pass over nine checkouts. Paths below are relative to `research/`. Keep Pyro for the execution semantics and NumPyro as an independent implementation to compare against, not as a required backend. None of these nine needs a separate Aither platform integration: even the forecasting example is a metric case, not a serving or experiment service.

| Checkout | Decision | Evidence and use |
| --- | --- | --- |
| `pyro` | Keep | `pyro/pyro/pyro/infer/enum.py::get_importance_trace` traces a callable guide before replaying the model and validating the pair. Adopt separate traces, not a merged map in which the prior can disappear. |
| `numpyro` | Keep | `pyro/numpyro/numpyro/handlers.py::replay.process_message` distinguishes plate indices, latent samples and already observed sites. `pyro/numpyro/test/test_handlers.py::test_subsample_replay` exercises a different model seed. Preserve row identity across replay; do not require JAX or identical random sequences. |
| `funsor` | Extract | `pyro/funsor/funsor/sum_product.py::partial_sum_product` groups factors by named plate membership. `pyro/funsor/test/test_sum_product.py::test_partial_sum_product_scale_1` compares scaling with repeating just the plated factor; `_scale_3` covers nested scales. Retain these independent oracles, not a symbolic interpreter for scalar VI. |
| `brmp` | Extract | `pyro/brmp/brmp/design.py::code_terms` and `coef_names` connect ordered interactions to design columns. `pyro/brmp/tests/test_brm.py::test_fitted_on_new_data` exercises training contrasts on data missing a level. Preserve that prediction case in fitted preprocessing; skip the formula language and Python code generators. |
| `pyro-api` | Extract | `pyro/pyro-api/pyroapi/dispatch.py::pyro_backend` swaps shared module bindings and seeds execution. `pyro/pyro-api/test/test_dispatch.py::test_not_implemented` and `test_mcmc_interface` expose capability gaps, including an expected NumPyro signature failure. Keep the same-model capability matrix, not process-global dispatch or expected failures as passes. |
| `Pyro-M5-Starter-Kit` | Extract | `pyro/Pyro-M5-Starter-Kit/evaluate.py::m5_backtest` computes scale from history before the forecast boundary. `pyro/Pyro-M5-Starter-Kit/test_evaluate.py::test_weighted_scale_metric` compares with and without leading inactive days. Use a synthetic series to test scale and leakage, not the competition pipeline. |
| `datasets` | Drop | Data only; no README, source or tests in this checkout. `pyro/datasets/UCBadmit.csv` holds aggregate counts and `pyro/datasets/polyphonic/` contains pickles. Neither is needed for Q3. Use the two explicit observations below; assess provenance separately for any later benchmark. |
| `pyro-models` | Drop | `pyro/pyro-models/README.md` documents generated Pyro 0.3 examples and changed priors. `pyro/pyro-models/pyro_models/load.py::load` imports model files dynamically; `pyro/pyro-models/tests/test_models.py::main` chooses one model and exits inside the fit loop. Replace as a correctness oracle with analytic cases and Pyro's model/guide validation tests. |
| `pyroed` | Drop | `pyro/pyroed/pyroed/constraints.py::Function` and `pyro/pyroed/test/test_constraints.py::test_function` concern batched feasibility predicates for discrete design, not log-density or guide semantics. Use Pyro's own inference tests rather than taking on an application-specific optimizer. |

## What the bounded contract checks

[Effects.qnt](Effects.qnt) specializes PLAN Q3 to `mu ~ Normal(0,1)`, conditionally independent `y = [1,3]` with unit noise, and a guide `Normal(m, exp(s))`. Enumerate `m` in `{0,1,2}` and `s = k ln(2)` for `k` in `{0,1}`. For each base value `e` in order `-1,+1`, draw `z = m + exp(s)e` once and replay it against the full plate, row 1 alone, then row 2 alone. These are controlled comparisons, not three independent draws. A separate trace is created for each model execution.

| Python evidence | Action and falsifiable property | Prospective `priory` module and mandatory Anneal/Lean obligation |
| --- | --- | --- |
| `pyro/pyro/pyro/poutine/trace_struct.py::Trace.add_node`; `pyro/pyro/tests/infer/test_valid_models.py::test_variable_clash_in_guide_error` and `test_variable_clash_in_model_error` | `TraceGuide`, `Replay`, `FailClosed`: a second `mu` in either trace ends that execution with the corresponding error and no score. One occurrence in each is legal. | `effects::trace`: prove fresh sample insertion preserves all existing bindings; duplicate insertion cannot overwrite or produce a score. This is not a ban on repeated parameter access. |
| `pyro/pyro/pyro/poutine/replay_messenger.py::ReplayMessenger._pyro_sample`, `pyro/pyro/pyro/poutine/condition_messenger.py::ConditionMessenger._pyro_sample`, `pyro/pyro/pyro/poutine/runtime.py::default_process_message`; `pyro/pyro/tests/poutine/test_poutines.py::ReplayHandlerTests.test_replay_full_repeat` | `Replay`, `Condition`, `TraceOrder`: the model gets the guide value, not a new sample. Only selected observation rows are bound and they retain their supplied values. | `effects::replay`: prove matching latent substitution preserves the model distribution and conditioned values, requires no fresh latent draw, and leaves the guide immutable. |
| `pyro/pyro/pyro/util.py::check_model_guide_match`; `pyro/pyro/tests/infer/test_valid_models.py::test_model_guide_dim_mismatch_error` and `test_model_guide_shape_mismatch_error` | `Validate`, `FailClosed`: an event of shape `[1]` is not a scalar `[]`, even though both hold one number. Check after replay, before scoring, as in validation-enabled `get_importance_trace`. | `effects::validate`: prove accepted traces agree on event axes separately from plate axes; propagate site identity on failure. Only the rank mismatch is modeled here. |
| `pyro/pyro/pyro/poutine/subsample_messenger.py::SubsampleMessenger._process_message`, `pyro/pyro/pyro/poutine/trace_struct.py::Trace.log_prob_sum`, `pyro/pyro/pyro/infer/trace_elbo.py::Trace_ELBO.loss`; `pyro/numpyro/test/test_handlers.py::test_subsample_gradient` | `Particle`, `Score`, `EachLoss`, `PlateAverage`, `ExactPair`: the weight is `2 / batch_size` on the likelihood alone. Both singleton scores and derivatives average to the full result at the same draw. NumPyro's analogous test has a **local** latent; Q3 deliberately makes `mu` global. | `effects::plate` and `vi::elbo`: prove scope-local weighting, one prior and one guide contribution per particle, and the finite-sum identity for uniform minibatches. Prove the reparameterized quadratic derivatives over the reals separately from numeric backend checks. |

`Particle` stores twice the negative ELBO contribution, omitting only a common Normal constant. The two integer fields `poly` and `log2` denote `poly + log2 * ln(2)`:

```text
z^2 + (2 / batch_size) * sum((y_i - z)^2) - e^2 - 2 k ln(2)
```

`EachLoss` expands the two rows independently, so swapping the singleton results cannot hide behind a correct average. `ExactPair` sums the two doubled full-data derivatives and compares with four times the analytic derivatives `3m - 4` and `3 exp(2s) - 1`. At the origin these are `-4, 2`; omitting guide entropy loses the `-1`. Scaling the global prior breaks `PlateAverage` for nonzero `z`. `Stop` permits stuttering only after completion or a classified rejection. The two base values integrate this quadratic exactly, not arbitrary guides.

## Checking the contract

Run `check_quint Effects` with the [replay helper](README.md#replaying-the-specifications). The 24 initial choices cover all six parameter pairs and four scenarios. `exhaustiveTest` checks 234 distinct states in 27 layers, including the initial layer. Under weak fairness of the whole `Next` step, `Returns` requires completion or classified rejection. The longest successful path has two guide registrations and six replays of four steps each, so the progress check follows 26 nonstuttering steps without pruning revisits.

Use `check_quint Effects edit` separately for each negative control. Change only the indicated expression, leaving the checks intact.

| Where | Replace | With | First detector |
| --- | --- | --- | --- |
| `TraceGuide` | `phase: "DuplicateGuide"` | `phase: "Replay"` | `FailClosed` on reaching `Score` after a duplicate |
| `Replay` | `Map("mu" -> s.guide.get("mu"))` | `Map("mu" -> (s.guide.get("mu") + 1))` | `TraceOrder` on the first replay |
| `Particle` | `val prior = Square(z)` | `val prior = w * Square(z)` | `EachLoss` after the first singleton with nonzero `z` |
| `Particle` | `dm: slope` | `dm: w * slope` | `PlateAverage` after both singletons |
| `Particle` | `ds: slope * Sigma(s) * noise - 2` | `ds: slope * Sigma(s) * noise` | `ExactPair` at completion |

For example, at `m=0`, `k=1`, the first sign gives `z=-2`. Doubling the global prior changes the first singleton's `poly` from 21 to 25. `EachLoss` catches this before the second singleton is scored.

## Feature and proof boundary

Use additive features within **one** `priory` package. `effects` adds named sites, fit-local traces, conditioning, replay and plate scopes over shared probability types, independently of any optimizer. `vi` enables `effects` and adds guides, ELBO estimation and fit-local learned parameters. A neural guide can compose with optional neural support; it should not force that dependency onto scalar models. Neither feature implies a second package, Python runtime, or general symbolic engine.

This is a bounded specification, not verification of Python or Rust. Before accepting Rust, require Anneal/Lean refinement of the trace transitions and score algebra, then independent numerical comparisons for floating-point reduction and autodiff. The model uses event metadata rather than actual vector tensors, explicit row sets rather than random index generation, and analytic pathwise derivatives rather than `Trace_ELBO._differentiable_loss_particle`'s general surrogate. It does not cover conflicting handlers, missing or auxiliary sites, same-rank shape mismatches, nested or local plates, masks, enumeration, parameter updates, convergence, or posterior prediction. Those behaviors require separate mappings before parity claims.
