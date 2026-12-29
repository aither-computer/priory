/// Q2: partition each chain, then condition both future rows on one draw.
module Posterior {
  import Finite as F from "./Finite"

  pure val Chains = 2
  pure val Tune = 1
  pure val Draws = 2
  pure val ChainIds = 0.to(Chains - 1)
  pure val Rows = Set(1, 2)
  pure val Total = Chains * Draws
  // Values are scaled by three. Finite choices carry no probabilities.
  pure val Latents = Set(1, 5)
  pure val NoisePairs = Rows.setOfMaps(Set(-1, 1))

  type Point = { chain: int, iteration: int, tuning: bool, mu3: int }
  type Trace = int -> List[Point]
  type Row = { source: (int, int), y3: int }
  type Prediction = { chain: int, draw: int, mu3: int, obs: int -> Row }
  type State = {
    phase: str, saveWarmup: bool, conflict: bool,
    raw: Trace, warmup: Trace, posterior: Trace,
    innovations: List[int -> int], predictions: List[Prediction]
  }

  pure val EmptyChains: Trace = ChainIds.mapBy(_ => List())
  pure val initial: Set[State] = Bool.map(save => Bool.map(conflict => {
    phase: "sampling", saveWarmup: save, conflict: conflict,
    raw: EmptyChains, warmup: EmptyChains, posterior: EmptyChains,
    innovations: List(), predictions: List()
  })).flatten()

  // Chain progress is independent. A tuning value can equal a kept value.
  pure def Record(s: State, c: int): Set[State] = {
    val chain = s.raw.get(c)
    val i = chain.length()
    val values = if (i < Tune) Set(1) else Latents
    values.map(m => {
      val point = { chain: c, iteration: i, tuning: i < Tune, mu3: m }
      { ...s, raw: s.raw.set(c, chain.append(point)) }
    })
  }
  pure def Publish(s: State): State = {
    ...s, phase: "ready",
    warmup: if (s.saveWarmup) ChainIds.mapBy(c => s.raw.get(c).slice(0, Tune)) else EmptyChains,
    posterior: ChainIds.mapBy(c => s.raw.get(c).slice(Tune, Tune + Draws))
  }
  // A request to both sample and freeze mu rejects before consuming noise.
  pure def Request(s: State): State = {
    ...s, phase: if (s.conflict) "rejected" else "predicting"
  }
  pure def PredictPair(s: State): Set[State] = {
    val i = s.predictions.length()
    val c = i / Draws
    val d = i % Draws
    val point = s.posterior.get(c).nth(d)
    NoisePairs.map(e => {
      val rows = Rows.mapBy(r => {
        source: (point.chain, point.iteration), y3: point.mu3 + 3 * e.get(r)
      })
      val pair = { chain: c, draw: d, mu3: point.mu3, obs: rows }
      { ...s, phase: if (i + 1 == Total) "done" else "predicting",
        innovations: s.innovations.append(e), predictions: s.predictions.append(pair) }
    })
  }

  pure def Next(s: State): Set[State] =
    if (s.phase == "sampling") {
      val pending = ChainIds.filter(c => s.raw.get(c).length() < Tune + Draws)
      if (pending == Set()) Set(Publish(s)) else pending.map(c => Record(s, c)).flatten()
    } else if (s.phase == "ready") Set(Request(s))
    else if (s.phase == "predicting" and s.predictions.length() < Total) PredictPair(s)
    else if (s.phase == "done" or s.phase == "rejected") Set(s)
    else Set()

  pure def TraceShape(s: State): bool = and {
    Set("sampling", "ready", "predicting", "done", "rejected").contains(s.phase),
    s.raw.keys() == ChainIds, s.warmup.keys() == ChainIds, s.posterior.keys() == ChainIds,
    ChainIds.forall(c => {
      val chain = s.raw.get(c)
      chain.length() <= Tune + Draws and chain.indices().forall(j => {
        val p = chain.nth(j)
        and {
          p.chain == c, p.iteration == j, p.tuning == (j < Tune), Latents.contains(p.mu3),
        }
      })
    }),
  }
  // Verify individual identities against raw history, not by re-slicing it.
  pure def ExactPartition(s: State): bool =
    if (s.phase == "sampling") s.warmup == EmptyChains and s.posterior == EmptyChains
    else ChainIds.forall(c => {
      val raw = s.raw.get(c)
      val warmup = s.warmup.get(c)
      val kept = s.posterior.get(c)
      and {
        raw.length() == Tune + Draws,
        warmup.length() == (if (s.saveWarmup) Tune else 0),
        warmup.indices().forall(j => warmup.nth(j) == raw.nth(j) and warmup.nth(j).tuning),
        kept.length() == Draws,
        kept.indices().forall(j => kept.nth(j) == raw.nth(Tune + j) and not(kept.nth(j).tuning)),
      }
    })
  pure def RequestOrder(s: State): bool = {
    val count = s.predictions.length()
    and {
      s.innovations.length() == count, count <= Total,
      Set("sampling", "ready", "rejected").contains(s.phase) implies count == 0,
      s.phase == "rejected" implies s.conflict,
      (s.phase == "predicting" or s.phase == "done") implies not(s.conflict),
      (s.phase == "done") == (count == Total),
    }
  }
  // Check flattening in reverse and the residual against its separate input.
  pure def JointPrediction(s: State): bool = s.predictions.indices().forall(k => {
    val p = s.predictions.nth(k)
    val supplied = s.innovations.nth(k)
    and {
      ChainIds.contains(p.chain), 0.to(Draws - 1).contains(p.draw),
      k == p.chain * Draws + p.draw,
      p.mu3 == s.posterior.get(p.chain).nth(p.draw).mu3,
      NoisePairs.contains(supplied), p.obs.keys() == Rows,
      Rows.forall(r => {
        val row = p.obs.get(r)
        row.source == (p.chain, Tune + p.draw) and row.y3 - p.mu3 == 3 * supplied.get(r)
      }),
    }
  })
  pure def safe(s: State): bool = and {
    F::require("TraceShape", TraceShape(s), s),
    F::require("ExactPartition", ExactPartition(s), s),
    F::require("RequestOrder", RequestOrder(s), s),
    F::require("JointPrediction", JointPrediction(s), s),
  }

  // Safety only. No fairness assumption or progress claim.
  run exhaustiveTest = assert(F::check(initial, Next, safe, (s, t) => true, 11264, 13))
}
