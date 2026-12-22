------------------------------ MODULE FoldPlan ------------------------------
EXTENDS Integers, Sequences, FiniteSets

\* Explicit, zero-based positions. Dataset identities are distinct by contract.
Rows == 0..4
Folds == 1..2
Ids == <<"c", "a", "e", "b", "d">>
Members(xs) == {xs[i] : i \in DOMAIN xs}
Count(xs, r) == Cardinality({i \in DOMAIN xs : xs[i] = r})

VARIABLES nTargets, train, test, phase, jobs
input == <<nTargets, train, test>>
vars == <<input, phase, jobs>>

Init ==
    /\ nTargets \in {4, 5}
    /\ train \in { << <<0,1,2>>, <<3,4>> >>,
                  << <<2,0,1>>, <<4,3>> >>,
                  << <<0,1,2,0>>, <<3,4>> >>,
                  << <<0,1,2>>, <<3,3,4>> >>,
                  << <<0,1,2>>, <<3>> >>,
                  << <<0,1,2>>, <<3,4,1>> >>,
                  << <<0,1,2>>, <<3,5>> >>,
                  << <<0,1,2>>, <<3,-1>> >> }
    /\ test \in { << <<3,4>>, <<2,0,1>> >>,
                 << <<4,3>>, <<2,0,1>> >>,
                 << <<3,3>>, <<2,0,1>> >>,
                 << <<3,4>>, <<2,0,3>> >>,
                 << <<3,4>>, <<2,0>> >>,
                 << <<3,4>>, <<2,0,1,1>> >>,
                 << <<3,-1>>, <<2,0,1>> >>,
                 << <<3,5>>, <<2,0,1>> >> }
    /\ phase = "preflight" /\ jobs = <<>>

Valid ==
    LET all == test[1] \o test[2]
    IN /\ Len(all) = Cardinality(Rows)
       /\ Members(all) = Rows
       /\ \A f \in Folds :
           /\ Members(train[f]) = Rows \ Members(test[f])
           /\ Len(train[f]) = Cardinality(Members(train[f]))

Preflight ==
    /\ phase = "preflight"
    /\ phase' = IF nTargets # Len(Ids) THEN "shapeError"
                ELSE IF Valid THEN "dispatch" ELSE "splitError"
    /\ UNCHANGED <<input, jobs>>

View(xs) == [i \in DOMAIN xs |-> Ids[xs[i] + 1]]
Dispatch ==
    /\ phase = "dispatch"
    /\ jobs' = [f \in Folds |-> [fit |-> View(train[f]), request |-> View(test[f])]]
    /\ phase' = "ready"
    /\ UNCHANGED input

Finished == phase \in {"ready", "shapeError", "splitError"}
Next == Preflight \/ Dispatch \/ (Finished /\ UNCHANGED vars)
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Returns == <>Finished

\* Independent oracle: count ownership per position, without set subtraction.
Exact ==
    /\ \A r \in Rows :
        /\ Count(test[1], r) + Count(test[2], r) = 1
        /\ \A f \in Folds : Count(train[f], r) + Count(test[f], r) = 1
    /\ \A f \in Folds : \A i \in DOMAIN (train[f] \o test[f]) :
        (train[f] \o test[f])[i] \in Rows

NoEarlyFit ==
    /\ (phase # "ready" => jobs = <<>>)
    /\ (phase # "preflight" =>
        IF nTargets # 5 THEN phase = "shapeError"
        ELSE IF Exact THEN phase \in {"dispatch", "ready"}
             ELSE phase = "splitError")

OrderedViews == phase = "ready" =>
    /\ DOMAIN jobs = Folds
    /\ \A f \in Folds :
        /\ Len(jobs[f].fit) = Len(train[f])
        /\ Len(jobs[f].request) = Len(test[f])
        /\ \A i \in DOMAIN train[f] : jobs[f].fit[i] = Ids[1 + train[f][i]]
        /\ \A i \in DOMAIN test[f] : jobs[f].request[i] = Ids[1 + test[f][i]]
=============================================================================
