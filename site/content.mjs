// Each worked case is paired with its model and configuration at build time.
export const examples = [
  {
    model: 'ScoreMerge', slug: 'merge-scores', area: 'Metrics',
    title: 'Which average did you ask for?',
    summary: 'Three predictions give a mean squared error of 14/3 per row or 23/4 per fold. The difference is who gets equal weight.',
    body: `<h2>Match by ID before adding</h2>
      <p>Predict 1, 4 and 2 for rows 1, 2 and 3. The labels arrive in a different order: row 3 has target 5, row 1 has 0 and row 2 has 2. Match by ID and the squared errors are 1, 4 and 9.</p>
      <p>Put rows 1 and 2 in the first fold and row 3 in the second. Giving each row equal weight yields <strong>(1 + 4 + 9) / 3 = 14/3</strong>. Giving each fold equal weight yields <strong>(5/2 + 9) / 2 = 23/4</strong>. The second calculation gives row 3 half the weight of the whole evaluation.</p>
      <h2>Reject the whole delivery</h2>
      <p>First receive row 1. Next receive rows 1 and 2 together. Row 1 is a duplicate, so reject both. A final delivery of rows 2 and 3 must still succeed. Without it, three row occurrences would hide two missing rows.</p>
      <h2>Round only at the end</h2>
      <p>The model uses a small ruler marked in halves. The equal-fold score 5.75 is halfway between ticks 11 and 12. Choose the even tick, 12. Change the last prediction to 3 and the equal-fold score becomes 3.25. This time choose tick 6, not 7.</p>
      <p><a download href="/specs/ScoreMerge.tsv">Download six worked cases (TSV)</a>. A dash means an empty delivery or an absent result. The fold columns store sum and count, not a quotient. The final two columns are binary64 bits in hexadecimal, rounded from the exact ratios, not from the half ticks.</p>
      <p class="note">The model checks the small ruler. It does not verify a floating-point implementation.</p>`,
  },
  {
    model: 'FoldPlan', slug: 'validate-folds', area: 'Classical ML',
    title: 'Count each training row',
    summary: 'A split can hold out every row exactly once and still give one training row twice the weight.',
    body: `<h2>Five rows, two folds</h2>
      <p>Number the rows from 0 to 4. Hold out rows 3 and 4 in the first fold and rows 0, 1 and 2 in the second. The held-out lists form a perfect partition.</p>
      <p>Now train the first fold on <code>[0, 1, 1, 2]</code>. As a set this looks like the complement of the held-out rows. As a sequence it asks the fit to use row 1 twice.</p>
      <h2>Check before fitting</h2>
      <p>For this kind of cross-validation, check sample counts first. Then check every position, including the training lists, for range and multiplicity. A bad second fold must prevent the first fit too. Preserve the supplied order when gathering valid rows.</p>
      <p class="note">This rule is for complementary folds. Sampling with replacement is a different experiment.</p>`,
  },
  {
    model: 'RefitScore', slug: 'score-by-row', area: 'Classical ML',
    title: 'Score predictions by row',
    summary: 'The same two predictions can give a mean squared error of 200 or 136. Only one score respects the original rows.',
    body: `<h2>Start with a fresh fit</h2>
      <p>Fit a scaler on 0 and 2, then refit it on 10 and 14. The second fit has mean 12 and population variance 4. The old data no longer count. With targets 21 and 29, the fitted line is <code>25 + 4z</code> on the standardized feature, or <code>1 + 2x</code> on the original scale.</p>
      <h2>Keep the pairings</h2>
      <p>Row b has input 6 and target 13. Row d has input −2 and target 17. Ask for d first. The predictions are −3 for d and 13 for b. Match by row and the squared errors are 400 and 0. Their mean is <strong>200</strong>.</p>
      <p>Sorting predictions and targets separately pairs −3 with 13 and 13 with 17. That gives (256 + 16) / 2 = 136. It looks better because it answers a different question.</p>
      <p class="note">Changing request order must change the returned order, never the score. A missing, repeated or unknown target ID must not produce a score.</p>`,
  },
  {
    model: 'MergeCheck', slug: 'reject-partial-merges', area: 'Metrics',
    title: 'Reject a partial merge',
    summary: 'A bad incoming count must not change the answer you already computed.',
    body: `<h2>One correct prediction</h2>
      <p>Start with one true positive. The cached accuracy is 1 out of 1. Merge two false positives and a false negative. The correct answer is now 1 out of 4, so the cached result must be replaced.</p>
      <h2>What if a field is missing?</h2>
      <p>Suppose a shard supplies one more true positive but omits its false-negative count. Adding the first field before noticing the missing one would corrupt the total. Validate the entire shard before committing any counts.</p>
      <p>The model also tries a negative count, an empty contribution and an incoming total that would exceed a four-row limit. That small limit makes the boundary easy to check. It is not a proposed limit on datasets.</p>
      <p class="note">A rejected merge leaves all four counts and the previous result intact. An empty contribution to a nonempty total is different from asking for accuracy with no observations.</p>`,
  },
  {
    model: 'Pipeline', slug: 'train-test-leakage', area: 'Classical ML',
    title: 'When a perfect score hides a leak',
    summary: 'Change one held-out row and see what the standardizer learned.',
    body: `<h2>Fit a straight line</h2>
      <p>Train on inputs 0, 2 and 4 with targets 1, 5 and 9. Hold back inputs 6 and 8. The training mean is 2 and the population variance is 8/3. Standardize using those values, then fit a line with an intercept.</p>
      <pre><code>Training inputs       0   2   4
Training targets      1   5   9
Held-out inputs       6   8
Predictions          13  17</code></pre>
      <p>The line is <code>y = 2x + 1</code>. Its mean squared error on the two held-out rows is zero.</p>
      <h2>Change just one input</h2>
      <p>Replace the held-out 8 with 800. The prediction for that row becomes 1,601. The fitted mean must still be 2, the variance must still be 8/3 and the prediction for 6 must still be 13.</p>
      <p class="note">If we had standardized all five original rows before splitting, the mean would have been 4. The original line would still score perfectly. Checking the fitted state catches a bug the score misses.</p>
      <h2>Now switch the folds</h2>
      <p>Train instead on 6 and 8, with targets 13 and 17. The training mean is 7. When 8 becomes 800, the mean must become 403. A check that demands the same fitted state in both experiments would now reject the <em>correct</em> answer.</p>
      <p>The isolation rule applies to each fit separately. Read <a href="/blog/grading-a-pipeline/">how we grade the two folds</a>.</p>`,
  },
  {
    model: 'Posterior', slug: 'future-observations', area: 'Bayesian',
    title: 'One mean, two future observations',
    summary: 'Distinguish uncertainty about a parameter from the noise in a new measurement.',
    body: `<h2>Start with two measurements</h2>
      <p>Give an unknown mean a standard Normal prior. Observe 1 and 3 with independent Normal noise of standard deviation 1. The prior and both observations each contribute one unit of precision.</p>
      <pre><code>Posterior mean        (0 + 1 + 3) / 3 = 4/3
Posterior variance    1 / 3
Predictive variance   1 / 3 + 1 = 4/3</code></pre>
      <h2>Keep the observations together</h2>
      <p>For a single retained draw of the mean, generate two observations with separate noise values. If the mean is 5/3 and the noise values are −1 and +1, the resulting observations are 2/3 and 8/3.</p>
      <p class="note">Drawing a new mean for each observation preserves both marginal variances but destroys their shared covariance of 1/3.</p>
      <p>The finite model tracks chain identity, warmup and the source of each observation. The numbers are witnesses to the arithmetic, not samples from a Normal generator.</p>`,
  },
  {
    model: 'Effects', slug: 'replay-a-guide', area: 'Inference',
    title: 'Replay a guide without drawing twice',
    summary: 'Follow a latent value from a variational guide into the model that scores it.',
    body: `<h2>Draw once</h2>
      <p>Use the <a href="/examples/future-observations/">two-measurement model</a>. A guide proposes a value for the unknown mean. The model must score that same value against its prior and the observations. Drawing a replacement would score a different proposal.</p>
      <h2>Take a smaller batch</h2>
      <p>At a proposed mean of 2, each observation has a squared residual of 1. The prior contributes a squared distance of 4. Ignoring constants and the common factor of one half, the full score is 6.</p>
      <pre><code>Full data         4 + 1 + 1 = 6
One observation   4 + 2 × 1 = 6
Wrong scaling     2 × (4 + 1) = 10</code></pre>
      <p class="note">The likelihood represents a sample of the observations. The prior belongs to the whole model. Only the likelihood gets the batch multiplier.</p>
      <p>For other proposals the individual batch scores can differ. Their average must match the full-data result. The model also checks duplicate names, event shape and the guide entropy term.</p>`,
  },
  {
    model: 'Training', slug: 'resume-training', area: 'Deep learning',
    title: 'Resume the experiment, not just the weights',
    summary: 'Two optimizer steps reveal exactly what a checkpoint needs to preserve.',
    body: `<h2>Follow one weight</h2>
      <p>Start with a weight and velocity of zero. Predict <code>2w</code> against a target of 1, with half squared error as the loss. At each step add the gradient to half the previous velocity and subtract one tenth of that new velocity from the weight.</p>
      <pre><code>Step    Gradient    Velocity    Weight
   1        −2.0        −2.0      0.20
   2        −1.2        −2.2      0.42</code></pre>
      <h2>Interrupt after step one</h2>
      <p>Restore the weight of 0.20 but forget the velocity. The second update now uses −1.2 instead of −2.2, ending at 0.32. It still improves the loss. It is a different experiment.</p>
      <p class="note">A checkpoint for inference can contain just the prediction state. A training checkpoint must also recover optimizer state and the position in the run.</p>
      <p>The model compares the event sequence of a continuous run with a full restart. It rejects a weights-only restart before the next update.</p>`,
  },
  {
    model: 'Metrics', slug: 'uneven-batches', area: 'Metrics',
    title: 'Why averaging accuracies can be wrong',
    summary: 'Combine two unequal batches without giving the smallest one the most influence.',
    body: `<h2>Four rows, two batches</h2>
      <p>Predict <code>[1, 1, 0, 1]</code> for labels <code>[1, 0, 1, 0]</code>. The first batch contains just the first row, and it is correct. The second batch contains three rows, all incorrect.</p>
      <pre><code>Average of accuracies  (1 + 0) / 2 = 50%
Accuracy of all rows   (1 + 0) / 4 = 25%</code></pre>
      <h2>Merge counts first</h2>
      <p>Carry the number of correct predictions and total observations for each batch. Add those counts separately. Divide once, after both batches arrive.</p>
      <p class="note">Reversing the arrival order must leave the result unchanged. Starting a new epoch must clear both counts.</p>
      <p>The model explores all 16 binary prediction vectors for these labels, both merge orders and a second epoch with the predictions flipped.</p>`,
  },
];

export const posts = [
  {
    slug: 'a-reference-without-a-rust-dependency', date: '2026-12-29',
    title: 'What should travel with a model?',
    summary: 'A second implementation should be able to reproduce the answer without copying the first one.',
    body: `<p>We plan to build Priory in Rust as the reference implementation. Suppose someone later wants to express the same scoring rule as a pure fold in Haskell or a parallel reduction in Bend2. Which details have to survive?</p>
      <h2>Keep the decisions, not the loop</h2>
      <p>In our <a href="/examples/merge-scores/">three-row example</a>, a delivery containing one repeated row and one new row must be rejected as a unit. A parallel worker can compute both losses ahead of time. It cannot commit the new row before learning that its partner was a duplicate.</p>
      <p>That distinction is why we specify the replies as well as the final score. A different representation can make the rule easier to prove or faster to run. If it exposes a case we missed, we want that example back in the shared contract.</p>
      <h2>What if the answers differ?</h2>
      <p>Check the mathematics and the recorded inputs. The Rust answer can be wrong too. Each implementation needs its own proof and measurements. The worked cases are a starting point, not a claim that any of these implementations ships today.</p>`,
  },
  {
    slug: 'the-old-ticket', date: '2026-12-22',
    title: 'The worker with the old ticket',
    summary: 'When the same person resumes work on another machine, a matching username is not enough to accept a result.',
    body: `<p>Imagine starting a long verification run on a laptop. It goes offline, so you pick up the work on a second machine. Then the laptop reconnects and submits a passing result. Both machines belong to you. Which result counts?</p>
      <h2>Check the assignment, not just the name</h2>
      <p>In our model, the first assignment has ticket 1. When it expires, the next assignment gets ticket 2. The laptop’s report may explain an earlier failure, but only the live ticket can submit new work.</p>
      <p>We removed the ticket-number check in a disposable copy of the model. The checker found a counterexample: claim the work, let the assignment expire, reclaim it under the same name and submit the old ticket.</p>
      <h2>What the check establishes</h2>
      <p>The <a href="https://github.com/aither-computer/factory/blob/d24ad2dc4f0a46addae0d4e0ac1e9a3e03fc819f/Delivery.tla">shared Factory model</a> covers one packet and two possible owners. It also checks that a merge cannot publish a release on its own. The <a href="https://github.com/aither-computer/factory/issues/1#issuecomment-7965879666">run record</a> lists the faults we tried.</p>
      <p>Real machines can fail between checking a ticket and recording a result. We still need to show that the actual system performs those two actions as one decision. That’s why we haven’t handed scheduling to a bot.</p>`,
  },
  {
    slug: 'grading-the-grader', date: '2026-12-22',
    title: 'What a passing report can tell us',
    summary: 'A training run can report the right final weight and the wrong number of updates. How would we know?',
    body: `<p>Suppose a training run stops after its first update. After a restart, one batch remains. We expect a batch, one update and a validation. A report lists two updates but still gives the right final weight. Would you accept it?</p>
      <h2>Read the events, not just the result</h2>
      <p>We would reject that report. If the event history were missing instead, we couldn’t tell whether the update happened twice. That distinction matters: an incomplete record calls for better evidence, not necessarily a change to the optimizer.</p>
      <p>Even a perfect report leaves a question open. Did the implementation record every update? We need independent observation and a proof connecting state changes to those events. Our <a href="/examples/resume-training/">bounded restart model</a> checks a small protocol, not a running optimizer.</p>
      <h2>Two separate decisions</h2>
      <p>We’re reviewing the grading rules by hand. Once that review is accepted, we can commission internal tools to help check the evidence while we continue reading the Python sources. Starting the Rust library still requires the full source review, an independently tested grading process and explicit approval.</p>`,
  },
  {
    slug: 'same-answer-different-experiment', date: '2026-12-22',
    title: 'When the final number hides a mistake',
    summary: 'Three paper exercises ask what a reviewer needs to see beyond a prediction, a loss or a final weight.',
    body: `<p>If two future observations have the right mean and variance, can their joint prediction still be wrong? Yes. If they should share one uncertain parameter, drawing it twice can erase their dependence without changing either marginal.</p>
      <h2>Keep the source of each value</h2>
      <p>In our <a href="/examples/future-observations/">posterior example</a>, a reviewer asks which chain and draw supplied the parameter for each row. Two identical numbers from different draws do not establish that the rows shared a draw.</p>
      <h2>Check the pieces before averaging</h2>
      <p>In the <a href="/examples/replay-a-guide/">variational example</a>, swap two observations’ contributions. Their average is unchanged. A reviewer needs both values and their row identities to catch the swap.</p>
      <h2>Inspect the restart boundary</h2>
      <p>A <a href="/examples/resume-training/">resumed training run</a> can lose momentum when it saves state or when it loads it. The final weight alone doesn’t tell us where to look. We ask for separate observations on both sides of the restart.</p>
      <p>These are paper exercises. We used synthetic reports and a separate AI reader to check whether the instructions distinguish an incorrect answer from missing evidence. The <a href="/docs/#verification">bounded models</a> check different questions. We haven’t run a Priory estimator or proved that Rust matches the reference libraries.</p>`,
  },
  {
    slug: 'grading-a-pipeline', date: '2026-12-22',
    title: 'Which fit should change?',
    summary: 'A five-row exercise for the people who will judge Priory’s first pipeline.',
    body: `<p>Imagine two reports from a regression experiment. Both predict every target correctly. One learned the scaling statistics from three training rows. The other quietly used all five rows. What would you need to see to tell them apart?</p>
      <h2>Ask for the fitted state</h2>
      <p>In our <a href="/examples/train-test-leakage/">worked example</a>, the training inputs are 0, 2 and 4. A report with a fitted mean of 4 rather than 2 has already failed, even before we look at the predictions. We ask for the training row identities too: a mean alone cannot tell us where it came from.</p>
      <h2>Give the reviewer a harder case</h2>
      <p>Change one held-out input from 8 to 800, keeping its label fixed. Then swap the roles of the training and held-out rows. The same change that must leave the first fit alone must now affect the second. Our reviewer has to catch both a scaler that sees too much and a second fit that stubbornly stays the same.</p>
      <p>Order matters too. If we ask for the changed row first, its prediction must come first. A score that compares the reversed predictions with the original target order penalizes the model for a bookkeeping error.</p>
      <h2>Review before automation</h2>
      <p>Our first manual review packet contains 18 synthetic reports. Some describe incorrect behavior. Others omit the evidence needed to decide. A missing fitted mean cannot establish leakage, but it cannot establish a clean fit either.</p>
      <p>This exercise is about the reviewer’s judgment. The <a href="/docs/#verification">bounded specification</a> checks a separate question: which states the model can reach. Neither is a claim about a shipped Rust estimator.</p>`,
  },
  {
    slug: 'before-the-first-fit', date: '2026-12-22',
    title: 'Before the first fit',
    summary: 'Why we started a Rust machine learning library by looking for convincing wrong answers.',
    body: `<p>A straight line can score perfectly even when a pipeline learns from the test set. That makes it an excellent first example for Priory.</p>
      <p>Suppose we standardize a column, then fit a line with an intercept. If we accidentally include test rows when we compute the scale, the fitted line can compensate for the change of coordinates. Both pipelines produce the right predictions. Only one respected the split.</p>
      <h2>What should a test observe?</h2>
      <p>Our <a href="/examples/train-test-leakage/">first worked case</a> keeps the training rows fixed and changes a single held-out value. We inspect the fitted mean and variance. If either changes, we have learned something we should not know.</p>
      <p>We found similar traps across the four libraries that inspired us. A Bayesian prediction can have the right mean but the wrong uncertainty. A variational objective can give the prior too much weight. A resumed training run can keep improving while taking the wrong steps.</p>
      <h2>Writing down the promise</h2>
      <p>We are describing these behaviors in TLA+, a language for specifying systems as states and transitions. For each case we deliberately change one rule and check that the model checker detects the difference. A specification that accepts the broken behavior needs more work.</p>
      <p>The initial five models passed their bounded checks and each rejected its targeted change. That tells us something about the specifications. It says nothing yet about a Rust implementation.</p>
      <h2>What comes next</h2>
      <p>We are mapping the reference behavior to precise contracts before writing the library. We intend to verify Rust against those contracts using Anneal and Lean, and to make the assumptions around external kernels visible. In the meantime, you can <a href="/examples/">work through the cases</a> and inspect each model yourself.</p>`,
  },
];
