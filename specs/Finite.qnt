/// Finite verification protocol: aither-computer/factory@2b7e76d, models.md.
module Finite {
  pure def require(label: str, condition: bool, witness: a): bool =
    if (condition) true else assert(q::debug(label, (witness, condition))._2)

  // Check every outgoing edge before deduplicating targets. Counts alone
  // cannot distinguish a closed graph from a truncated exploration.
  pure def check(starts: Set[a], succ: (a) => Set[a], holds: (a) => bool,
                 edge: (a, a) => bool, count: int, depth: int): bool = {
    val final = range(0, depth).foldl({ visited: Set(), layer: starts, height: 0 }, (g, i) => {
      val visited = g.visited.union(g.layer)
      val targets = g.layer.map(s => {
        val outgoing = succ(s)
        val valid = and {
          require("unsafe state", holds(s), s),
          require("deadlock", outgoing != Set(), s),
          outgoing.forall(t => require("invalid edge", edge(s, t), (s, t))),
        }
        if (valid) outgoing else Set()
      }).flatten()
      { visited: visited, layer: targets.exclude(visited),
        height: if (g.layer == Set()) g.height else i + 1 }
    })
    and {
      starts != Set(),
      q::debug("distinct states", final.visited.size()) == count,
      q::debug("depth", final.height) == depth,
      final.layer == Set(),
    }
  }

  // Weak fairness of the whole step rules out indefinite stutter when a
  // move is enabled. Never prune revisits or silently drop a stalled path.
  pure def progress(starts: Set[a], succ: (a) => Set[a], goal: (a) => bool, fuel: int): bool = {
    val pending = range(0, fuel).foldl(starts.filter(s => not(goal(s))), (layer, _) =>
      layer.map(s => {
        val moves = succ(s).exclude(Set(s))
        if (moves == Set()) Set(s) else moves.filter(t => not(goal(t)))
      }).flatten())
    starts != Set() and pending == Set()
  }

  run progressTest = and {
    assert(progress(Set(0), x => Set(x, 1 - x), x => x == 1, 2)),
    assert(not(progress(Set(0), x => Set(1 - x), x => x == 2, 3))),
    assert(not(progress(Set(0), x => Set(x), x => x == 1, 2))),
    // An enabled exit rules out infinite stutter at 2; a genuine sink does not.
    assert(progress(Set(0), x => Set(1, 2), x => x == 1, 3)),
    assert(not(progress(Set(0), x => if (x == 2) Set(2) else Set(1, 2), x => x == 1, 3))),
  }

  run closureTest = and {
    assert(check(Set(0), x => Set(1 - x), x => x >= 0, (x, y) => x != y, 2, 2)),
    assert(not(check(Set(0), x => Set(1 - x), x => true, (x, y) => true, 1, 1))),
  }
}
