----------------------------- MODULE RowCommit -----------------------------
EXTENDS Integers, Sequences, FiniteSets

\* Two folds, one evaluation including its score. Names select fixed inputs.
VARIABLES sample, phase, joined, completion, batches, published
vars == <<sample, phase, joined, completion, batches, published>>
Ids == <<"c","a","d","b">>
Folds == 1..2
Members(xs) == {xs[i] : i \in DOMAIN xs}
Unique(xs) == Len(xs) = Cardinality(Members(xs))
Old == [pred |-> <<0,0,0,0>>, source |-> <<1,2,1,2>>, loss |-> <<218,4>>]

Init ==
    /\ sample \in {"ordered", "shuffled", "duplicate", "foreign", "width",
                   "stale", "empty", "repeat", "overlap", "coverage", "small",
                   "singular", "fail1", "fail2", "both", "scoreFault"}
    /\ phase = "align" /\ joined = <<>> /\ completion = <<>>
    /\ batches = << <<>>, <<>> >> /\ published = Old

LabelIds == CASE sample = "ordered" -> Ids
              [] sample \in {"duplicate", "width"} -> <<"b","d","c","c">>
              [] sample = "foreign" -> <<"b","d","c","z">>
              [] OTHER -> <<"b","d","c","a">>
Labels == IF sample = "ordered" THEN <<1,3,8,12>> ELSE <<12,8,1,3>>
Width == IF sample = "width" THEN 2 ELSE 1
PlanRevision == IF sample = "stale" THEN 6 ELSE 7
TableRevision == 7
X == IF sample = "small" THEN [c |-> 0, a |-> 0, d |-> 0, b |-> 1]
                        ELSE [c |-> 0, a |-> 0, d |-> 1, b |-> 1]
Train == CASE sample = "empty" -> <<Ids, <<>> >>
           [] sample = "repeat" -> << <<"c","d">>, <<"a","b","a">> >>
           [] sample = "overlap" -> << <<"c","d">>, <<"a","d">> >>
           [] sample = "coverage" -> << <<"c","d">>, <<"c","d">> >>
           [] sample = "small" -> << <<"c","a","d">>, <<"b">> >>
           [] sample = "singular" -> << <<"c","a">>, <<"d","b">> >>
           [] OTHER -> << <<"c","d">>, <<"a","b">> >>
Test == CASE sample = "empty" -> << <<>>, Ids >>
          [] sample = "coverage" -> << <<"b","a">>, <<"a","b">> >>
          [] sample = "small" -> << <<"b">>, <<"d","a","c">> >>
          [] sample = "singular" -> << <<"b","d">>, <<"a","c">> >>
          [] OTHER -> << <<"b","a">>, <<"d","c">> >>
Faults == CASE sample = "both" -> Folds
            [] sample = "fail1" -> {1}
            [] sample = "fail2" -> {2}
            [] OTHER -> {}

Index(xs, id) == CHOOSE j \in DOMAIN xs : xs[j] = id
Align ==
    LET result == IF Width # 1 THEN "shape"
                  ELSE IF ~Unique(LabelIds) THEN "duplicateLabel"
                  ELSE IF Members(LabelIds) # Members(Ids) THEN "domain"
                  ELSE "check"
    IN /\ phase = "align" /\ phase' = result
       /\ joined' = IF result = "check"
                     THEN [i \in DOMAIN Ids |-> Labels[Index(LabelIds, Ids[i])]]
                     ELSE <<>>
       /\ UNCHANGED <<sample, completion, batches, published>>

Partition(f) ==
    /\ Unique(Train[f]) /\ Unique(Test[f])
    /\ Members(Train[f]) = Members(Ids) \ Members(Test[f])
    /\ Members(Test[f]) \subseteq Members(Ids)
FoldError(f) == IF Len(Train[f]) = 0 \/ Len(Test[f]) = 0 THEN "emptyView"
                ELSE IF ~Partition(f) THEN "partition" ELSE "ok"
Complete == Unique(Test[1] \o Test[2]) /\ Members(Test[1] \o Test[2]) = Members(Ids)
Sized == \A f \in Folds : Len(Train[f]) >= 2
Ranked == \A f \in Folds : Cardinality({X[id] : id \in Members(Train[f])}) >= 2
Check ==
    /\ phase = "check"
    /\ phase' = IF PlanRevision # TableRevision THEN "revision"
                ELSE IF FoldError(1) # "ok" THEN FoldError(1)
                ELSE IF FoldError(2) # "ok" THEN FoldError(2)
                ELSE IF ~Complete THEN "ownership"
                ELSE IF ~Sized THEN "size"
                ELSE IF ~Ranked THEN "rank"
                ELSE "run"
    /\ UNCHANGED <<sample, joined, completion, batches, published>>

\* At x=0 or 1 the unique line through a valid training pair interpolates.
Predict(f, id) ==
    LET peer == CHOOSE r \in Members(Train[f]) : X[r] = X[id]
    IN joined[Index(Ids, peer)]
Finish(f) ==
    /\ phase = "run" /\ f \notin Members(completion)
    /\ completion' = Append(completion, f)
    /\ batches' = IF f \in Faults THEN batches ELSE
        [batches EXCEPT ![f] = [j \in DOMAIN Test[f] |-> Predict(f, Test[f][j])]]
    /\ phase' = IF Len(completion) = 1 THEN "collect" ELSE "run"
    /\ UNCHANGED <<sample, joined, published>>

Collect ==
    /\ phase = "collect"
    /\ phase' = IF 1 \in Faults THEN "fold1"
                ELSE IF 2 \in Faults THEN "fold2" ELSE "score"
    /\ UNCHANGED <<sample, joined, completion, batches, published>>

Owner(i) == CHOOSE f \in Folds : Ids[i] \in Members(Test[f])
Scatter(i) == batches[Owner(i)][Index(Test[Owner(i)], Ids[i])]
ErrorAt(i) == (Scatter(i) - joined[i])^2
Candidate == [pred |-> [i \in DOMAIN Ids |-> Scatter(i)],
              source |-> [i \in DOMAIN Ids |-> Owner(i)],
              loss |-> <<ErrorAt(1)+ErrorAt(2)+ErrorAt(3)+ErrorAt(4), Len(Ids)>>]
Score ==
    /\ phase = "score"
    /\ phase' = IF sample = "scoreFault" THEN "scoreError" ELSE "done"
    /\ published' = IF sample = "scoreFault" THEN published ELSE Candidate
    /\ UNCHANGED <<sample, joined, completion, batches>>

Finished == phase \notin {"align", "check", "run", "collect", "score"}
Next == Align \/ Check \/ (\E f \in Folds : Finish(f)) \/ Collect \/ Score
        \/ (Finished /\ UNCHANGED vars)
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)
Returns == <>Finished

\* Hand oracle, independent of the lookup, plan predicates and worker order.
Expected == [ordered |-> "done", shuffled |-> "done", duplicate |-> "duplicateLabel",
             foreign |-> "domain", width |-> "shape", stale |-> "revision",
             empty |-> "emptyView", repeat |-> "partition", overlap |-> "partition",
             coverage |-> "ownership", small |-> "size", singular |-> "rank",
             fail1 |-> "fold1", fail2 |-> "fold2", both |-> "fold1",
             scoreFault |-> "scoreError"][sample]
Admitted == sample \in {"ordered", "shuffled", "fail1", "fail2", "both", "scoreFault"}
Aligned == phase = "check" => joined = <<1,3,8,12>>
Preflight == ~Admitted =>
    /\ completion = <<>> /\ batches = << <<>>, <<>> >>
    /\ phase \in {"align", "check", Expected}
BatchOrder ==
    /\ (1 \in Members(completion) => batches[1] =
        (IF sample \in {"both", "fail1"} THEN <<>> ELSE <<8,1>>))
    /\ (2 \in Members(completion) => batches[2] =
        (IF sample \in {"both", "fail2"} THEN <<>> ELSE <<12,3>>))
Verdict == Finished =>
    /\ phase = Expected
    /\ (Admitted => completion \in {<<1,2>>, <<2,1>>})
Atomic == phase # "done" => published = Old
Result == phase = "done" =>
    published = [pred |-> <<3,1,12,8>>, source |-> <<2,1,2,1>>, loss |-> <<40,4>>]
=============================================================================
