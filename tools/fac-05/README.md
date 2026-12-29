# FAC-05 · Offline evidence evaluator

[Commission](https://github.com/aither-computer/priory/issues/7#issuecomment-7979184472) · [accepted six-deck inventory](../../specs/README.md#f1-review). This is an internal F2 candidate, not a library feature, protected grader, reference runner or F2 admission. It uses the Node 22 standard library already in devenv. No package install, network access, Git history or research checkout is needed by the evaluator.

## Replay from the repository root

Prepare the locked [devenv site profile](../../README.md#pick-up-the-factory-on-another-machine) before disconnecting. From a clean checkout with that environment cached:

```sh
devenv --offline --profile site shell -- node tools/fac-05/replay.mjs
```

The default operation **calibrates the evaluator**. It expands the public reports, grades all 63, then opens the pinned grading records and compares by packet, deck revision and letter. `disagreements: []` and exit 0 mean the evaluator agrees with every locked verdict. The bundle itself is deliberately *not* conforming: 20 pass, 33 behavior mismatches and 10 insufficient reports. A correct, timely rejection counts as a pass. Check the first divergence and not just totals.

Inside that same prepared shell:

```sh
node tools/fac-05/test.mjs
(
  set -eu
  work=$(mktemp -d)
  trap 'rm -rf -- "$work"' EXIT
  node tools/fac-05/replay.mjs --emit > "$work/evidence.json"
  node tools/fac-05/replay.mjs --grade "$work/evidence.json"
)
```

`--emit` writes the public input, not a verdict. `--grade FILE` grades a supplied complete bundle **without opening grading records**. It returns 0 only for 63 passes, 1 for a nonpassing bundle (including the emitted example), 2 for a command, file, decoding or reference failure. Treat an absent or invalid receipt, signal or timeout as a failed invocation even if a wrapper returns success. Run one worker, outside any candidate tree, with an external 60-second and 512 MiB limit per invocation. Pass only a staged regular file in an isolated directory. Do not give a privileged process a candidate-controlled path.

A missing supplied file, non-directory path component or symlink at the final component means `insufficient evidence`. A missing tool-owned input, permission failure or I/O outage means `infrastructure failure`. Stage in a private directory as above: the no-follow check covers the last component, not the parent path.

## Version 1

The compact UTF-8 JSON input uses positional arrays, not objects whose duplicate keys could be overwritten. The reference example is `--emit`. There are no executable expressions, implicit defaults or file references in submitted data.

```text
["priory.fac05.input/1", acceptedCommit, [record, ...]]
record = [packet, deckRevision, letter, reportedRevision, [field, ...]]
field  = [name, value, ...]
```

- Use strings for every scalar, including revisions. The accepted commit is the full immutable revision in [contracts.mjs](contracts.mjs). The first three record fields identify an assigned case and its fixed inputs; the fourth is the revision actually observed. `"0"` cannot satisfy `"1"`. Reject stale bundles, unexpected IDs, duplicates, substitutions and omissions before scoring; record order is immaterial. Field order **is** material. `null` denotes an absent observation, never zero. The grade first checks completeness, then the first differing observation in contract order.
- Numeric values are exact signed decimal or integer strings (leading decimal point allowed) or fractions with a positive integer denominator (leading zeros are allowed, so `2/06` equals `1/3`). No scientific notation, non-finite values, tolerances or binary rounding. Compare by BigInt cross multiplication. Input files are limited to 256 KiB, identities to 32 characters, scalar observations to 48 characters and fields to 16 payload entries. Only the fixed six decks and case layouts are supported. A repeated event is not a duplicate case.
- `priory.fac05.result/1` contains the aggregate `verdict` and either a structural `reason` or `counts` and manifest-ordered `results`. Each result names `packet@revision/letter`; discrepancies identify the field and zero-based payload index (event and component for nested traces), with exact expected and actual values on mismatch. A null side on a length mismatch denotes the end of a reported sequence. Missing evidence takes precedence over behavioral mismatch in the bundle summary. Use the individual results for diagnosis.
- `provenance` binds the F1 revision, runtime, platform, architecture and SHA-256 of the exact input bytes, evaluator sources and pinned contracts, reports, four Quint modules and `Finite.qnt`. The evaluator hashes these inputs; it does not run Quint. [The manifest change](https://github.com/aither-computer/priory/issues/6#issuecomment-8197103594) reopens independent evidence, not the grading rules. Calibration also binds the locked reviews. Each multi-file digest hashes sorted `sha256sum` lines (`hex`, two spaces, relative path, LF) rooted at this directory or `specs/`. Changed references stop the replay; there is no learn/update-key mode. Record the candidate Git revision and invocation externally. `cost` reports elapsed milliseconds after module loading through grading (before output) and process peak RSS in KiB, not ML performance. Keep measurements separate from verdicts.
## What to inspect independently

[public.mjs](public.mjs) is a hand transcription of report shorthand, not a parser for arbitrary Markdown. Review it against the pinned original reports **and both addenda**. It supplies no answer key. The reference side in [contracts.mjs](contracts.mjs) derives observations from inputs, not the submitted rows. The two sides meet in [grade.mjs](grade.mjs).

| Packet | Representation and discriminator |
| --- | --- |
| [Pipeline](../../specs/CL-PIPELINE-001/README.md) | `fit1/2` list scaler IDs, line IDs, mean, population variance, standardized intercept and signed square `b × abs(b)` of the standardized slope. This injective real encoding retains sign without irrational rounding. `batch1/2` and `public` each carry their own ID order and values; `folds` follows public order. For width rejection, `otherFold` is empty if no other work ran, or carries the completed second fit and batch. Stopped runs retain ordered error and publication observations. `transform:b:4/s` uses the report’s symbolic notation. |
| [Posterior](../../specs/BY-POSTERIOR-001/README.md) | Analytic fields follow the contract. `warmup` gives raw indices by chain; draws are chain, retained index, raw index and scaled latent. Each pair gives two `cNrM` sources before the scaled predictions. A shared value is not proof of shared identity. |
| [Guide replay](../../specs/VI-REPLAY-001/README.md) | `guide±1` records the site, shape and latent (positive suffix `1`); each model row records site, shape, source, data selection and `(p,l,dm,ds)`. Check individual terms before the ordinary mean. Invalid traces record ordered actions and the rejection boundary. |
| [Training](../../specs/TR-RESUME-001/README.md) | Prefix and suffix contain ordered `B`, `U`, `V` tuples. State rows flatten `(step,w,v,history...)`; three entries mean an observed empty history, `[null]` means missing evidence. Weights carry only step and weight. An explicitly empty suffix is observed, unlike an unrecorded suffix. Never infer the suffix from the final state. |

## Verification limits

The [focused tests](test.mjs) first replay concrete regressions, then exhaust the declared finite variations without randomness or discards: cyclic permutations, omissions and substitutions at each bundle position, both holdout values and orders across split/width cases, second-noise flips for each pair and first sign, both guide scales and signs, and restart with one through five additional updates. Preserve a failing bundle before minimizing. Restore unrelated rows one at a time while retaining the full manifest and the same first diagnostic. Keep both original and smallest failing observations. The single duplicate update, same-value wrong source, swapped singletons and inverted-rank batch are permanent witnesses independent of generation.

Review obligations: a complete indexed bundle is a bijection onto the required case IDs; reordering independent records preserves grades; rational equality preserves results; no incomplete record passes; the first differing event survives later agreement. These are finite tests and derivations, not a proof of the JavaScript implementation. The linked packet models check different bounds. Neither public keys nor matching hashes authenticate a worker or show that a submitted trace faithfully describes execution. Require independent review before admission; do not modify the locked references to resolve a discrepancy.
