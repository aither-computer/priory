---------------------------- MODULE ScoreMerge ----------------------------
EXTENDS Integers, Sequences, FiniteSets

\* Three validated IDs, two folds {1,2} and {3}. Only label order varies
\* within a batch. An offer is a subset of the joined, immutable batch.
Rows == 1..3
Orders == {p \in [Rows -> Rows] : {p[i] : i \in Rows} = Rows}
Targets == <<0, 2, 5>>
VARIABLES order, lastPrediction, offers, seen, stats, reply, phase, output
vars == <<order, lastPrediction, offers, seen, stats, reply, phase, output>>
Predictions == <<1, 4, lastPrediction>>
Labels == [i \in Rows |-> [id |-> order[i], value |-> Targets[order[i]]]]
Loss(r) ==
    LET j == CHOOSE i \in Rows : Labels[i].id = r
        d == Predictions[r] - Labels[j].value
    IN d * d
Part(s) == <<(IF 1 \in s THEN Loss(1) ELSE 0) + (IF 2 \in s THEN Loss(2) ELSE 0),
             Cardinality(s \cap {1,2}),
             IF 3 \in s THEN Loss(3) ELSE 0, IF 3 \in s THEN 1 ELSE 0>>
Add(x,y) == [i \in 1..4 |-> x[i] + y[i]]

Init ==
    /\ order \in Orders /\ lastPrediction \in {2,3}
    /\ offers = <<>> /\ seen = {} /\ stats = <<0,0,0,0>>
    /\ reply = "none" /\ phase = "collect" /\ output = <<>>

Offer(s) ==
    /\ phase = "collect" /\ Len(offers) < 3
    /\ offers' = Append(offers, s)
    /\ IF seen \cap s = {}
          THEN /\ seen' = seen \cup s /\ stats' = Add(stats, Part(s))
               /\ reply' = "ok"
          ELSE /\ reply' = "overlap" /\ UNCHANGED <<seen, stats>>
    /\ UNCHANGED <<order, lastPrediction, phase, output>>

\* Keep the ratio, then round once to units of 1/2, NOT binary64.
Report(n,d) ==
    LET low == (2*n) \div d
        twiceRem == 2 * ((2*n) % d)
        up == twiceRem > d \/ (twiceRem = d /\ low % 2 = 1)
    IN <<n, d, IF up THEN low + 1 ELSE low>>

Finalize ==
    /\ phase = "collect" /\ Len(offers) = 3
    /\ IF seen = Rows
          THEN LET x == stats[1]  a == stats[2]
                   y == stats[3]  b == stats[4]
               IN /\ phase' = "done"
                  /\ output' = <<Report(x+y, a+b), Report(x*b + y*a, 2*a*b)>>
          ELSE /\ phase' = "coverage" /\ output' = <<>>
    /\ UNCHANGED <<order, lastPrediction, offers, reply, seen, stats>>

Stopped == phase # "collect"
Next == (\E s \in SUBSET Rows : Offer(s)) \/ Finalize \/ (Stopped /\ UNCHANGED vars)
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Returns == <>Stopped

\* Oracle: replay membership only. No reliance on the reducer's decisions,
\* join, arithmetic or choice of representation for a rational result.
Prefix(h) == SubSeq(h, 1, Len(h) - 1)
RECURSIVE Accepted(_)
Accepted(h) ==
    IF Len(h) = 0 THEN {}
    ELSE LET prior == Accepted(Prefix(h))
             incoming == h[Len(h)]
         IN IF \E r \in incoming : r \in prior THEN prior ELSE prior \cup incoming

AtomicOffers ==
    /\ seen = Accepted(offers)
    /\ reply = IF Len(offers) = 0 THEN "none"
               ELSE IF Accepted(Prefix(offers)) \cap offers[Len(offers)] # {}
                    THEN "overlap" ELSE "ok"

ExactByID ==
    LET a == IF 1 \in seen THEN 1 ELSE 0
        b == IF 2 \in seen THEN 1 ELSE 0
        c == IF 3 \in seen THEN 1 ELSE 0
    IN stats = <<a + 4*b, a+b, c * (IF lastPrediction = 2 THEN 9 ELSE 4), c>>

Matches(actual,n,d,ticks) ==
    /\ actual[2] > 0 /\ d * actual[1] = n * actual[2] /\ actual[3] = ticks
Publication ==
    IF phase = "collect" THEN output = <<>>
    ELSE /\ Len(offers) = 3
         /\ IF Accepted(offers) # Rows THEN phase = "coverage" /\ output = <<>>
            ELSE /\ phase = "done" /\ Len(output) = 2
                 /\ IF lastPrediction = 2
                       THEN Matches(output[1],14,3,9) /\ Matches(output[2],23,4,12)
                       ELSE Matches(output[1],3,1,6) /\ Matches(output[2],13,4,6)
=============================================================================
