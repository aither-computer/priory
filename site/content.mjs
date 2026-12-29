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
    model: 'RowCommit', slug: 'publish-evaluation', area: 'Classical ML',
    title: 'When is a score ready?',
    summary: 'Both folds have produced predictions. If scoring fails, which result should you see?',
    body: `<h2>Four rows, two lines</h2>
      <p>Your last model predicted zero on every row. Now you want to compare it with a line fitted separately in each training fold.</p>
      <pre><code>Row       c   a   d   b
Input     0   0   1   1
Target    1   3   8  12</code></pre>
      <p>Train on c and d. The line is <code>1 + 7x</code>. Request b and a, in that order, and get 8 and 1. Train on a and b instead. The line is <code>3 + 9x</code>. Request d and c and get 12 and 3.</p>
      <h2>Put each prediction back on its row</h2>
      <p>In the table’s original order the predictions are 3, 1, 12 and 8. Subtract the matching targets and the errors are 2, −2, 4 and −4. The mean squared error is <code>(4 + 4 + 16 + 16) / 4 = 10</code>.</p>
      <p>Now suppose scoring stops with an error. If you replace the predictions as soon as the second fold finishes, the new lines appear beside the old model’s score of <strong>54.5</strong>. You might conclude the lines made no difference.</p>
      <p class="note">When you ask for predictions and a score together, keep the previous result until both are ready. A failed evaluation should leave the last complete answer intact.</p>
      <p>The model checks both orders in which the folds can finish, including a case where scoring fails after both have succeeded.</p>`,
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
      <p>The isolation rule applies to each fit separately. Read <a href="/blog/grading-a-pipeline/">why scaling can hide a leak</a>.</p>`,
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
    slug: 'same-answer-different-experiment', date: '2026-12-22',
    title: 'When the final number hides a mistake',
    summary: 'Two models can predict the same distribution for each reading but disagree about the difference between readings.',
    body: `<p>Suppose you’re about to measure the same quantity twice. You’re uncertain about its true value, and the instrument adds fresh noise each time. If you subtract one reading from the other, which uncertainty disappears?</p>
      <h2>Two readings, one unknown</h2>
      <p>In our <a href="/examples/future-observations/">two-measurement example</a>, the unknown mean μ has posterior mean 4/3 and variance 1/3. Each new reading adds independent noise with mean zero and variance 1. The noise is independent of μ.</p>
      <pre><code>First reading    Y₁ = μ + ε₁
Second reading   Y₂ = μ + ε₂</code></pre>
      <p>Either reading on its own has mean 4/3 and variance 1/3 + 1 = 4/3. A simulator that draws a fresh μ for each reading gets both of those numbers right. It even gets each reading’s entire distribution right.</p>
      <h2>Ask about the difference</h2>
      <p>With a shared draw, the unknown mean cancels. The difference is ε₁ − ε₂, with variance 2. With independent draws, the difference also includes μ₁ − μ₂. That adds another 2/3 to the variance.</p>
      <table><thead><tr><th scope="col">Quantity</th><th scope="col">Shared μ</th><th scope="col">Fresh μ</th></tr></thead>
      <tbody><tr><th scope="row">Variance of Y₁</th><td>4/3</td><td>4/3</td></tr>
      <tr><th scope="row">Covariance of Y₁ and Y₂</th><td>1/3</td><td>0</td></tr>
      <tr><th scope="row">Variance of Y₁ − Y₂</th><td>2</td><td>8/3</td></tr></tbody></table>
      <p class="note">A fresh mean for each reading describes two different quantities. That may be a useful model, but it answers a different question.</p>
      <h2>What to draw together</h2>
      <p>For repeated measurements of one quantity, draw a mean once, then draw both noise values. Repeat that whole procedure for the next simulated pair. Keep the pair together when you compute differences.</p>
      <p>This is why a collection of one-dimensional prediction intervals can’t replace a joint prediction. Before summarizing a simulation, write down what you’ll compare. If the comparison uses two rows together, the dependence between them is part of the answer.</p>`,
  },
  {
    slug: 'grading-a-pipeline', date: '2026-12-22',
    title: 'Which fit should change?',
    summary: 'A regression line can hide a data leak. Moving one observation between folds makes the leak visible.',
    body: `<p>Train a line on inputs 0, 2 and 4 with targets 1, 5 and 9. Hold out 6 and 8, with targets 13 and 17. Standardize the inputs and fit by ordinary least squares with an intercept. You get a perfect score.</p>
      <p>Now make a mistake. Compute the mean and scale on all five rows, including the test set, before fitting the line on the three training rows. You still get a perfect score. Why?</p>
      <h2>A change of coordinates</h2>
      <p>Call the center you used <em>c</em> and the positive scale <em>s</em>. For a standardized input <code>z = (x − c) / s</code>, the line through the training points can be written two ways:</p>
      <pre><code>y = 1 + 2x
  = (1 + 2c) + (2s)z</code></pre>
      <p>The intercept absorbs the shift and the slope absorbs the scale. In exact arithmetic the two fits give the same predictions on the original axis. The fitted centers, however, are 2 and 4. Only the first one comes from the training rows alone.</p>
      <h2>Change one input, not its label</h2>
      <p>Replace 8 with 800, leaving its target at 17. In the first fold, the training set hasn’t changed. The center must stay at 2. The prediction for the changed row jumps from 17 to 1,601, exactly as it should.</p>
      <p>Now swap the roles of the two sets. The changed row is part of training. With inputs 6 and 8, the center was 7 and the slope was 2. With 6 and 800, the center is 403 and the slope on the original axis is just <code>4 / 794</code>.</p>
      <p class="note">A held-out row must not influence the fit that predicts it. It can and usually should influence a different fit that trains on it.</p>
      <p>Try the <a href="/examples/train-test-leakage/">worked example</a>, then ask a separate question: if the predictions come back in a different order, <a href="/examples/score-by-row/">which target belongs to each prediction?</a></p>`,
  },
  {
    slug: 'before-the-first-fit', date: '2026-12-22',
    title: 'Before the first fit',
    summary: 'Why we started a Rust machine learning library by looking for convincing wrong answers.',
    body: `<p>A straight line can score perfectly even when a pipeline learns from the test set. That makes it an excellent first example for Priory.</p>
      <p>Suppose we standardize a column, then fit a line with an intercept. If we accidentally include test rows when we compute the scale, the fitted line can compensate for the change of coordinates. Both pipelines produce the right predictions. Only one respected the split.</p>
      <h2>What should a test observe?</h2>
      <p>Our <a href="/examples/train-test-leakage/">first worked case</a> keeps the training rows fixed and changes a single held-out value. We inspect the fitted mean and variance. If either changes, we have learned something we should not know.</p>
      <p>Other models can hide mistakes just as easily. A Bayesian prediction can have the right mean but the wrong uncertainty. A variational objective can give the prior too much weight. A resumed training run can keep improving while taking the wrong steps.</p>
      <h2>Writing down the promise</h2>
      <p>We first described these behaviors in TLA+. The downloadable models now use Quint to express states and transitions. For each case we deliberately change one rule and check that the model checker detects the difference. A specification that accepts the broken behavior needs more work.</p>
      <p>The initial five models passed their bounded checks and each rejected its targeted change. That tells us something about the specifications. It says nothing yet about a Rust implementation.</p>
      <h2>What comes next</h2>
      <p>We are mapping the reference behavior to precise contracts before writing the library. We intend to verify Rust against those contracts using Anneal and Lean, and to make the assumptions around external kernels visible. In the meantime, you can <a href="/examples/">work through the cases</a> and inspect each model yourself.</p>`,
  },
];
