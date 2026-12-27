# TR-RESUME-001 · revision 1 · candidate reports

Synthetic, independent observations. Each row includes the first three events `B(1,.5,−2) U(1,−2,.2) V(1,.18)`. Names below report explicit tuples or events; overrides replace only the stated observation.

- `S = (1,.2,−2,[.18])`, `Z = (0,0,0,[])`, `F = (2,.42,−2.2,[.18,.0128])`.
- `T = B(2,.18,−1.2) U(2,−2.2,.42) V(2,.0128)`.
- `C`: uninterrupted, T, complete F.
- `R`: full save S, clear to Z, restore S, T, complete F.
- `W`: weights save `(1,.2)`, clear to Z, reject `IncompleteCheckpoint` with state Z and no trained output.

| ID | Observations |
| --- | --- |
| A | R, restored `(1,.2,0,[.18])`, then `B(2,.18,−1.2) U(2,−1.2,.32) V(2,.0648)`, complete `(2,.32,−1.2,[.18,.0648])` |
| B | W |
| C | R, inserted `V(1,.18)` immediately after restore |
| D | C |
| E | R, restored `(1,.2,−2,[])`, complete `(2,.42,−2.2,[.0128])` |
| F | W, state at rejection `(1,.2,0,[])` |
| G | R |
| H | C, second validation `V(3,.0128)` |
| I | R, restored tuple not reported |
| J | W, revision 0 |
| K | R, first saved velocity 0 |
| L | R, second batch gradient reported as −2 |
