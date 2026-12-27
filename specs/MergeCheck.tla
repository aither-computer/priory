----------------------------- MODULE MergeCheck -----------------------------
EXTENDS Integers, Sequences

\* A budget of four rows stands in for a bounded counter representation.
Kinds == {"tp", "fp", "tn", "fn"}
MaxRows == 4
Start == [tp |-> 1, fp |-> 0, tn |-> 0, fn |-> 0]
Zero == [k \in Kinds |-> 0]
Cases == [valid |-> [tp |-> 0, fp |-> 2, tn |-> 0, fn |-> 1],
          short |-> [tp |-> 1, fp |-> 0, tn |-> 0],
          negative |-> [tp |-> 1, fp |-> -1, tn |-> 1, fn |-> 0],
          large |-> [tp |-> 0, fp |-> 2, tn |-> 2, fn |-> 0],
          empty |-> Zero]
VARIABLES scenario, phase, counts, cached
vars == <<scenario, phase, counts, cached>>
Delta == Cases[scenario]
Total(c) == c.tp + c.fp + c.tn + c.fn
Init ==
    /\ scenario \in DOMAIN Cases /\ phase = "merge"
    /\ counts = Start /\ cached = <<1,1>>

Valid ==
    IF DOMAIN Delta # Kinds THEN FALSE
    ELSE /\ \A k \in Kinds : Delta[k] >= 0
         /\ Total(Delta) <= MaxRows - Total(counts)

Merge ==
    /\ phase = "merge"
    /\ IF Valid
          THEN /\ counts' = [k \in Kinds |-> counts[k] + Delta[k]]
               /\ cached' = <<>> /\ phase' = "compute"
          ELSE /\ phase' = "rejected" /\ UNCHANGED <<counts, cached>>
    /\ UNCHANGED scenario

Compute ==
    /\ phase = "compute"
    /\ cached' = <<counts.tp + counts.tn, Total(counts)>>
    /\ phase' = "done" /\ UNCHANGED <<scenario, counts>>

Stopped == phase \in {"rejected", "done"}
Next == Merge \/ Compute \/ (Stopped /\ UNCHANGED vars)
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Returns == <>Stopped

AtomicMerge ==
    IF phase = "merge" THEN counts = Start /\ cached = <<1,1>>
    ELSE IF scenario \in {"short", "negative", "large"}
         THEN phase = "rejected" /\ counts = Start /\ cached = <<1,1>>
         ELSE /\ phase \in {"compute", "done"}
              /\ counts = IF scenario = "empty" THEN Start
                          ELSE [tp |-> 1, fp |-> 2, tn |-> 0, fn |-> 1]

FreshCache ==
    /\ (phase = "compute" => cached = <<>>)
    /\ (phase = "done" => cached = <<1, IF scenario = "empty" THEN 1 ELSE 4>>)
=============================================================================
