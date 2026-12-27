----------------------------- MODULE Pipeline -----------------------------
EXTENDS Integers, Sequences

\* Q1: a two-fold, one-feature regression. IDs are not positions or sort keys.
VARIABLES lastX, reversed, scenario, phase, scales, models, batches, out, mse
vars == <<lastX, reversed, scenario, phase, scales, models, batches, out, mse>>
inputs == <<lastX, reversed, scenario>>

Input == <<"c", "a", "e", "b", "d">>
X == [c |-> 0, a |-> 2, e |-> 4, b |-> 6, d |-> lastX]
Y == [c |-> 1, a |-> 5, e |-> 9, b |-> 13, d |-> 17]
Folds == 1..2
Terminal == {"complete", "splitError", "shapeError"}
Ids(s) == {s[i] : i \in DOMAIN s}
Empty == [f \in {} |-> 0]
Put(m, f, value) == [k \in (DOMAIN m) \cup {f} |-> IF k = f THEN value ELSE m[k]]

Train(f) == IF f = 2 THEN <<"b", "d">>
            ELSE IF scenario = "overlap" THEN <<"c", "a", "e", "b">>
            ELSE <<"c", "a", "e">>
Test(f) == IF f = 2 THEN <<"e", "c", "a">>
           ELSE IF scenario = "repeat" THEN <<"b", "b">>
           ELSE IF reversed THEN <<"d", "b">> ELSE <<"b", "d">>
Width(f) == IF f = 1 /\ scenario = "width" THEN 2 ELSE 1

ValidSplit ==
    LET tests == Test(1) \o Test(2)
    IN /\ Len(tests) = Len(Input)
       /\ Ids(tests) = Ids(Input)
       /\ \A f \in Folds : Ids(Train(f)) = Ids(Input) \ Ids(Test(f))

RECURSIVE Sum(_)
Sum(s) == IF Len(s) = 0 THEN 0 ELSE Head(s) + Sum(Tail(s))

\* All valid training means in this family are integral. Variance = ss / n.
Scale(rows) ==
    LET n == Len(rows)
        mu == Sum([i \in DOMAIN rows |-> X[rows[i]]]) \div n
        ss == Sum([i \in DOMAIN rows |-> (X[rows[i]] - mu)^2])
    IN [rows |-> rows, mu |-> mu, ss |-> ss, n |-> n]

\* Carry the scale symbolically: z = dx / sigma, sigma = sqrt(ss / n).
\* The coefficient on z is cross * sigma / norm. No rounding or roots in TLC.
Line(rows, s) ==
    LET dx == [i \in DOMAIN rows |-> X[rows[i]] - s.mu]
        bias == Sum([i \in DOMAIN rows |-> Y[rows[i]]]) \div Len(rows)
        cross == Sum([i \in DOMAIN rows |-> dx[i] * (Y[rows[i]] - bias)])
        norm == Sum([i \in DOMAIN rows |-> dx[i]^2])
    IN [rows |-> rows, bias |-> bias, cross |-> cross, norm |-> norm]

Point(f, r) ==
    LET m == models[f]
        dx == X[r] - scales[f].mu
    IN [id |-> r, fold |-> f, dx |-> dx,
        num |-> m.bias * m.norm + m.cross * dx, den |-> m.norm]

\* The two Q1 predictions share a denominator; MSE here is not a CV score.
HoldoutMSE(ps) ==
    LET err == [i \in DOMAIN ps |-> (ps[i].num - Y[ps[i].id] * ps[i].den)^2]
    IN <<Sum(err), Len(ps) * (ps[1].den^2)>>

Init == /\ lastX \in {8, 800}
        /\ reversed \in BOOLEAN
        /\ scenario \in {"ok", "repeat", "overlap", "width"}
        /\ phase = "check"
        /\ scales = Empty /\ models = Empty /\ batches = Empty
        /\ out = <<>> /\ mse = <<>>

CheckSplit ==
    /\ phase = "check"
    /\ phase' = IF ValidSplit THEN "run" ELSE "splitError"
    /\ UNCHANGED <<inputs, scales, models, batches, out, mse>>

FitScaler(f) ==
    /\ phase = "run" /\ f \notin DOMAIN scales
    /\ scales' = Put(scales, f, Scale(Train(f)))
    /\ UNCHANGED <<inputs, phase, models, batches, out, mse>>

FitOLS(f) ==
    /\ phase = "run" /\ f \in DOMAIN scales /\ f \notin DOMAIN models
    /\ models' = Put(models, f, Line(Train(f), scales[f]))
    /\ UNCHANGED <<inputs, phase, scales, batches, out, mse>>

Predict(f) ==
    /\ phase = "run" /\ f \in DOMAIN models /\ f \notin DOMAIN batches
    /\ IF Width(f) # 1
          THEN /\ phase' = "shapeError" /\ UNCHANGED batches
          ELSE /\ batches' = Put(batches, f, [i \in DOMAIN Test(f) |-> Point(f, Test(f)[i])])
               /\ UNCHANGED phase
    /\ UNCHANGED <<inputs, scales, models, out, mse>>

Assemble ==
    /\ phase = "run" /\ DOMAIN batches = Folds
    /\ LET ps == batches[1] \o batches[2]
       IN out' = [i \in DOMAIN Input |-> ps[CHOOSE j \in DOMAIN ps : ps[j].id = Input[i]]]
    /\ mse' = HoldoutMSE(batches[1])
    /\ phase' = "complete"
    /\ UNCHANGED <<inputs, scales, models, batches>>

Next == \/ CheckSplit
        \/ \E f \in Folds : FitScaler(f) \/ FitOLS(f) \/ Predict(f)
        \/ Assemble
        \/ (phase \in Terminal /\ UNCHANGED vars)

Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Returns == <>(phase \in Terminal)

\* Independent expectations: fold 2 trains on 6 and lastX, with y = 13,17.
Radius == IF lastX = 8 THEN 1 ELSE 397
Center(f) == IF f = 1 THEN 2 ELSE 6 + Radius
Energy(f) == IF f = 1 THEN 8 ELSE 2 * Radius^2
TrainingIds(f) == IF f = 1 THEN <<"c", "a", "e">> ELSE <<"b", "d">>

FitIsolation ==
    /\ DOMAIN batches \subseteq DOMAIN models
    /\ DOMAIN models \subseteq DOMAIN scales
    /\ DOMAIN scales \subseteq Folds
    /\ \A f \in DOMAIN scales :
          /\ scales[f] = [rows |-> TrainingIds(f), mu |-> Center(f),
                          ss |-> Energy(f), n |-> Len(TrainingIds(f))]
          /\ Ids(scales[f].rows) \cap Ids(Test(f)) = {}
    /\ \A f \in DOMAIN models :
          models[f] = [rows |-> TrainingIds(f), bias |-> IF f = 1 THEN 5 ELSE 15,
                       cross |-> IF f = 1 THEN 16 ELSE 4 * Radius, norm |-> Energy(f)]

CorrectPoint(p, r, f) ==
    /\ p.id = r /\ p.fold = f /\ p.den > 0
    /\ p.dx = X[r] - Center(f)
    /\ IF f = 1 THEN p.num = p.den * (1 + 2 * X[r])
          ELSE p.num * Radius = p.den * (13 * Radius + 2 * (X[r] - 6))

BatchOrder ==
    \A f \in DOMAIN batches :
        /\ Len(batches[f]) = Len(Test(f))
        /\ \A i \in DOMAIN Test(f) : CorrectPoint(batches[f][i], Test(f)[i], f)

RowIdentity ==
    IF phase = "complete"
    THEN /\ DOMAIN batches = Folds /\ Len(out) = Len(Input)
         /\ \A i \in DOMAIN Input : CorrectPoint(out[i], Input[i], IF i <= 3 THEN 2 ELSE 1)
         /\ mse[2] > 0 /\ mse[1] = mse[2] * (IF lastX = 8 THEN 0 ELSE 1254528)
    ELSE /\ out = <<>> /\ mse = <<>>

FailureBoundary ==
    /\ (scenario \in {"repeat", "overlap"} =>
          (phase \in {"check", "splitError"} /\ scales = Empty))
    /\ (scenario = "width" => 1 \notin DOMAIN batches)
    /\ (phase = "shapeError" => 1 \in DOMAIN models)
    /\ (phase \in Terminal =>
          phase = CASE scenario = "ok" -> "complete"
                    [] scenario = "width" -> "shapeError"
                    [] OTHER -> "splitError")
=============================================================================
