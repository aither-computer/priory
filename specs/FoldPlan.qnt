module FoldPlan {
  import Finite as F from "./Finite"

  // Plan and row positions are zero-based. Dataset identities are distinct by contract.
  pure val Rows = 0.to(4)
  pure val Folds = Set(0, 1)
  pure val Ids = ["c", "a", "e", "b", "d"]
  type Plan = List[List[int]]
  type Job = { fit: List[str], request: List[str] }
  type State = { nTargets: int, train: Plan, test: Plan, phase: str, jobs: List[Job] }
  pure val Trains = Set(
    [[0,1,2], [3,4]], [[2,0,1], [4,3]], [[0,1,2,0], [3,4]], [[0,1,2], [3,3,4]],
    [[0,1,2], [3]], [[0,1,2], [3,4,1]], [[0,1,2], [3,5]], [[0,1,2], [3,-1]])
  pure val Tests = Set(
    [[3,4], [2,0,1]], [[4,3], [2,0,1]], [[3,3], [2,0,1]], [[3,4], [2,0,3]],
    [[3,4], [2,0]], [[3,4], [2,0,1,1]], [[3,-1], [2,0,1]], [[3,5], [2,0,1]])
  pure val initial: Set[State] = tuples(Set(4, 5), Trains, Tests).map(((n, train, test)) =>
    { nTargets: n, train: train, test: test, phase: "preflight", jobs: [] })

  pure def Members(xs: List[int]): Set[int] = xs.indices().map(i => xs[i])
  pure def Valid(s: State): bool = {
    val tests = s.test[0].concat(s.test[1])
    and {
      tests.length() == Rows.size(), Members(tests) == Rows,
      Folds.forall(f => and {
        Members(s.train[f]) == Rows.exclude(Members(s.test[f])),
        s.train[f].length() == Members(s.train[f]).size(),
      }),
    }
  }
  pure def Preflight(s: State): State = { ...s,
    phase: if (s.nTargets != Ids.length()) "shapeError" else if (Valid(s)) "dispatch" else "splitError" }
  pure def View(xs: List[int]): List[str] = xs.foldl([], (acc, r) => acc.append(Ids[r]))
  pure def Dispatch(s: State): State = { ...s, phase: "ready",
    jobs: range(0, 2).foldl([], (jobs, f) => jobs.append(
      { fit: View(s.train[f]), request: View(s.test[f]) })) }
  pure def Finished(s: State): bool = Set("ready", "shapeError", "splitError").contains(s.phase)
  pure def Next(s: State): Set[State] =
    if (s.phase == "preflight") Set(Preflight(s))
    else if (s.phase == "dispatch") Set(Dispatch(s))
    else if (Finished(s)) Set(s) else Set()

  // Independent oracle: count per-position ownership without set subtraction.
  pure def Count(xs: List[int], r: int): int = xs.indices().filter(i => xs[i] == r).size()
  pure def Exact(s: State): bool = and {
    Rows.forall(r => and {
      Count(s.test[0], r) + Count(s.test[1], r) == 1,
      Folds.forall(f => Count(s.train[f], r) + Count(s.test[f], r) == 1),
    }),
    Folds.forall(f => {
      val xs = s.train[f].concat(s.test[f])
      xs.indices().forall(i => Rows.contains(xs[i]))
    }),
  }
  pure def NoEarlyFit(s: State): bool = and {
    s.phase != "ready" implies s.jobs == [],
    s.phase != "preflight" implies
      (if (s.nTargets != 5) s.phase == "shapeError"
       else if (Exact(s)) Set("dispatch", "ready").contains(s.phase) else s.phase == "splitError"),
  }
  pure def OrderedViews(s: State): bool = s.phase == "ready" implies and {
    s.jobs.indices() == Folds,
    Folds.forall(f => and {
      s.jobs[f].fit.length() == s.train[f].length(),
      s.jobs[f].request.length() == s.test[f].length(),
      s.train[f].indices().forall(i => s.jobs[f].fit[i] == Ids[s.train[f][i]]),
      s.test[f].indices().forall(i => s.jobs[f].request[i] == Ids[s.test[f][i]]),
    }),
  }
  pure def safe(s: State): bool = and {
    F::require("NoEarlyFit", NoEarlyFit(s), s),
    F::require("OrderedViews", OrderedViews(s), s),
  }
  pure def Returns(s: State): bool = Finished(s)
  pure def done(s: State): bool = Returns(s)
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 260, 3)),
    assert(F::progress(initial, Next, done, 2)),
  }
}
