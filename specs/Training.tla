----------------------------- MODULE Training -----------------------------
EXTENDS Integers, Sequences

\* Q4: two one-batch epochs, each followed by one validation observation.
\* Weight, gradient and velocity use hundredths. Loss uses ten-thousandths.
Loss(w) == ((2 * w - 100) * (2 * w - 100)) \div 2
Gradient(w) == 2 * (2 * w - 100)
Fresh == [step |-> 0, w |-> 0, v |-> 0, valid |-> <<>>]

\* Hand-derived, independent of transition arithmetic. The observer survives
\* process replacement and is never an input to a training transition.
Expected == << <<"batch", 1, 5000, -200>>, <<"update", 1, -200, 20>>,
               <<"validate", 1, 1800>>,
               <<"batch", 2, 1800, -120>>, <<"update", 2, -220, 42>>,
               <<"validate", 2, 128>> >>

VARIABLES phase, live, pending, image, events
vars == <<phase, live, pending, image, events>>

Init ==
    /\ phase = "Ready"
    /\ live = Fresh
    /\ pending = 0
    /\ image = [kind |-> "none", data |-> Fresh]
    /\ events = <<>>

Batch ==
    /\ phase = "Ready"
    /\ live.step < 2
    /\ pending' = Gradient(live.w)
    /\ events' = Append(events, <<"batch", live.step + 1, Loss(live.w), pending'>>)
    /\ phase' = "BackwardDone"
    /\ UNCHANGED <<live, image>>

Optimize ==
    LET velocity == (live.v \div 2) + pending
        weight == live.w - (velocity \div 10)
    IN  /\ phase = "BackwardDone"
        /\ live' = [live EXCEPT !.step = @ + 1, !.v = velocity, !.w = weight]
        /\ events' = Append(events, <<"update", live.step + 1, velocity, weight>>)
        /\ pending' = 0
        /\ phase' = "ValidateNext"
        /\ UNCHANGED image

Validate ==
    /\ phase = "ValidateNext"
    /\ live' = [live EXCEPT !.valid = Append(@, Loss(live.w))]
    /\ events' = Append(events, <<"validate", live.step, Loss(live.w)>>)
    /\ phase' = IF live.step = 1 THEN "Boundary" ELSE "Done"
    /\ UNCHANGED <<pending, image>>

ContinueRun ==
    /\ phase = "Boundary"
    /\ phase' = "Ready"
    /\ UNCHANGED <<live, pending, image, events>>

\* Only completed epochs are resumable. A weights export can still have
\* progress metadata but lacks optimizer and history state.
Interrupt(kind) ==
    /\ phase = "Boundary"
    /\ image' = [kind |-> kind,
                  data |-> IF kind = "full" THEN live
                           ELSE [w |-> live.w, step |-> live.step]]
    /\ live' = Fresh
    /\ pending' = 0
    /\ phase' = "Cold"
    /\ UNCHANGED events

Restore ==
    /\ phase = "Cold"
    /\ image.kind = "full"
    /\ live' = image.data
    /\ phase' = "Ready"
    /\ UNCHANGED <<pending, image, events>>

Reject ==
    /\ phase = "Cold"
    /\ image.kind = "weights"
    /\ phase' = "Rejected"
    /\ UNCHANGED <<live, pending, image, events>>

Stopped == phase \in {"Done", "Rejected"}
Next == Batch \/ Optimize \/ Validate \/ ContinueRun
        \/ (\E k \in {"full", "weights"} : Interrupt(k))
        \/ Restore \/ Reject \/ (Stopped /\ UNCHANGED vars)
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)

Ordered ==
    /\ Len(events) <= Len(Expected)
    /\ events = SubSeq(Expected, 1, Len(events))
    /\ phase = "Done" => events = Expected

\* A validation appends one observation, never another optimizer step.
Progress ==
    IF phase \in {"Cold", "Rejected"}
    THEN /\ live = Fresh
         /\ Len(events) = 3
    ELSE /\ live.step = (Len(events) + 1) \div 3
         /\ live.valid = SubSeq(<<1800, 128>>, 1, Len(events) \div 3)
         /\ live.w = <<0, 20, 42>>[live.step + 1]
         /\ live.v = <<0, -200, -220>>[live.step + 1]

ExactScale ==
    IF phase = "BackwardDone"
    THEN /\ live.v % 2 = 0
         /\ ((live.v \div 2) + pending) % 10 = 0
    ELSE pending = 0

CheckpointIntegrity ==
    /\ phase = "Rejected" => image.kind = "weights"
    /\ image.kind = "weights" => phase \in {"Cold", "Rejected"}
    /\ image.kind = "full" =>
          image.data = [step |-> 1, w |-> 20, v |-> -200, valid |-> <<1800>>]

Terminates == <>Stopped
=============================================================================
