/// Q3: replay one global guide draw in three fresh model traces per sign.
module Effects {
  import Finite as F from "./Finite"

  type Loss = { poly: int, log2: int, dm: int, ds: int }
  type State = {
    m: int, k: int, scenario: str, phase: str,
    guide: str -> int, model: str -> int, obs: int -> int, scores: List[Loss]
  }

  pure val Data = Map(1 -> 1, 2 -> 3)
  pure val Batches = List(Set(1, 2), Set(1), Set(2))
  pure val Errors = Set("DuplicateGuide", "DuplicateModel", "EventMismatch")
  pure val Terminal = Errors.union(Set("Complete"))
  pure val Scenarios = Set("ok", "twiceGuide", "twiceModel", "vector")
  pure val initial: Set[State] = 0.to(2).map(m => 0.to(1).map(k =>
    Scenarios.map(scenario => {
      m: m, k: k, scenario: scenario, phase: "Guide",
      guide: Map(), model: Map(), obs: Map(), scores: List()
    })).flatten()).flatten()

  // Score indices are zero-based; observation IDs remain 1 and 2.
  pure def Step(s: State): int = s.scores.length()
  pure def Base(t: int): int = if (t < 3) -1 else 1
  pure def Sigma(s: State): int = 2 ^ s.k
  pure def Square(x: int): int = x * x
  pure def GuideEvent(s: State): List[int] = if (s.scenario == "vector") List(1) else List()
  pure val ModelEvent: List[int] = List()

  pure def TraceGuide(s: State): State =
    if (s.guide.keys().contains("mu")) { ...s, phase: "DuplicateGuide" }
    else {
      ...s, guide: Map("mu" -> (s.m + Sigma(s) * Base(Step(s)))),
      phase: if (s.scenario == "twiceGuide") "Guide" else "Replay"
    }

  pure def Replay(s: State): State =
    if (s.model.keys().contains("mu")) { ...s, phase: "DuplicateModel" }
    else {
      ...s, model: Map("mu" -> s.guide.get("mu")),
      phase: if (s.scenario == "twiceModel") "Replay" else "Observe"
    }

  pure def Condition(s: State): State = {
    ...s, obs: Batches.nth(Step(s) % 3).mapBy(i => Data.get(i)), phase: "Validate"
  }
  pure def Validate(s: State): State = {
    ...s, phase: if (GuideEvent(s) == ModelEvent) "Score" else "EventMismatch"
  }

  // Twice negative ELBO up to the common Normal constant. Division is exact;
  // ds differentiates with respect to log(sigma), not the grid index k.
  pure def Particle(s: State): Loss = {
    val z = s.model.get("mu")
    val rows = s.obs.keys()
    val w = 2 / rows.size()
    val left = if (rows.contains(1)) z - s.obs.get(1) else 0
    val right = if (rows.contains(2)) z - s.obs.get(2) else 0
    val prior = Square(z)
    val likelihood = w * (Square(left) + Square(right))
    val noise = (s.guide.get("mu") - s.m) / Sigma(s)
    val slope = 2 * (z + w * (left + right))
    { poly: prior + likelihood - Square(noise), log2: -2 * s.k,
      dm: slope, ds: slope * Sigma(s) * noise - 2 }
  }

  pure def Score(s: State): State = {
    val scores = s.scores.append(Particle(s))
    val n = scores.length()
    { ...s, scores: scores, model: Map(), obs: Map(),
      guide: if (n == 3 or n == 6) Map() else s.guide,
      phase: if (n == 6) "Complete" else if (n == 3) "Guide" else "Replay" }
  }
  pure def Stop(s: State): Set[State] = if (Terminal.contains(s.phase)) Set(s) else Set()
  pure def Next(s: State): Set[State] =
    if (s.phase == "Guide") Set(TraceGuide(s))
    else if (s.phase == "Replay") Set(Replay(s))
    else if (s.phase == "Observe") Set(Condition(s))
    else if (s.phase == "Validate") Set(Validate(s))
    else if (s.phase == "Score") Set(Score(s))
    else Stop(s)

  pure def TraceOrder(s: State): bool = and {
    Step(s) <= 6,
    (s.phase == "Complete") == (Step(s) == 6),
    Set("Replay", "Observe", "Validate", "Score").contains(s.phase) implies s.guide != Map(),
    Set("Observe", "Validate", "Score").contains(s.phase) implies s.model != Map(),
    s.guide != Map() implies s.guide == Map("mu" -> (s.m + (1 + s.k) * Base(Step(s)))),
    s.model != Map() implies s.model == s.guide,
    if (Set("Validate", "Score", "EventMismatch").contains(s.phase))
      s.obs == Batches.nth(Step(s) % 3).mapBy(i => Data.get(i))
    else s.obs == Map(),
  }
  pure def FailClosed(s: State): bool = and {
    s.scenario != "ok" implies (s.scores == List() and s.phase != "Score"),
    Terminal.contains(s.phase) implies s.phase == (
      if (s.scenario == "twiceGuide") "DuplicateGuide"
      else if (s.scenario == "twiceModel") "DuplicateModel"
      else if (s.scenario == "vector") "EventMismatch"
      else "Complete"),
  }

  // Unroll the likelihood independently of Batches, Data and the replayed z.
  pure def EachLoss(s: State): bool = s.scores.indices().forall(t => {
    val z = s.m + (1 + s.k) * Base(t)
    val left = Square(1 - z)
    val right = Square(3 - z)
    val dataTerm = if (t == 1 or t == 4) 2 * left
                   else if (t == 2 or t == 5) 2 * right else left + right
    val loss = s.scores.nth(t)
    loss.poly == Square(z) + dataTerm - 1 and loss.log2 == -2 * s.k
  })
  pure def PlateAverage(s: State): bool = Set(0, 3).forall(t => {
    if (t + 3 > Step(s)) true else {
      val full = s.scores.nth(t)
      val left = s.scores.nth(t + 1)
      val right = s.scores.nth(t + 2)
      and {
        left.poly + right.poly == 2 * full.poly, left.log2 + right.log2 == 2 * full.log2,
        left.dm + right.dm == 2 * full.dm, left.ds + right.ds == 2 * full.ds,
      }
    }
  })
  // The two doubled full-data scores sum to four times the expectation.
  pure def ExactPair(s: State): bool =
    if (s.phase != "Complete") true else {
      val minus = s.scores.nth(0)
      val plus = s.scores.nth(3)
      and {
        minus.poly + plus.poly == 2 * (3 * (Square(s.m) + Square(1 + s.k)) - 8 * s.m + 9),
        minus.dm + plus.dm == 4 * (3 * s.m - 4),
        minus.ds + plus.ds == 4 * (3 * Square(1 + s.k) - 1),
      }
    }
  pure def safe(s: State): bool = and {
    F::require("TraceOrder", TraceOrder(s), s),
    F::require("FailClosed", FailClosed(s), s),
    F::require("EachLoss", EachLoss(s), s),
    F::require("PlateAverage", PlateAverage(s), s),
    F::require("ExactPair", ExactPair(s), s),
  }
  pure def Returns(s: State): bool = Terminal.contains(s.phase)
  pure def done(s: State): bool = Returns(s)

  // Two guide registrations and six four-step model replays at most.
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 234, 27)),
    assert(F::progress(initial, Next, done, 26))
  }
}
