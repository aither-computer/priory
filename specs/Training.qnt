module Training {
  import Finite as F from "./Finite"

  // Two one-batch epochs. Weight, gradient and velocity use hundredths;
  // loss uses ten-thousandths. Only a full image carries optimizer history.
  type Live = { step: int, w: int, v: int, valid: List[int] }
  type Image = NoImage | Full(Live) | Weights({ step: int, w: int })
  type Event = BatchEvent((int, int, int)) | UpdateEvent((int, int, int)) | ValidationEvent((int, int))
  type State = { phase: str, live: Live, pending: int, image: Image, events: List[Event] }

  pure def Loss(w: int): int = ((2 * w - 100) * (2 * w - 100)) / 2
  pure def Gradient(w: int): int = 2 * (2 * w - 100)
  pure val Fresh: Live = { step: 0, w: 0, v: 0, valid: [] }
  pure val initial: Set[State] = Set({ phase: "Ready", live: Fresh, pending: 0,
    image: NoImage, events: [] })

  pure def Batch(s: State): State = {
    val gradient = Gradient(s.live.w)
    { ...s, phase: "BackwardDone", pending: gradient,
      events: s.events.append(BatchEvent((s.live.step + 1, Loss(s.live.w), gradient))) }
  }
  pure def Optimize(s: State): State = {
    val velocity = s.live.v / 2 + s.pending
    val weight = s.live.w - velocity / 10
    val step = s.live.step + 1
    { ...s, phase: "ValidateNext", pending: 0,
      live: { ...s.live, step: step, v: velocity, w: weight },
      events: s.events.append(UpdateEvent((step, velocity, weight))) }
  }
  pure def Validate(s: State): State = {
    val loss = Loss(s.live.w)
    { ...s, phase: if (s.live.step == 1) "Boundary" else "Done",
      live: { ...s.live, valid: s.live.valid.append(loss) },
      events: s.events.append(ValidationEvent((s.live.step, loss))) }
  }
  pure def ContinueRun(s: State): State = { ...s, phase: "Ready" }
  pure def Interrupt(s: State, image: Image): State = {
    ...s, phase: "Cold", image: image, live: Fresh, pending: 0
  }
  pure def Restore(s: State, data: Live): State = { ...s, phase: "Ready", live: data }
  pure def Reject(s: State): State = { ...s, phase: "Rejected" }
  pure def Stopped(s: State): bool = s.phase == "Done" or s.phase == "Rejected"
  pure def Next(s: State): Set[State] =
    if (s.phase == "Ready" and s.live.step < 2) Set(Batch(s))
    else if (s.phase == "BackwardDone") Set(Optimize(s))
    else if (s.phase == "ValidateNext") Set(Validate(s))
    else if (s.phase == "Boundary") Set(ContinueRun(s), Interrupt(s, Full(s.live)),
      Interrupt(s, Weights({ step: s.live.step, w: s.live.w })))
    else if (s.phase == "Cold") {
      match s.image {
        | Full(data) => Set(Restore(s, data))
        | Weights(_) => Set(Reject(s))
        | NoImage => Set()
      }
    } else if (Stopped(s)) Set(s) else Set()

  // Hand-derived observations. Events survive process replacement but never
  // supply training inputs, even when the live tuple has been cleared.
  pure val Expected = [
    BatchEvent((1, 5000, -200)), UpdateEvent((1, -200, 20)), ValidationEvent((1, 1800)),
    BatchEvent((2, 1800, -120)), UpdateEvent((2, -220, 42)), ValidationEvent((2, 128)),
  ]
  pure def Ordered(s: State): bool = and {
    s.events.length() <= Expected.length(),
    s.events == Expected.slice(0, s.events.length()),
    s.phase == "Done" implies s.events == Expected,
  }
  pure def Progress(s: State): bool = {
    val n = s.events.length()
    if (s.phase == "Cold" or s.phase == "Rejected") s.live == Fresh and n == 3
    else and {
      s.live.step == (n + 1) / 3,
      s.live.valid == [1800, 128].slice(0, n / 3),
      s.live.w == [0, 20, 42][s.live.step],
      s.live.v == [0, -200, -220][s.live.step],
    }
  }
  pure def ExactScale(s: State): bool =
    if (s.phase == "BackwardDone") s.live.v % 2 == 0 and (s.live.v / 2 + s.pending) % 10 == 0
    else s.pending == 0
  pure def CheckpointIntegrity(s: State): bool = match s.image {
    | Weights(_) => s.phase == "Cold" or s.phase == "Rejected"
    | Full(data) => s.phase != "Rejected" and data == { step: 1, w: 20, v: -200, valid: [1800] }
    | NoImage => s.phase != "Rejected"
  }
  pure def safe(s: State): bool = and {
    F::require("Ordered", Ordered(s), s),
    F::require("Progress", Progress(s), s),
    F::require("ExactScale", ExactScale(s), s),
    F::require("CheckpointIntegrity", CheckpointIntegrity(s), s),
  }
  pure def Terminates(s: State): bool = Stopped(s)
  pure def done(s: State): bool = Terminates(s)
  run exhaustiveTest = and {
    assert(F::check(initial, Next, safe, (s, t) => true, 15, 9)),
    assert(F::progress(initial, Next, done, 8)),
  }
}
