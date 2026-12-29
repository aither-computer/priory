module RowCommit {
  import Finite as F from "./Finite"

  // One evaluation promises both predictions and a score. Fold IDs start at 1;
  // list offsets start at 0. Each sample names one immutable input record.
  pure val Ids = ["c", "a", "d", "b"]
  pure val Folds = Set(1, 2)
  pure def Members(xs: List[a]): Set[a] = xs.indices().map(i => xs.nth(i))
  pure def Unique(xs: List[str]): bool = xs.length() == Members(xs).size()
  pure def Index(xs: List[str], id: str): int =
    xs.indices().filter(j => xs.nth(j) == id).getOnlyElement()

  type Publication = { pred: List[int], source: List[int], loss: (int, int) }
  type State = {
    sample: str, phase: str, joined: List[int], completion: List[int],
    batches: int -> List[int], published: Publication
  }
  pure val Old: Publication = { pred: [0, 0, 0, 0], source: [1, 2, 1, 2], loss: (218, 4) }
  pure val initial: Set[State] = Set(
    "ordered", "shuffled", "duplicate", "foreign", "width", "stale", "empty", "repeat",
    "overlap", "coverage", "small", "singular", "fail1", "fail2", "both", "scoreFault"
  ).map(name => {
    sample: name, phase: "align", joined: [], completion: [],
    batches: Map(1 -> [], 2 -> []), published: Old
  })

  pure def LabelIds(s: State): List[str] =
    if (s.sample == "ordered") Ids
    else if (Set("duplicate", "width").contains(s.sample)) ["b", "d", "c", "c"]
    else if (s.sample == "foreign") ["b", "d", "c", "z"]
    else ["b", "d", "c", "a"]
  pure def Labels(s: State): List[int] = if (s.sample == "ordered") [1, 3, 8, 12] else [12, 8, 1, 3]
  pure def Width(s: State): int = if (s.sample == "width") 2 else 1
  pure def PlanRevision(s: State): int = if (s.sample == "stale") 6 else 7
  pure val TableRevision = 7
  pure def X(s: State, id: str): int =
    if (id == "b" or (id == "d" and s.sample != "small")) 1 else 0
  pure def Train(s: State, f: int): List[str] =
    if (s.sample == "empty") (if (f == 1) Ids else [])
    else if (s.sample == "small") (if (f == 1) ["c", "a", "d"] else ["b"])
    else if (s.sample == "singular") (if (f == 1) ["c", "a"] else ["d", "b"])
    else if (f == 1 or s.sample == "coverage") ["c", "d"]
    else if (s.sample == "repeat") ["a", "b", "a"]
    else if (s.sample == "overlap") ["a", "d"] else ["a", "b"]
  pure def Test(s: State, f: int): List[str] =
    if (s.sample == "empty") (if (f == 1) [] else Ids)
    else if (s.sample == "small") (if (f == 1) ["b"] else ["d", "a", "c"])
    else if (s.sample == "singular") (if (f == 1) ["b", "d"] else ["a", "c"])
    else if (f == 1) ["b", "a"]
    else if (s.sample == "coverage") ["a", "b"] else ["d", "c"]
  pure def Faults(s: State): Set[int] =
    if (s.sample == "both") Folds else if (s.sample == "fail1") Set(1)
    else if (s.sample == "fail2") Set(2) else Set()

  pure def Align(s: State): State = {
    val result = if (Width(s) != 1) "shape"
      else if (not(Unique(LabelIds(s)))) "duplicateLabel"
      else if (Members(LabelIds(s)) != Members(Ids)) "domain" else "check"
    val joined = if (result == "check")
      Ids.foldl([], (ys, id) => ys.append(Labels(s).nth(Index(LabelIds(s), id))))
      else []
    { ...s, phase: result, joined: joined }
  }
  pure def Partition(s: State, f: int): bool = and {
    Unique(Train(s, f)), Unique(Test(s, f)),
    Members(Train(s, f)) == Members(Ids).exclude(Members(Test(s, f))),
    Members(Test(s, f)).subseteq(Members(Ids))
  }
  pure def FoldError(s: State, f: int): str =
    if (Train(s, f) == [] or Test(s, f) == []) "emptyView"
    else if (not(Partition(s, f))) "partition" else "ok"
  pure def Complete(s: State): bool = {
    val tests = Test(s, 1).concat(Test(s, 2))
    Unique(tests) and Members(tests) == Members(Ids)
  }
  pure def Sized(s: State): bool = Folds.forall(f => Train(s, f).length() >= 2)
  pure def Ranked(s: State): bool =
    Folds.forall(f => Members(Train(s, f)).map(id => X(s, id)).size() >= 2)
  pure def Check(s: State): State = {
    val result = if (PlanRevision(s) != TableRevision) "revision"
      else if (FoldError(s, 1) != "ok") FoldError(s, 1)
      else if (FoldError(s, 2) != "ok") FoldError(s, 2)
      else if (not(Complete(s))) "ownership"
      else if (not(Sized(s))) "size"
      else if (not(Ranked(s))) "rank"
      else "run"
    { ...s, phase: result }
  }

  // A line through a valid training pair interpolates at both x = 0 and x = 1.
  pure def Predict(s: State, f: int, id: str): int = {
    val peer = Members(Train(s, f)).filter(r => X(s, r) == X(s, id)).getOnlyElement()
    s.joined.nth(Index(Ids, peer))
  }
  pure def Finish(s: State, f: int): State = {
    val batches = if (Faults(s).contains(f)) s.batches else
      s.batches.set(f, Test(s, f).foldl([], (ps, id) => ps.append(Predict(s, f, id))))
    { ...s, completion: s.completion.append(f), batches: batches,
      phase: if (s.completion.length() == 1) "collect" else "run" }
  }
  pure def Collect(s: State): State = {
    ...s, phase: if (Faults(s).contains(1)) "fold1"
                 else if (Faults(s).contains(2)) "fold2" else "score"
  }
  pure def Owner(s: State, id: str): int =
    Folds.filter(f => Members(Test(s, f)).contains(id)).getOnlyElement()
  pure def Scatter(s: State, id: str): int = {
    val f = Owner(s, id)
    s.batches.get(f).nth(Index(Test(s, f), id))
  }
  pure def Candidate(s: State): Publication = {
    val pred = Ids.foldl([], (ps, id) => ps.append(Scatter(s, id)))
    val source = Ids.foldl([], (fs, id) => fs.append(Owner(s, id)))
    val error = Ids.indices().fold(0, (a, i) => a + (pred.nth(i) - s.joined.nth(i))^2)
    { pred: pred, source: source, loss: (error, Ids.length()) }
  }
  pure def Score(s: State): State = {
    ...s, phase: if (s.sample == "scoreFault") "scoreError" else "done",
    published: if (s.sample == "scoreFault") s.published else Candidate(s)
  }
  pure def Finished(s: State): bool = not(Set("align", "check", "run", "collect", "score").contains(s.phase))
  pure def Next(s: State): Set[State] =
    if (s.phase == "align") Set(Align(s))
    else if (s.phase == "check") Set(Check(s))
    else if (s.phase == "run") Folds.exclude(Members(s.completion)).map(f => Finish(s, f))
    else if (s.phase == "collect") Set(Collect(s))
    else if (s.phase == "score") Set(Score(s)) else Set(s)

  // Hand oracle: no plan checks, worker lookup or completion-order logic.
  pure val Expected = Map(
    "ordered" -> "done", "shuffled" -> "done", "duplicate" -> "duplicateLabel",
    "foreign" -> "domain", "width" -> "shape", "stale" -> "revision",
    "empty" -> "emptyView", "repeat" -> "partition", "overlap" -> "partition",
    "coverage" -> "ownership", "small" -> "size", "singular" -> "rank",
    "fail1" -> "fold1", "fail2" -> "fold2", "both" -> "fold1", "scoreFault" -> "scoreError"
  )
  pure def Admitted(s: State): bool =
    Set("ordered", "shuffled", "fail1", "fail2", "both", "scoreFault").contains(s.sample)
  pure def Aligned(s: State): bool = s.phase == "check" implies s.joined == [1, 3, 8, 12]
  pure def Preflight(s: State): bool = not(Admitted(s)) implies and {
    s.completion == [], s.batches == Map(1 -> [], 2 -> []),
    Set("align", "check", Expected.get(s.sample)).contains(s.phase)
  }
  pure def BatchOrder(s: State): bool = and {
    Members(s.completion).contains(1) implies s.batches.get(1) ==
      (if (Set("both", "fail1").contains(s.sample)) [] else [8, 1]),
    Members(s.completion).contains(2) implies s.batches.get(2) ==
      (if (Set("both", "fail2").contains(s.sample)) [] else [12, 3])
  }
  pure def Verdict(s: State): bool = Finished(s) implies and {
    s.phase == Expected.get(s.sample),
    Admitted(s) implies Set([1, 2], [2, 1]).contains(s.completion)
  }
  pure def Atomic(s: State): bool = s.phase != "done" implies s.published == Old
  pure def Result(s: State): bool = s.phase == "done" implies
    s.published == { pred: [3, 1, 12, 8], source: [2, 1, 2, 1], loss: (40, 4) }
  pure def safe(s: State): bool = and {
    F::require("Aligned", Aligned(s), s), F::require("Preflight", Preflight(s), s),
    F::require("BatchOrder", BatchOrder(s), s), F::require("Verdict", Verdict(s), s),
    F::require("Atomic", Atomic(s), s), F::require("Result", Result(s), s)
  }
  pure def Returns(s: State): bool = Finished(s)
  pure def done(s: State): bool = Returns(s)

  // At most align, check, two completions, collect and score.
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 87, 7)),
    assert(F::progress(initial, Next, done, 6))
  }
}
