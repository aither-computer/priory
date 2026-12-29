module Metrics {
  import Finite as F from "./Finite"

  // BinaryAccuracy(global) on two uneven shards, merged in either order.
  pure val Rows = 1.to(4)
  pure val Actual = Map(1 -> 1, 2 -> 0, 3 -> 1, 4 -> 0)
  pure val Shards = Set("short", "long")
  pure def Batch(shard: str): Set[int] = if (shard == "short") Set(1) else Set(2, 3, 4)
  pure val Kinds = Set("tp", "tn", "fp", "fn")
  pure val Zero = Kinds.mapBy(_ => 0)
  type State = { predicted: int -> int, phase: str, pending: Set[str],
    counts: str -> int, result: List[int], epoch: int }
  pure val initial: Set[State] = Rows.setOfMaps(Set(0, 1)).map(p => {
    predicted: p, phase: "update", pending: Shards, counts: Zero, result: [], epoch: 1
  })

  pure def Label(s: State, i: int): int =
    if (s.epoch == 1) s.predicted.get(i) else 1 - s.predicted.get(i)
  pure def Bucket(s: State, i: int): str =
    if (Label(s, i) == 1) { if (Actual.get(i) == 1) "tp" else "fp" }
    else { if (Actual.get(i) == 0) "tn" else "fn" }
  pure def Delta(s: State, shard: str): str -> int =
    Kinds.mapBy(k => Batch(shard).filter(i => Bucket(s, i) == k).size())
  pure def Merge(s: State, shard: str): State = {
    val delta = Delta(s, shard)
    { ...s, pending: s.pending.exclude(Set(shard)),
      counts: Kinds.mapBy(k => s.counts.get(k) + delta.get(k)) }
  }
  pure def Compute(s: State): State = {
    val correct = s.counts.get("tp") + s.counts.get("tn")
    val total = correct + s.counts.get("fp") + s.counts.get("fn")
    { ...s, result: [correct, total], phase: if (s.epoch == 1) "reset" else "done" }
  }
  pure def Reset(s: State): State = {
    ...s, epoch: 2, phase: "update", pending: Shards, counts: Zero, result: []
  }
  pure def Next(s: State): Set[State] =
    if (s.phase == "update") {
      if (s.pending == Set()) Set(Compute(s)) else s.pending.map(shard => Merge(s, shard))
    } else if (s.phase == "reset") Set(Reset(s))
    else if (s.phase == "done") Set(s) else Set()

  // Independent row scans: neither oracle uses the reducer's Bucket or Delta.
  pure def Seen(s: State): Set[int] = Rows.exclude(s.pending.map(shard => Batch(shard)).flatten())
  pure def ExactCounts(s: State): bool = {
    val seen = Seen(s)
    and {
      s.counts.get("tp") == seen.filter(i => Actual.get(i) == 1 and Label(s, i) == 1).size(),
      s.counts.get("tn") == seen.filter(i => Actual.get(i) == 0 and Label(s, i) == 0).size(),
      s.counts.get("fp") == seen.filter(i => Actual.get(i) == 0 and Label(s, i) == 1).size(),
      s.counts.get("fn") == seen.filter(i => Actual.get(i) == 1 and Label(s, i) == 0).size(),
    }
  }
  pure def BatchEquivalent(s: State): bool =
    if (s.phase == "update") s.result == []
    else s.pending == Set() and s.result == [Rows.filter(i => Label(s, i) == Actual.get(i)).size(), 4]
  pure def safe(s: State): bool = and {
    F::require("ExactCounts", ExactCounts(s), s),
    F::require("BatchEquivalent", BatchEquivalent(s), s),
  }
  pure def Finishes(s: State): bool = s.phase == "done"
  pure def done(s: State): bool = Finishes(s)
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 160, 8)),
    assert(F::progress(initial, Next, done, 7)),
  }
}
