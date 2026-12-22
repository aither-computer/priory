----------------------------- MODULE RefitScore -----------------------------
EXTENDS Integers, Sequences

\* One feature, two training points on y = 2x + 1. Exactly integral z values.
VARIABLES warm, lastX, order, width, labels, phase, scaler, line, batch, score
inputs == <<warm, lastX, order, width, labels>>
vars == <<inputs, phase, scaler, line, batch, score>>
Empty == [i \in {} |-> 0]
Old == [n |-> 2, mean |-> 1, variance |-> 1, sigma |-> 1]
X == [b |-> 6, d |-> lastX]
Y == [b |-> 13, d |-> 17]
Ends == {"done", "shapeError", "alignmentError"}

Init ==
    /\ warm \in BOOLEAN /\ lastX \in {-2, 8}
    /\ order \in {<<"b","d">>, <<"d","b">>}
    /\ width \in {1, 2}
    /\ labels \in {<<"b","d">>, <<"d","b">>, <<"b","b">>, <<"b">>, <<"b","x">>}
    /\ phase = "fit" /\ scaler = (IF warm THEN Old ELSE Empty)
    /\ line = Empty /\ batch = <<>> /\ score = <<>>

Refit ==
    LET lo == 10
        hi == 14
        center == (lo + hi) \div 2
    IN /\ phase = "fit"
       /\ scaler' = [n |-> 2, mean |-> center,
                     variance |-> ((lo-center)^2 + (hi-center)^2) \div 2,
                     sigma |-> (hi-lo) \div 2]
       /\ phase' = "solve"
       /\ UNCHANGED <<inputs, line, batch, score>>

Z(x) == (x - scaler.mean) \div scaler.sigma
Solve ==
    /\ phase = "solve"
    /\ line' = [offset |-> (21 + 29) \div 2, slope |-> (29-21) \div (Z(14)-Z(10))]
    /\ phase' = "predict"
    /\ UNCHANGED <<inputs, scaler, batch, score>>

Predict ==
    /\ phase = "predict"
    /\ IF width # 1
          THEN /\ phase' = "shapeError" /\ UNCHANGED batch
          ELSE /\ batch' = [i \in 1..2 |-> [id |-> order[i],
                     value |-> line.offset + line.slope * Z(X[order[i]])]]
               /\ phase' = "align"
    /\ UNCHANGED <<inputs, scaler, line, score>>

LabelIds == {labels[i] : i \in DOMAIN labels}
ErrorAt(i) ==
    LET j == CHOOSE k \in DOMAIN labels : labels[k] = batch[i].id
    IN (batch[i].value - Y[labels[j]])^2
Score ==
    /\ phase = "align"
    /\ IF Len(labels) = 2 /\ LabelIds = DOMAIN Y
          THEN /\ score' = <<ErrorAt(1) + ErrorAt(2), 2>> /\ phase' = "done"
          ELSE /\ phase' = "alignmentError" /\ UNCHANGED score
    /\ UNCHANGED <<inputs, scaler, line, batch>>

Next == Refit \/ Solve \/ Predict \/ Score \/ (phase \in Ends /\ UNCHANGED vars)
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Returns == <>(phase \in Ends)

FreshFit ==
    /\ (phase # "fit" => scaler = [n |-> 2, mean |-> 12, variance |-> 4, sigma |-> 2])
    /\ (phase \notin {"fit", "solve"} => line = [offset |-> 25, slope |-> 4])

RequestOrder ==
    IF phase \in {"align", "done", "alignmentError"}
    THEN /\ width = 1 /\ Len(batch) = 2
         /\ \A i \in 1..2 : batch[i] = [id |-> order[i], value |-> 2 * X[order[i]] + 1]
    ELSE batch = <<>>

AlignedLoss ==
    /\ (phase \in Ends =>
        phase = IF width = 2 THEN "shapeError"
                ELSE IF labels \in {<<"b","d">>, <<"d","b">>} THEN "done"
                ELSE "alignmentError")
    /\ IF phase = "done"
          THEN score = <<IF lastX = -2 THEN 400 ELSE 0, 2>>
          ELSE score = <<>>
=============================================================================
