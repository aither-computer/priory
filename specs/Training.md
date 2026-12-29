# Training: resume the experiment, not just the weights

First-pass proposal for **Q4** in [PLAN.md](../PLAN.md). The three primary references answer different questions: who advances training, which samples were consumed, and how measurements accumulate. [Training.qnt](Training.qnt) covers only the first question for two one-batch epochs. The arithmetic is hand-derived, not a claim about an executed upstream run.

## Checkout decisions

Each row is rooted at `research/lightning-ai/<checkout>/`. Keep means consult for subsequent contracts, Extract means record the narrow case and then archive, Drop means no ongoing reference needed, and Aither means investigate outside Priory. These are scope decisions, not age or deletion claims.

| Checkout | Decision | Evidence and recommendation |
| --- | --- | --- |
| `pytorch-lightning` | Keep | `docs/source-pytorch/common/checkpointing_basic.rst` distinguishes module loading from `Trainer.fit(ckpt_path=...)`. Use the loop and restore tests below to specify completed updates, validation and full-state restart, not Python checkpoint serialization. |
| `litData` | Keep | `src/litdata/streaming/dataloader.py` `StreamingDataLoader.state_dict` records dataset, epoch, yielded samples and worker position. `tests/streaming/test_dataloader.py` `test_resume_parallel_dataset` compares subsequent items after reload. Model the consumed cursor, not prefetched work. Topology changes can realign the cursor in `load_state_dict`; do not infer exact replay from uniqueness alone. |
| `torchmetrics` | Keep | `src/torchmetrics/regression/mse.py` `MeanSquaredError.update/compute` sums squared errors and counts before division. `tests/unittests/regression/test_mean_error.py` `TestMeanError.test_mean_error_class` includes a scikit-learn comparison. Share the reducer across workflows; unequal batch sizes expose averaging batch means. This is MSE, not Q4's half squared loss. |
| `litgpt` | Extract | `litgpt/pretrain.py` `fit` separates `iter_num` from `step_count` and gates validation and saves on completed accumulation. `tests/test_pretrain.py` `test_pretrain` checks step directories and validation counts. Retain a microbatch-versus-update case, not a transformer stack. |
| `tutorials` | Extract | `lightning_examples/basic-gan/gan.py` `GAN.training_step` toggles optimizers, does manual backward and steps generator then discriminator. Use as the counterexample to a trainer that always takes an extra automatic step; exclude dataset and notebook tooling. |
| `dl-fundamentals` | Extract | `unit05-lightning/exercises/solutions/2_custom-callback/training.py` `CustomCallback.on_validation_epoch_end` compares training and validation accuracy. Retain the observation point before metric reset; replace the course's global list with explicit per-run observer state. |
| `lightning-thunder` | Drop | `thunder/__init__.py` `jit` traces PyTorch callables and caches specializations; `thunder/tests/test_jit_general.py` `test_jitting_through_opaque_torch_symbols_error` exercises unsupported operations. A Rust trainer needs backend capability errors, not a Python compiler. |
| `litperf` | Drop | `litperf/perf_timer.py` `PerfTimer.mark/print_report` times adjacent host marks. Use a monotonic Rust clock with explicit device synchronization when needed; host intervals alone cannot certify completed device work. |
| `litracer` | Drop | `litparser/parse.go` `TimestampToMicros` infers units by magnitude; `litparser/parse_test.go` `TestOldSecondsLogConverts` covers legacy logs. Prefer explicit timestamp units in native events. Revisit only for an actual LitData log import. |
| `probot` | Drop | `src/auto-cc/auto-cc-bot.ts` `runBotForLabels` edits issue and PR bodies on label events. Use repository-native reviewer routing, not a write-capable bot in a training or proof workflow. |
| `LitLogger` | Aither | `src/litlogger/experiment.py` `Experiment._rebuild_state` restores series and files; `tests/integrations/test_standalone_lifecycle.py` `test_resume_experiment` checks stream identity and sequential steps. Investigate deduplication after replay. A remote log offset is not an optimizer cursor. |
| `LitModels` | Aither | `src/litmodels/integrations/checkpoints.py` `ModelManager._worker_loop` queues registry work and warns on failures; `tests/integrations/test_checkpoints.py` `test_lightning_checkpoint_callback` checks local and remote removals. Require durable upload acknowledgement before evicting the last local recovery point. |
| `LitServe` | Aither | `src/litserve/loops/continuous_batching_loop.py` `DefaultContinuousBatchingLoop.step` pairs tokens with request IDs by zip. `tests/unit/test_batch.py` `test_batch_size_mismatch` rejects incorrect ordinary unbatch cardinality. Test the same guarantee for streaming, including cancelled requests; keep HTTP and worker queues out of prediction. |
| `litAI` | Aither | `src/litai/llm.py` `LLM.sync_chat` iterates models and retries; `tests/test_llm.py` `test_fallback_models` exercises failover. Study explicit provider authorization and actual-model provenance, not silent substitutions in reproducible runs. |
| `sdk` | Aither | `README.md` describes clients generated from a shared API. `python/lightning_sdk/_api/jobs_service.py` `JobsServiceClient.route_lightning_ai_job_stop` distinguishes acceptance from termination. Check that clients wait for terminal state before releasing resources. |
| `skills` | Aither | `lightning-jobs/job_progress/tracker.py` `on_line` handles reconnect replay; `tests/test_progress.py` `test_reconnect_replay_is_ignored` and `test_stall_then_recovery` distinguish stalls from rollback. Extract read-only monitoring cases, not third-party agent instructions. |
| `skypilot` | Aither | `sky/jobs/recovery_strategy.py` `FailoverStrategyExecutor.recover` retries the current region before broader failover. `tests/smoke_tests/test_managed_job.py` `test_managed_jobs_recovery_kubernetes_multinode` exercises pod loss. Separate job attempts from experiment identity and require a valid checkpoint on relaunch. |

A second use for **litData** belongs to Aither: `lightning-ai/litData/rust/litdata-rs/src/ldv2/planner.rs` `RangePlannerConfig` distinguishes cloud and local read coalescing. Compare bytes fetched per requested byte and peak memory for sparse reads before considering a storage integration. Priory needs ordered sample IDs and a cursor, not that PyO3 extension or a cloud account.

## The bounded experiment

Use automatic optimization, one CPU weight, one row `(x=2, y=1)` per epoch, no sanity validation, accumulation, dampening, weight decay or scheduler. Evaluate the same numerical input once after each update. This deliberately measures state changes, not generalization. Start `w = v = 0`. With `r = 2w - 1`, compute `loss = r²/2`, `g = 2r`, then `v = v/2 + g`, `w = w - v/10`. Validation observes the **new** weight without taking a step.

| Step | Loss before | Gradient | New velocity | New weight | Validation loss |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.5 | -2 | -2 | 0.2 | 0.18 |
| 2 | 0.18 | -1.2 | -2.2 | 0.42 | 0.0128 |

Weights, gradients and velocity are integers in hundredths; losses are in ten-thousandths. `Batch` computes the pre-update loss and gradient. `Optimize` commits the new velocity, weight and step together. `Validate` appends the post-update loss. At the first epoch boundary there are three alternatives:

1. `ContinueRun` proceeds directly to batch 2.
2. `Interrupt` with a `Full` image saves and clears live state. `Restore` must recover `(step=1, w=20, v=-200, valid=[1800])` before batch 2. The external `events` sequence survives but never supplies inputs to the next step.
3. `Interrupt` with a `Weights` image retains only weight and progress metadata. `Reject` must stop before any mutation of fresh training state or additional batch. A faulty restore that invents zero momentum would reach `0.32`, not `0.42`; `Progress` catches the missing velocity at restore, before the wrong update.

`Ordered` compares every trace prefix with the six hand-worked events, including step identities. `Progress` checks independent live state against completed updates and validations, so a duplicate validation cannot hide behind a correct last weight. `ExactScale` checks divisibility and cleared gradients. `CheckpointIntegrity` checks the full image and the rejection path. Under weak fairness of `Next`, `Terminates` requires completion or explicit rejection; only terminal states have an explicit idle transition. Administrative interrupts and restores are not logical training events. No claim of bitwise floating-point equality follows.

### Replay and controls

Use [the replay helper](README.md#replaying-the-specifications) to run `check_quint Training` (15 distinct states, depth 9). The longest path takes eight moves: six logical events, one interrupt and one restore. For each control run `check_quint Training edit` on a fresh copy and check the named predicate, not just the exit status.

| Fault | Change in the scratch module | First failure |
| --- | --- | --- |
| Count a batch as an update | In `Batch`, add `live: { ...s.live, step: s.live.step + 1 }` to the returned state. | `Progress` at batch 1 |
| Validate the initial weight | In `Validate`, replace `Loss(s.live.w)` with `Loss(0)`. | `Ordered` at validation 1 |
| Lose momentum on restart | In `Restore`, replace `live: data` with `live: { ...data, v: 0 }`. | `Progress` on full restore |
| Load weights before rejecting | In `Reject`, add `live: { ...Fresh, w: 20 }` to the returned state. | `Progress` at rejection |

## Python to Quint to Rust and Lean

Public anchor: `lightning-ai/pytorch-lightning/src/lightning/pytorch/trainer/trainer.py` `Trainer.fit` and `Trainer.save_checkpoint`. In the table, `src/` and `tests/` are relative to `research/lightning-ai/pytorch-lightning/`. Use one proposed additive `training` feature in **`priory`**. The names below are internal module boundaries, not more packages. Reuse shared row identities and metric reducers; enabling a neural backend must not change the CPU contract or require a platform connection.

| Python evidence | Model boundary | Prospective Rust ownership and mandatory Anneal/Lean obligation |
| --- | --- | --- |
| `src/lightning/pytorch/core/module.py` `LightningModule.training_step`, `configure_optimizers`, `optimizer_step`; `src/lightning/pytorch/loops/optimization/automatic.py` `Closure.closure`, `_AutomaticOptimization._optimizer_step` | `Batch`, `Optimize`, `ExactScale` abstract the closure's loss, gradient clearing and backward pass, then one completed update. The Q4 optimizer equation is a fixture, not a Lightning default. | `training::module` supplies the loss; `training::optim` owns momentum. Prove the integer transition refines the rational equation under divisibility and range hypotheses. Prove no completed step without a corresponding batch. |
| `src/lightning/pytorch/loops/training_epoch_loop.py` `_TrainingEpochLoop.advance`, `on_advance_end`, `global_step`; `src/lightning/pytorch/loops/evaluation_loop.py` `_EvaluationLoop._evaluation_step` | `Validate`, `Ordered`, `Progress`: batch-end precedes scheduled validation; step counts optimizer completions. Only the logical order, not every callback, appears in the trace. | `training::trainer` orders transitions and exposes observations. Prove validation preserves weight, optimizer and progress count while appending exactly one observation. Prove legal traces by induction on completed one-batch epochs. |
| `src/lightning/pytorch/trainer/connectors/checkpoint_connector.py` `_CheckpointConnector.dump_checkpoint`, `restore_loops`, `restore_optimizers_and_schedulers`; `tests/tests_pytorch/models/test_restore.py` `test_trainer_properties_restore_ckpt_path` | `Interrupt`, `Restore`, `Reject`, `CheckpointIntegrity`. Loop state matters, not just the top-level `global_step`. For ordinary optimizer restoration, missing optimizer state raises `KeyError`. | `training::checkpoint` distinguishes resumable state from inference weights. Prove full round-trip identity and rejection before live mutation. That atomic rejection is a Priory requirement, not an assertion that Python rolls back earlier loads. |
| `tests/tests_pytorch/loops/test_training_epoch_loop.py` `test_no_val_on_train_epoch_loop_restart`, `test_resume_mid_epoch_warning` | `ContinueRun` versus `Restore`: no extra validation on restart. One batch per epoch makes the next epoch the entire data cursor. | `training::trainer` and `training::checkpoint`: for deterministic inputs, prove restoring a completed prefix then executing the suffix yields the same state and logical events as uninterrupted execution. Preserve validation history explicitly; do not assume Lightning serializes every logger. |

**Unmapped:** distinct shuffled rows and worker prefetch, mid-epoch interruption, partial accumulation, manual optimization, skipped updates, RNG streams, schedulers, stateful callbacks, sanity checks, best-versus-last selection, corrupt or incompatible artifacts, interrupted writes, test/predict, distributed ranks and device precision. These need separate contracts. Model checking this finite trace does not verify an implementation, the serializer, a backend kernel or any upstream repository. Require reviewed Anneal/Lean refinement and independent numerical evidence before making those claims.
