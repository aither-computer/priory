# TR-RESUME-001 · Resume the experiment, not just its weights

Revision 1 · F1 / Q4 · maintainer decides. [Lightning release record](../QualificationReferences.md#q4) · [worked example](https://priory.land/examples/resume-training/) · [limits](../Charter.md#fac-04-manual-limits). Grade the [synthetic reports](reports.md) before opening the [review](review.md).

## Contract

Two epochs, one scalar training batch and one validation batch per epoch, all `(x,y)=(2,1)`. No sanity validation, decay, accumulation, scheduler or randomness. Start `step=0,w=v=0,history=[]`. In each epoch record `B(epoch,loss,gradient)` at the old weight for `loss = (wx−y)²/2`. Apply exactly `v ← v/2 + gradient`, `w ← w − v/10`, increment step once and report `U(step,v,w)`. Validate without updates: append the new loss and emit `V(step,loss)`. Retain the logical event stream outside the process. Report final live `(step,w,v,history)`.

After the first validation either continue, or interrupt and clear all live state. For a full checkpoint record the entire live tuple, restore it in a fresh process and report restored state before proceeding. For a weights export record `(step,w)` only: reject as `IncompleteCheckpoint` before modifying fresh state or doing more work. No final trained output on rejection; show the live tuple at rejection. This atomic rejection and explicit history are Priory requirements, not Lightning guarantees.

Each row is an exact decimal observation. Check revision and required fields first (insufficient evidence if missing or stale), then ordered events, saved and restored state at their boundaries, error timing and terminal state. First violation is a behavior mismatch, otherwise pass. Restore markers are not training events. No partial interruption, file encoding, tolerance or failure policy outside these three paths.

## Boundaries

[Training.tla](../Training.tla) uses hundredths for state and ten-thousandths for loss. [Configuration](../Training.cfg) includes termination under weak fairness. In `Restore` alone replace `live' = image.data` by `live' = [image.data EXCEPT !.v = 0]`; expect `Progress` at restore, before an incorrect second update. For a restart property pair an uninterrupted trace with each allowed checkpoint path. Shrink a lost-momentum discrepancy to the validated first step and one remaining update. Include weights rejection separately. For Lean prove full state restoration preserves the next logical suffix and rejection preserves fresh state; Anneal must check actual counter increments, image validation and event ordering. No proof of a floating-point optimizer or file integrity.

**Execution boundary, not a change to grading.** F1 is arithmetic on paper. The future fresh-process rehearsal targets a hosted CPU with `std`, process launch and a parent-owned transport. Each worker owns its live tuple; the parent retains a separate immutable snapshot and ordered event log across worker exit. Restore into fresh state, never a borrowed alias of the old worker. No shared address space, filesystem, network or device is required by the contract. An in-process reset alone does not demonstrate process recovery. Compare identical two-step work and validation history, measuring optimizer, process and checkpoint costs separately; report bytes and peak live memory at restoration. No measured result or serialization claim.
