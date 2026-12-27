------------------------------ MODULE Effects ------------------------------
EXTENDS Integers, Sequences, FiniteSets

\* PLAN Q3: guide Normal(m, 2^k), global mu, observed rows 1 and 3.
\* For each fixed base draw, replay full data then each singleton in turn.
Data == <<1, 3>>
Batches == <<{1, 2}, {1}, {2}, {1, 2}, {1}, {2}>>
Base(t) == IF t <= 3 THEN -1 ELSE 1
Square(x) == x * x
Empty == [i \in {} |-> 0]
Errors == {"DuplicateGuide", "DuplicateModel", "EventMismatch"}
Terminal == Errors \cup {"Complete"}

VARIABLES m, k, scenario, phase, guide, model, obs, scores
vars == <<m, k, scenario, phase, guide, model, obs, scores>>
Sigma == 2 ^ k
GuideEvent == IF scenario = "vector" THEN <<1>> ELSE <<>>
ModelEvent == <<>>
Step == Len(scores) + 1

Init ==
    /\ m \in {0, 1, 2}
    /\ k \in {0, 1}
    /\ scenario \in {"ok", "twiceGuide", "twiceModel", "vector"}
    /\ phase = "Guide"
    /\ guide = Empty /\ model = Empty /\ obs = Empty
    /\ scores = <<>>

\* Only the successful first registration of mu can write the trace.
TraceGuide ==
    /\ phase = "Guide"
    /\ IF "mu" \in DOMAIN guide
       THEN /\ phase' = "DuplicateGuide"
            /\ UNCHANGED guide
       ELSE /\ guide' = [mu |-> m + Sigma * Base(Step)]
            /\ phase' = IF scenario = "twiceGuide" THEN "Guide" ELSE "Replay"
    /\ UNCHANGED <<m, k, scenario, model, obs, scores>>

Replay ==
    /\ phase = "Replay"
    /\ IF "mu" \in DOMAIN model
       THEN /\ phase' = "DuplicateModel"
            /\ UNCHANGED model
       ELSE /\ model' = [mu |-> guide.mu]
            /\ phase' = IF scenario = "twiceModel" THEN "Replay" ELSE "Observe"
    /\ UNCHANGED <<m, k, scenario, guide, obs, scores>>

Condition ==
    /\ phase = "Observe"
    /\ obs' = [i \in Batches[Step] |-> Data[i]]
    /\ phase' = "Validate"
    /\ UNCHANGED <<m, k, scenario, guide, model, scores>>

Validate ==
    /\ phase = "Validate"
    /\ phase' = IF GuideEvent = ModelEvent THEN "Score" ELSE "EventMismatch"
    /\ UNCHANGED <<m, k, scenario, guide, model, obs, scores>>

\* Twice negative ELBO without the common Normal constant. Keep the
\* coefficient of ln(2) separate. dm and ds differentiate w.r.t. m and
\* s=ln(sigma), not the grid index k. The residual division is exact.
Particle ==
    LET z == model.mu
        w == 2 \div Cardinality(DOMAIN obs)
        Residual(i) == IF i \in DOMAIN obs THEN z - obs[i] ELSE 0
        prior == Square(z)
        likelihood == w * (Square(Residual(1)) + Square(Residual(2)))
        noise == (guide.mu - m) \div Sigma
        slope == 2 * (z + w * (Residual(1) + Residual(2)))
    IN [poly |-> prior + likelihood - Square(noise),
        log2 |-> -2 * k, dm |-> slope, ds |-> slope * Sigma * noise - 2]

Score ==
    /\ phase = "Score"
    /\ scores' = Append(scores, Particle)
    /\ model' = Empty /\ obs' = Empty
    /\ guide' = IF Step \in {3, 6} THEN Empty ELSE guide
    /\ phase' = CASE Step = 6 -> "Complete"
                     [] Step = 3 -> "Guide"
                     [] OTHER -> "Replay"
    /\ UNCHANGED <<m, k, scenario>>

Stop == phase \in Terminal /\ UNCHANGED vars
Next == TraceGuide \/ Replay \/ Condition \/ Validate \/ Score \/ Stop
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Returns == <>(phase \in Terminal)

TraceOrder ==
    /\ Len(scores) \in 0..6
    /\ (phase = "Complete") = (Len(scores) = 6)
    /\ (phase \in {"Replay", "Observe", "Validate", "Score"} => guide # Empty)
    /\ (phase \in {"Observe", "Validate", "Score"} => model # Empty)
    /\ (guide # Empty => guide = [mu |-> m + (1 + k) * Base(Step)])
    /\ (model # Empty => model = guide)
    /\ IF phase \in {"Validate", "Score", "EventMismatch"}
       THEN obs = [i \in Batches[Step] |-> Data[i]]
       ELSE obs = Empty

FailClosed ==
    /\ (scenario # "ok" => scores = <<>> /\ phase # "Score")
    /\ (phase \in Terminal =>
           phase = CASE scenario = "twiceGuide" -> "DuplicateGuide"
                     [] scenario = "twiceModel" -> "DuplicateModel"
                     [] scenario = "vector" -> "EventMismatch"
                     [] OTHER -> "Complete")

\* Independent unrolled likelihood: a singleton is its row twice. This
\* distinguishes swapped minibatches even when their mean is unchanged.
EachLoss ==
    \A t \in 1..Len(scores) :
        LET z == m + (1 + k) * Base(t)
            left == Square(1 - z)
            right == Square(3 - z)
            dataTerm == CASE t \in {2, 5} -> 2 * left
                          [] t \in {3, 6} -> 2 * right
                          [] OTHER -> left + right
        IN /\ scores[t].poly = Square(z) + dataTerm - 1
           /\ scores[t].log2 = -2 * k

PlateAverage ==
    \A t \in {1, 4} : t + 2 <= Len(scores) =>
        \A key \in {"poly", "log2", "dm", "ds"} :
            scores[t+1][key] + scores[t+2][key] = 2 * scores[t][key]

\* Two base values reproduce the first two moments. Our scores are doubled,
\* so adding the full-data pair gives four times the expected derivatives.
ExactPair ==
    phase = "Complete" =>
        /\ scores[1].poly + scores[4].poly =
              2 * (3 * (Square(m) + Square(1 + k)) - 8 * m + 9)
        /\ scores[1].dm + scores[4].dm = 4 * (3 * m - 4)
        /\ scores[1].ds + scores[4].ds = 4 * (3 * Square(1 + k) - 1)
=============================================================================
