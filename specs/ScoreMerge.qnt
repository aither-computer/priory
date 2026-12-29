module ScoreMerge {
  import Finite as F from "./Finite"

  // Validated IDs, fixed folds {1,2} and {3}. An offer is a subset of the joined batch.
  pure val Rows = Set(1, 2, 3)
  pure val Orders = Rows.setOfMaps(Rows).filter(p => Rows.map(i => p.get(i)) == Rows)
  pure val Targets = Map(1 -> 0, 2 -> 2, 3 -> 5)
  type ReportValue = { n: int, d: int, ticks: int }
  type State = { order: int -> int, lastPrediction: int, offers: List[Set[int]],
    seen: Set[int], stats: List[int], reply: str, phase: str, output: List[ReportValue] }

  pure val initial: Set[State] = Orders.map(p => Set(2, 3).map(last =>
    { order: p, lastPrediction: last, offers: [], seen: Set(), stats: [0, 0, 0, 0],
      reply: "none", phase: "collect", output: [] })).flatten()

  pure def Loss(s: State, r: int): int = {
    val labels = Rows.mapBy(i => { id: s.order.get(i), value: Targets.get(s.order.get(i)) })
    val j = Rows.filter(i => labels.get(i).id == r).getOnlyElement()
    val predictions = Map(1 -> 1, 2 -> 4, 3 -> s.lastPrediction)
    val d = predictions.get(r) - labels.get(j).value
    d * d
  }
  pure def Part(s: State, ids: Set[int]): List[int] = [
    (if (ids.contains(1)) Loss(s, 1) else 0) + (if (ids.contains(2)) Loss(s, 2) else 0),
    ids.intersect(Set(1, 2)).size(), if (ids.contains(3)) Loss(s, 3) else 0,
    if (ids.contains(3)) 1 else 0]
  pure def Offer(s: State, ids: Set[int]): State = {
    val history = s.offers.append(ids)
    if (s.seen.intersect(ids) == Set()) {
      val part = Part(s, ids)
      { ...s, offers: history, seen: s.seen.union(ids), reply: "ok",
        stats: range(0, 4).foldl([], (acc, i) => acc.append(s.stats[i] + part[i])) }
    } else { ...s, offers: history, reply: "overlap" }
  }

  // Keep the ratio, then round once to units of 1/2, not binary64.
  pure def Report(n: int, d: int): ReportValue = {
    val low = (2 * n) / d
    val twiceRem = 2 * ((2 * n) % d)
    val up = twiceRem > d or (twiceRem == d and low % 2 == 1)
    { n: n, d: d, ticks: if (up) low + 1 else low }
  }
  pure def Finalize(s: State): State = {
    val x = s.stats[0]
    val a = s.stats[1]
    val y = s.stats[2]
    val b = s.stats[3]
    if (s.seen == Rows) { ...s, phase: "done",
      output: [Report(x + y, a + b), Report(x*b + y*a, 2*a*b)] }
    else { ...s, phase: "coverage", output: [] }
  }
  pure def Stopped(s: State): bool = s.phase != "collect"
  pure def Next(s: State): Set[State] =
    if (Stopped(s)) Set(s)
    else if (s.offers.length() < 3) Rows.powerset().map(ids => Offer(s, ids))
    else Set(Finalize(s))

  // Replay membership only, without using reducer decisions, labels or arithmetic.
  pure def Accepted(h: List[Set[int]]): Set[int] = h.foldl(Set(), (prior, incoming) =>
    if (incoming.exists(r => prior.contains(r))) prior else prior.union(incoming))
  pure def AtomicOffers(s: State): bool = {
    val n = s.offers.length()
    val reply = if (n == 0) "none"
      else if (Accepted(s.offers.slice(0, n - 1)).intersect(s.offers[n - 1]) != Set()) "overlap"
      else "ok"
    s.seen == Accepted(s.offers) and s.reply == reply
  }
  pure def ExactByID(s: State): bool = {
    val a = if (s.seen.contains(1)) 1 else 0
    val b = if (s.seen.contains(2)) 1 else 0
    val c = if (s.seen.contains(3)) 1 else 0
    s.stats == [a + 4*b, a+b, c * (if (s.lastPrediction == 2) 9 else 4), c]
  }
  pure def Matches(actual: ReportValue, n: int, d: int, ticks: int): bool =
    actual.d > 0 and d * actual.n == n * actual.d and actual.ticks == ticks
  pure def Publication(s: State): bool =
    if (s.phase == "collect") s.output == []
    else s.offers.length() == 3 and
      (if (Accepted(s.offers) != Rows) s.phase == "coverage" and s.output == []
       else and {
         s.phase == "done", s.output.length() == 2,
         if (s.lastPrediction == 2)
           Matches(s.output[0], 14, 3, 9) and Matches(s.output[1], 23, 4, 12)
         else Matches(s.output[0], 3, 1, 6) and Matches(s.output[1], 13, 4, 6),
       })
  pure def safe(s: State): bool = and {
    F::require("AtomicOffers", AtomicOffers(s), s),
    F::require("ExactByID", ExactByID(s), s),
    F::require("Publication", Publication(s), s),
  }
  pure def Returns(s: State): bool = Stopped(s)
  pure def done(s: State): bool = Returns(s)
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 13164, 5)),
    assert(F::progress(initial, Next, done, 4)),
  }
}
