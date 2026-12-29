module RefitScore {
  import Finite as F from "./Finite"

  // One feature, two training points on y = 2x + 1. All z values are integral.
  type Params = str -> int
  type Prediction = { id: str, value: int }
  type State = { warm: bool, lastX: int, order: List[str], width: int, labels: List[str],
    phase: str, scaler: Params, line: Params, batch: List[Prediction], score: List[int] }
  pure val Old = Map("n" -> 2, "mean" -> 1, "variance" -> 1, "sigma" -> 1)
  pure def X(s: State): Params = Map("b" -> 6, "d" -> s.lastX)
  pure val Y = Map("b" -> 13, "d" -> 17)
  pure val Ends = Set("done", "shapeError", "alignmentError")
  pure val initial: Set[State] = tuples(Set(false, true), Set(-2, 8),
    Set(["b","d"], ["d","b"]), Set(1, 2),
    Set(["b","d"], ["d","b"], ["b","b"], ["b"], ["b","x"]))
    .map(((warm, lastX, order, width, labels)) =>
      { warm: warm, lastX: lastX, order: order, width: width, labels: labels,
        phase: "fit", scaler: if (warm) Old else Map(), line: Map(), batch: [], score: [] })

  pure def Refit(s: State): State = {
    val lo = 10
    val hi = 14
    val center = (lo + hi) / 2
    { ...s, phase: "solve", scaler: Map("n" -> 2, "mean" -> center,
      "variance" -> ((lo-center)^2 + (hi-center)^2) / 2, "sigma" -> (hi-lo) / 2) }
  }
  pure def Z(s: State, x: int): int = (x - s.scaler.get("mean")) / s.scaler.get("sigma")
  pure def Solve(s: State): State = { ...s, phase: "predict",
    line: Map("offset" -> (21 + 29) / 2, "slope" -> (29-21) / (Z(s, 14)-Z(s, 10))) }
  pure def Predict(s: State): State =
    if (s.width != 1) { ...s, phase: "shapeError" }
    else { ...s, phase: "align", batch: s.order.foldl([], (acc, id) => acc.append(
      { id: id, value: s.line.get("offset") + s.line.get("slope") * Z(s, X(s).get(id)) })) }
  pure def ErrorAt(s: State, i: int): int = {
    val j = s.labels.indices().filter(k => s.labels[k] == s.batch[i].id).getOnlyElement()
    (s.batch[i].value - Y.get(s.labels[j]))^2
  }
  pure def Score(s: State): State = {
    val labelIds = s.labels.indices().map(i => s.labels[i])
    if (s.labels.length() == 2 and labelIds == Y.keys())
      { ...s, phase: "done", score: [ErrorAt(s, 0) + ErrorAt(s, 1), 2] }
    else { ...s, phase: "alignmentError" }
  }
  pure def Next(s: State): Set[State] =
    if (s.phase == "fit") Set(Refit(s))
    else if (s.phase == "solve") Set(Solve(s))
    else if (s.phase == "predict") Set(Predict(s))
    else if (s.phase == "align") Set(Score(s))
    else if (Ends.contains(s.phase)) Set(s) else Set()

  pure def FreshFit(s: State): bool = and {
    s.phase != "fit" implies s.scaler == Map("n" -> 2, "mean" -> 12, "variance" -> 4, "sigma" -> 2),
    not(Set("fit", "solve").contains(s.phase)) implies s.line == Map("offset" -> 25, "slope" -> 4),
  }
  pure def RequestOrder(s: State): bool =
    if (Set("align", "done", "alignmentError").contains(s.phase)) and {
      s.width == 1, s.batch.length() == 2,
      Set(0, 1).forall(i => s.batch[i] == { id: s.order[i], value: 2 * X(s).get(s.order[i]) + 1 }),
    } else s.batch == []
  pure def AlignedLoss(s: State): bool = and {
    Ends.contains(s.phase) implies s.phase ==
      (if (s.width == 2) "shapeError"
       else if (Set(["b","d"], ["d","b"]).contains(s.labels)) "done" else "alignmentError"),
    if (s.phase == "done") s.score == [if (s.lastX == -2) 400 else 0, 2] else s.score == [],
  }
  pure def safe(s: State): bool = and {
    F::require("FreshFit", FreshFit(s), s),
    F::require("RequestOrder", RequestOrder(s), s),
    F::require("AlignedLoss", AlignedLoss(s), s),
  }
  pure def Returns(s: State): bool = Ends.contains(s.phase)
  pure def done(s: State): bool = Returns(s)
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 360, 5)),
    assert(F::progress(initial, Next, done, 4)),
  }
}
