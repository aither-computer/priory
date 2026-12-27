----------------------------- MODULE Posterior -----------------------------
EXTENDS Integers, Sequences

CONSTANTS Chains, Tune, Draws
ASSUME /\ Chains > 0 /\ Tune > 0 /\ Draws > 0

ChainIds == 0..(Chains - 1)
Rows == 1..2
Total == Chains * Draws
EmptyChains == [c \in ChainIds |-> <<>>]

\* Values are scaled by three. Choice explores support, not probabilities.
Latents == {1, 5}
NoisePairs == [Rows -> {-1, 1}]

VARIABLES phase, saveWarmup, conflict, raw, warmup, posterior,
          innovations, predictions
vars == <<phase, saveWarmup, conflict, raw, warmup, posterior,
          innovations, predictions>>

Init ==
    /\ phase = "sampling"
    /\ saveWarmup \in BOOLEAN
    /\ conflict \in BOOLEAN
    /\ raw = EmptyChains
    /\ warmup = EmptyChains
    /\ posterior = EmptyChains
    /\ innovations = <<>>
    /\ predictions = <<>>

\* The driver owns the boundary. A warmup value can equal a retained value.
Record(c) ==
    /\ phase = "sampling"
    /\ Len(raw[c]) < Tune + Draws
    /\ LET i == Len(raw[c]) IN
       \E m \in (IF i < Tune THEN {1} ELSE Latents) :
           LET point == [chain |-> c, iteration |-> i, tuning |-> i < Tune, mu3 |-> m]
           IN raw' = [raw EXCEPT ![c] = Append(@, point)]
    /\ UNCHANGED <<phase, saveWarmup, conflict, warmup, posterior,
                   innovations, predictions>>

Publish ==
    /\ phase = "sampling"
    /\ \A c \in ChainIds : Len(raw[c]) = Tune + Draws
    /\ warmup' = IF saveWarmup
                 THEN [c \in ChainIds |-> SubSeq(raw[c], 1, Tune)]
                 ELSE EmptyChains
    /\ posterior' = [c \in ChainIds |-> SubSeq(raw[c], Tune + 1, Tune + Draws)]
    /\ phase' = "ready"
    /\ UNCHANGED <<saveWarmup, conflict, raw, innovations, predictions>>

\* conflict means the caller put mu in both sample_vars and freeze_vars.
Request ==
    /\ phase = "ready"
    /\ phase' = IF conflict THEN "rejected" ELSE "predicting"
    /\ UNCHANGED <<saveWarmup, conflict, raw, warmup, posterior,
                   innovations, predictions>>

\* One vector-valued call per posterior point. Preserve the two exogenous
\* inputs separately so replaying the first residual twice is detectable.
PredictPair ==
    /\ phase = "predicting"
    /\ Len(predictions) < Total
    /\ LET i == Len(predictions)
           c == i \div Draws
           d == i % Draws
           point == posterior[c][d + 1]
       IN /\ \E e \in NoisePairs :
                 LET rows == [r \in Rows |->
                         [source |-> <<point.chain, point.iteration>>,
                          y3 |-> point.mu3 + 3 * e[r]]]
                 IN /\ innovations' = Append(innovations, e)
                    /\ predictions' = Append(predictions,
                             [chain |-> c, draw |-> d, mu3 |-> point.mu3, obs |-> rows])
          /\ phase' = IF i + 1 = Total THEN "done" ELSE "predicting"
    /\ UNCHANGED <<saveWarmup, conflict, raw, warmup, posterior>>

Next ==
    \/ \E c \in ChainIds : Record(c)
    \/ Publish
    \/ Request
    \/ PredictPair
    \/ /\ phase \in {"done", "rejected"}
       /\ UNCHANGED vars

TraceShape ==
    /\ phase \in {"sampling", "ready", "predicting", "done", "rejected"}
    /\ DOMAIN raw = ChainIds
    /\ DOMAIN warmup = ChainIds
    /\ DOMAIN posterior = ChainIds
    /\ \A c \in ChainIds :
          /\ Len(raw[c]) <= Tune + Draws
          /\ \A j \in 1..Len(raw[c]) :
                LET p == raw[c][j] IN
                /\ p.chain = c
                /\ p.iteration = j - 1
                /\ p.tuning = (j <= Tune)
                /\ p.mu3 \in Latents

ExactPartition ==
    IF phase = "sampling"
    THEN warmup = EmptyChains /\ posterior = EmptyChains
    ELSE \A c \in ChainIds :
         /\ Len(raw[c]) = Tune + Draws
         /\ Len(warmup[c]) = (IF saveWarmup THEN Tune ELSE 0)
         /\ \A j \in 1..Len(warmup[c]) :
               /\ warmup[c][j] = raw[c][j]
               /\ warmup[c][j].tuning
         /\ Len(posterior[c]) = Draws
         /\ \A j \in 1..Draws :
               /\ posterior[c][j] = raw[c][Tune + j]
               /\ ~posterior[c][j].tuning

RequestOrder ==
    /\ Len(innovations) = Len(predictions)
    /\ Len(predictions) <= Total
    /\ (phase \in {"sampling", "ready", "rejected"} => Len(predictions) = 0)
    /\ (phase = "rejected" => conflict)
    /\ (phase \in {"predicting", "done"} => ~conflict)
    /\ (phase = "done" <=> Len(predictions) = Total)

JointPrediction ==
    \A k \in 1..Len(predictions) :
        LET p == predictions[k] IN
        /\ p.chain \in ChainIds
        /\ p.draw \in 0..(Draws - 1)
        /\ k = p.chain * Draws + p.draw + 1
        /\ p.mu3 = posterior[p.chain][p.draw + 1].mu3
        /\ innovations[k] \in NoisePairs
        /\ DOMAIN p.obs = Rows
        /\ \A r \in Rows :
              /\ p.obs[r].source = <<p.chain, Tune + p.draw>>
              /\ p.obs[r].y3 - p.mu3 = 3 * innovations[k][r]
=============================================================================
