module Pipeline {
  import Finite as F from "./Finite"

  // Q1: one feature, two interleaved folds. IDs are not positions or sort keys.
  pure val Input = ["c", "a", "e", "b", "d"]
  pure val Y = Map("c" -> 1, "a" -> 5, "e" -> 9, "b" -> 13, "d" -> 17)
  pure val Folds = Set(1, 2)
  pure val Terminal = Set("complete", "splitError", "shapeError")
  type Scaler = { rows: List[str], mu: int, ss: int, n: int }
  type Model = { rows: List[str], bias: int, cross: int, norm: int }
  type Prediction = { id: str, fold: int, dx: int, num: int, den: int }
  type State = {
    lastX: int, reversed: bool, scenario: str, phase: str,
    scales: int -> Scaler, models: int -> Model, batches: int -> List[Prediction],
    out: List[Prediction], mse: List[int]
  }

  pure val initial: Set[State] = Set(8, 800).map(x => Bool.map(rev =>
    Set("ok", "repeat", "overlap", "width").map(kind => {
      lastX: x, reversed: rev, scenario: kind, phase: "check",
      scales: Map(), models: Map(), batches: Map(), out: [], mse: []
    })).flatten()).flatten()

  pure def X(s: State, r: str): int =
    if (r == "d") s.lastX else Map("c" -> 0, "a" -> 2, "e" -> 4, "b" -> 6).get(r)
  pure def Ids(rows: List[str]): Set[str] = rows.indices().map(i => rows.nth(i))
  pure def Train(s: State, f: int): List[str] =
    if (f == 2) ["b", "d"]
    else if (s.scenario == "overlap") ["c", "a", "e", "b"] else ["c", "a", "e"]
  pure def Test(s: State, f: int): List[str] =
    if (f == 2) ["e", "c", "a"]
    else if (s.scenario == "repeat") ["b", "b"]
    else if (s.reversed) ["d", "b"] else ["b", "d"]
  pure def Width(s: State, f: int): int = if (f == 1 and s.scenario == "width") 2 else 1
  pure def ValidSplit(s: State): bool = {
    val tests = Test(s, 1).concat(Test(s, 2))
    and {
      tests.length() == Input.length(), Ids(tests) == Ids(Input),
      Folds.forall(f => Ids(Train(s, f)) == Ids(Input).exclude(Ids(Test(s, f))))
    }
  }

  // Means are integral for valid fits. Carry variance as ss / n and the
  // standardized slope as cross * sqrt(ss / n) / norm until the root cancels.
  pure def Scale(s: State, rows: List[str]): Scaler = {
    val mu = rows.foldl(0, (a, r) => a + X(s, r)) / rows.length()
    val ss = rows.foldl(0, (a, r) => a + (X(s, r) - mu)^2)
    { rows: rows, mu: mu, ss: ss, n: rows.length() }
  }
  pure def Line(s: State, rows: List[str], scale: Scaler): Model = {
    val bias = rows.foldl(0, (a, r) => a + Y.get(r)) / rows.length()
    val products = rows.foldl(0, (a, r) => a + (X(s, r) - scale.mu) * (Y.get(r) - bias))
    val norm = rows.foldl(0, (a, r) => a + (X(s, r) - scale.mu)^2)
    { rows: rows, bias: bias, cross: products, norm: norm }
  }
  pure def Point(s: State, f: int, r: str): Prediction = {
    val m = s.models.get(f)
    val dx = X(s, r) - s.scales.get(f).mu
    { id: r, fold: f, dx: dx, num: m.bias * m.norm + m.cross * dx, den: m.norm }
  }
  // The Q1 pair shares a denominator. This is not the pooled CV score.
  pure def HoldoutMSE(ps: List[Prediction]): List[int] = [
    ps.foldl(0, (a, p) => a + (p.num - Y.get(p.id) * p.den)^2),
    ps.length() * ps.head().den^2
  ]

  pure def CheckSplit(s: State): State = {
    ...s, phase: if (ValidSplit(s)) "run" else "splitError"
  }
  pure def FitScaler(s: State, f: int): State = {
    ...s, scales: s.scales.put(f, Scale(s, Train(s, f)))
  }
  pure def FitOLS(s: State, f: int): State = {
    ...s, models: s.models.put(f, Line(s, Train(s, f), s.scales.get(f)))
  }
  pure def Predict(s: State, f: int): State =
    if (Width(s, f) != 1) { ...s, phase: "shapeError" }
    else {
      val ps = Test(s, f).foldl([], (acc, r) => acc.append(Point(s, f, r)))
      { ...s, batches: s.batches.put(f, ps) }
    }
  pure def Assemble(s: State): State = {
    val ps = s.batches.get(1).concat(s.batches.get(2))
    val ordered = Input.foldl([], (acc, r) => acc.append(ps.select(p => p.id == r).head()))
    { ...s, phase: "complete", out: ordered, mse: HoldoutMSE(s.batches.get(1)) }
  }
  pure def Next(s: State): Set[State] =
    if (s.phase == "check") Set(CheckSplit(s))
    else if (s.phase == "run") {
      if (s.batches.keys() == Folds) Set(Assemble(s))
      else Folds.exclude(s.batches.keys()).map(f =>
        if (not(s.scales.keys().contains(f))) FitScaler(s, f)
        else if (not(s.models.keys().contains(f))) FitOLS(s, f)
        else Predict(s, f))
    } else if (Terminal.contains(s.phase)) Set(s) else Set()

  // Independent hand answers. Fold 2 trains on x = 6, lastX with y = 13, 17.
  pure def Radius(s: State): int = if (s.lastX == 8) 1 else 397
  pure def Center(s: State, f: int): int = if (f == 1) 2 else 6 + Radius(s)
  pure def Energy(s: State, f: int): int = if (f == 1) 8 else 2 * Radius(s)^2
  pure def TrainingIds(f: int): List[str] = if (f == 1) ["c", "a", "e"] else ["b", "d"]
  pure def FitIsolation(s: State): bool = and {
    s.batches.keys().subseteq(s.models.keys()), s.models.keys().subseteq(s.scales.keys()),
    s.scales.keys().subseteq(Folds),
    s.scales.keys().forall(f => and {
      s.scales.get(f) == { rows: TrainingIds(f), mu: Center(s, f),
                           ss: Energy(s, f), n: TrainingIds(f).length() },
      Ids(s.scales.get(f).rows).intersect(Ids(Test(s, f))) == Set()
    }),
    s.models.keys().forall(f => s.models.get(f) == {
      rows: TrainingIds(f), bias: if (f == 1) 5 else 15,
      cross: if (f == 1) 16 else 4 * Radius(s), norm: Energy(s, f)
    })
  }
  pure def CorrectPoint(s: State, p: Prediction, r: str, f: int): bool = and {
    p.id == r, p.fold == f, p.den > 0, p.dx == X(s, r) - Center(s, f),
    if (f == 1) p.num == p.den * (1 + 2 * X(s, r))
    else p.num * Radius(s) == p.den * (13 * Radius(s) + 2 * (X(s, r) - 6))
  }
  pure def BatchOrder(s: State): bool = s.batches.keys().forall(f => {
    val request = Test(s, f)
    val ps = s.batches.get(f)
    ps.length() == request.length() and
      request.indices().forall(i => CorrectPoint(s, ps.nth(i), request.nth(i), f))
  })
  pure def RowIdentity(s: State): bool =
    if (s.phase == "complete") and {
      s.batches.keys() == Folds, s.out.length() == Input.length(),
      Input.indices().forall(i => CorrectPoint(s, s.out.nth(i), Input.nth(i), if (i < 3) 2 else 1)),
      s.mse.length() == 2, s.mse.nth(1) > 0,
      s.mse.nth(0) == s.mse.nth(1) * (if (s.lastX == 8) 0 else 1254528)
    } else s.out == [] and s.mse == []
  pure def FailureBoundary(s: State): bool = and {
    Set("repeat", "overlap").contains(s.scenario) implies
      (Set("check", "splitError").contains(s.phase) and s.scales == Map()),
    s.scenario == "width" implies not(s.batches.keys().contains(1)),
    s.phase == "shapeError" implies s.models.keys().contains(1),
    Terminal.contains(s.phase) implies s.phase ==
      (if (s.scenario == "ok") "complete" else if (s.scenario == "width") "shapeError" else "splitError")
  }
  pure def safe(s: State): bool = and {
    F::require("FitIsolation", FitIsolation(s), s), F::require("BatchOrder", BatchOrder(s), s),
    F::require("RowIdentity", RowIdentity(s), s), F::require("FailureBoundary", FailureBoundary(s), s)
  }
  pure def Returns(s: State): bool = Terminal.contains(s.phase)
  pure def done(s: State): bool = Returns(s)

  // At most one split check, three actions per fold and one assembly.
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 156, 9)),
    assert(F::progress(initial, Next, done, 8))
  }
}
