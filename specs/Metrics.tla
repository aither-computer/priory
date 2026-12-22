------------------------------ MODULE Metrics ------------------------------
EXTENDS Naturals, FiniteSets

\* BinaryAccuracy(global) over two uneven batches. The reference is
\* accuracy_score over the original rows, not the average of batch scores.
Rows == 1..4
Actual == <<1, 0, 1, 0>>
Shards == {"short", "long"}
Batch(s) == IF s = "short" THEN {1} ELSE {2,3,4}
Kinds == {"tp", "tn", "fp", "fn"}
Zero == [k \in Kinds |-> 0]

VARIABLES predicted, phase, pending, counts, result, epoch
vars == <<predicted, phase, pending, counts, result, epoch>>

Label(i) == IF epoch = 1 THEN predicted[i] ELSE 1 - predicted[i]
Bucket(i) == CASE Label(i) = 1 /\ Actual[i] = 1 -> "tp"
               [] Label(i) = 0 /\ Actual[i] = 0 -> "tn"
               [] Label(i) = 1 -> "fp"
               [] OTHER -> "fn"
Delta(s) == [k \in Kinds |-> Cardinality({i \in Batch(s) : Bucket(i) = k})]

Init == /\ predicted \in [Rows -> {0,1}]
        /\ epoch = 1 /\ phase = "update"
        /\ pending = Shards /\ counts = Zero /\ result = <<>>

Merge(s) ==
    /\ phase = "update" /\ s \in pending
    /\ counts' = [k \in Kinds |-> counts[k] + Delta(s)[k]]
    /\ pending' = pending \ {s}
    /\ UNCHANGED <<predicted, epoch, phase, result>>

Compute ==
    /\ phase = "update" /\ pending = {}
    /\ result' = <<counts.tp + counts.tn, counts.tp + counts.tn + counts.fp + counts.fn>>
    /\ phase' = IF epoch = 1 THEN "reset" ELSE "done"
    /\ UNCHANGED <<predicted, epoch, counts, pending>>

Reset ==
    /\ phase = "reset" /\ epoch' = 2 /\ phase' = "update"
    /\ counts' = Zero /\ pending' = Shards /\ result' = <<>>
    /\ UNCHANGED predicted

Next == \/ \E s \in Shards : Merge(s)
        \/ Compute \/ Reset
        \/ (phase = "done" /\ UNCHANGED vars)

Seen == Rows \ UNION {Batch(s) : s \in pending}
ExactCounts ==
    /\ counts.tp = Cardinality({i \in Seen : Actual[i] = 1 /\ Label(i) = 1})
    /\ counts.tn = Cardinality({i \in Seen : Actual[i] = 0 /\ Label(i) = 0})
    /\ counts.fp = Cardinality({i \in Seen : Actual[i] = 0 /\ Label(i) = 1})
    /\ counts.fn = Cardinality({i \in Seen : Actual[i] = 1 /\ Label(i) = 0})
BatchEquivalent ==
    IF phase = "update" THEN result = <<>>
    ELSE /\ pending = {}
         /\ result = <<Cardinality({i \in Rows : Label(i) = Actual[i]}), 4>>

Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Finishes == <>(phase = "done")
=============================================================================
