module MergeCheck {
  import Finite as F from "./Finite"

  type Counts = str -> int
  pure val Kinds = Set("tp", "fp", "tn", "fn")
  pure val MaxRows = 4
  pure val Start = Map("tp" -> 1, "fp" -> 0, "tn" -> 0, "fn" -> 0)
  pure val Cases = Map(
    "valid" -> Map("tp" -> 0, "fp" -> 2, "tn" -> 0, "fn" -> 1),
    "short" -> Map("tp" -> 1, "fp" -> 0, "tn" -> 0),
    "negative" -> Map("tp" -> 1, "fp" -> -1, "tn" -> 1, "fn" -> 0),
    "large" -> Map("tp" -> 0, "fp" -> 2, "tn" -> 2, "fn" -> 0),
    "empty" -> Kinds.mapBy(k => 0))
  type State = { scenario: str, phase: str, counts: Counts, cached: List[int] }
  pure val initial: Set[State] = Cases.keys().map(c =>
    { scenario: c, phase: "merge", counts: Start, cached: [1, 1] })
  pure def Total(c: Counts): int = c.get("tp") + c.get("fp") + c.get("tn") + c.get("fn")
  pure def Valid(delta: Counts, counts: Counts): bool =
    if (delta.keys() != Kinds) false
    else Kinds.forall(k => delta.get(k) >= 0) and Total(delta) <= MaxRows - Total(counts)

  pure def Merge(s: State): State = {
    val delta = Cases.get(s.scenario)
    if (Valid(delta, s.counts))
      { ...s, counts: Kinds.mapBy(k => s.counts.get(k) + delta.get(k)),
        cached: [], phase: "compute" }
    else { ...s, phase: "rejected" }
  }
  pure def Compute(s: State): State = { ...s, phase: "done",
    cached: [s.counts.get("tp") + s.counts.get("tn"), Total(s.counts)] }
  pure def Stopped(s: State): bool = Set("rejected", "done").contains(s.phase)
  pure def Next(s: State): Set[State] =
    if (s.phase == "merge") Set(Merge(s))
    else if (s.phase == "compute") Set(Compute(s))
    else if (Stopped(s)) Set(s) else Set()

  pure def AtomicMerge(s: State): bool =
    if (s.phase == "merge") s.counts == Start and s.cached == [1, 1]
    else if (Set("short", "negative", "large").contains(s.scenario))
      s.phase == "rejected" and s.counts == Start and s.cached == [1, 1]
    else Set("compute", "done").contains(s.phase) and
      s.counts == (if (s.scenario == "empty") Start
                   else Map("tp" -> 1, "fp" -> 2, "tn" -> 0, "fn" -> 1))
  pure def FreshCache(s: State): bool = and {
    s.phase == "compute" implies s.cached == [],
    s.phase == "done" implies s.cached == [1, if (s.scenario == "empty") 1 else 4],
  }
  pure def safe(s: State): bool = and {
    F::require("AtomicMerge", AtomicMerge(s), s),
    F::require("FreshCache", FreshCache(s), s),
  }
  pure def Returns(s: State): bool = Stopped(s)
  pure def done(s: State): bool = Returns(s)
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 12, 3)),
    assert(F::progress(initial, Next, done, 2)),
  }
}
