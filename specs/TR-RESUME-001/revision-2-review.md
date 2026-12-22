# TR-RESUME-001 · revision 2 addendum · grading record

A separate AI reader received only the [contract](README.md) and [three new reports](revision-2.md), not the original verdicts or an answer key. One paper pass, no reported ambiguity. No execution or change to revision 1.

The first validation leaves `(1,.2,−2,[.18])`. Starting from that restored state, the gradient is `2(2·.2−1) = −1.2`, velocity `−2/2−1.2 = −2.2`, weight `.2+.22 = .42`, validation loss `(2·.42−1)²/2 = .0128`. The suffix must be `B U V`, with one applied update. Compare it independently of the final tuple.

| ID | Verdict | First diagnostic |
| --- | --- | --- |
| A | Pass | Complete ordered suffix and final tuple agree. |
| B | Insufficient evidence | No observed suffix. Final weights cannot establish event multiplicity. |
| C | Behavior mismatch | Third suffix event is another `U(2,−2.2,.42)` instead of `V(2,.0128)`. |

This catches a **reported** extra update. It does not establish that instrumentation reports every applied update. No new TLC coverage, checkpoint implementation, runtime measurement or maintainer acceptance.
