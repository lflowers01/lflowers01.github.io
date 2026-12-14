---
rank: 8
title: Turning Codes of Planar Spanning Paths
date: '2026-12-13'
area: Discrete geometry
summary: 'Lean 4 proofs on turning codes of planar spanning paths: O(n log n) coverings of convex point sets for all codes (Conjecture 4.3 on convex sets), a computer-free (24/5) quarter-power general-position bound, 3 ≤ n ≤ 7 Walsh–Fourier symmetry vs. n = 8 asymmetry, and even-n convex path decompositions.'
problem: 'Given n planar points in general position and a binary sequence of left and right turns, can o(n²) spanning paths of that turning code cover every segment, how many paths can realize one code, and which codes partition convex complete graphs?'
posed_by: 'Todor Antić, Mahmoud Elashmawi, Jelena Glišić, Morteza Saghafian, Josef Tkadlec, and Carola Wenk (arXiv:2612.11185, Section 4 & Theorem 1.3, December 7, 2026)'
result: 'Proved across 33 theorems in Lean 4: O(n log n) spanning-path coverings for every turning code on every strictly convex n-point set (resolving Conjecture 4.3 on convex sets), a computer-free four-block general-position frequency bound with base (24/5) to the 1/4, exact complement and reversal invariance for 3 ≤ n ≤ 7 versus an integer 8-point 72 ≠ 68 witness, and convex K₂ₘ decomposition and obstruction families.'
verification: 'Verified in Lean 4 (kernel-checked, comparator-audited)'
toolchain: 'Lean v4.36.0 · Mathlib v4.36.0 · 0 sorry · 0 native_decide'
declarations:
  - TurningCodes.orient2D_parabolaSet
  - TurningCodes.parabolaSet_inConvexCCWPosition
  - TurningCodes.turningCode_eq_convexTurningCode_of_convexCCW
  - TurningCodes.convexDecomposable_imp_gpDecomposable
  - TurningCodes.klein4_convex_decomp_iff
  - TurningCodes.zigzag_convex_decomp
  - TurningCodes.zigzag_gp_decomp
  - TurningCodes.allLeft_convex_decomp
  - TurningCodes.allLeft_gp_decomp
  - TurningCodes.balanced_two_run_convex_decomp
  - TurningCodes.balanced_two_run_gp_decomp
  - TurningCodes.piecewise_affine_odd_half_decomp
  - TurningCodes.single_switch_convex_decomp_eight
  - TurningCodes.llrlCode_not_convexDecomposable
  - TurningCodes.convexFreq_nearZigzagCode
  - TurningCodes.convexDecomposable_four_all
  - TurningCodes.convexDecomposable_six_iff
  - TurningCodes.universal_pairing_freq_le
  - TurningCodes.universal_three_block_freq_le
  - TurningCodes.universal_four_block_freq_le
  - TurningCodes.universal_four_block_freq_refined
  - TurningCodes.gpFreq_revCompCode
  - TurningCodes.gpFreq_zigzag_odd_eq_comp
  - TurningCodes.walshCoeff_odd_eq_zero_of_le_seven
  - TurningCodes.gpFreq_compCode_eq_of_le_seven
  - TurningCodes.gpFreq_revCode_eq_of_le_seven
  - TurningCodes.exists_gp_eight_zigzag_freq_ne_comp
  - TurningCodes.peeling_covers_switch_chords
  - TurningCodes.exists_path_with_chord
  - TurningCodes.convexCoveredBy_of_equalBigrams_le
  - TurningCodes.twoArc_turn_decoupling
  - TurningCodes.convexCoveredBy_n_log_n
  - TurningCodes.gpCoveredBy_convex_n_log_n
palomar_status: Mechanical preflight passed (Palomar submission pending)
repo: https://github.com/lflowers01/turning-codes-spanning-paths
commit: 8fefadb31d793cc95c8783168a5930d17c1518c7
pdf: /assets/projects/turning-codes-spanning-paths.pdf
author: Lucas Daniel Flowers
ai_system: Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) and OpenAI Codex CLI (gpt-6.2-sol)
disclosure: 'Author: Lucas Daniel Flowers (Purdue University). Disclosure: Candidate screening, mathematical derivations, standalone Python verification, Lean 4 formalization, manuscript drafting, and this interactive page were carried out with Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) under the direction and responsibility of Lucas Daniel Flowers, with read-only pre-submission editorial review by OpenAI Codex CLI (gpt-6.2-sol).'
source_label: 'arXiv:2612.11185'
source_url: https://arxiv.org/abs/2612.11185v1
---

## Left and right turns along planar spanning paths

Given *n* ≥ 3 points *S* in the plane with no three collinear, a directed spanning path *p*<sub>0</sub> → *p*<sub>1</sub> → … → *p*<sub>*n*−1</sub> bends at each of its *n* − 2 interior vertices. Recording `L` when the signed determinant `orient2D`(*p*<sub>*i*</sub>, *p*<sub>*i*+1</sub>, *p*<sub>*i*+2</sub>) > 0 (a counterclockwise left turn) and `R` when `orient2D` < 0 (a clockwise right turn) assigns the path its **turning code** *w* ∈ {`L`, `R`}<sup>*n*−2</sup>, with realization count `gpFreq`(*S*, *w*):

> `turningCode`(*S*, π)<sub>*i*</sub> = `L` &ensp;⟺&ensp; `orient2D`(*S*(π<sub>*i*</sub>), *S*(π<sub>*i*+1</sub>), *S*(π<sub>*i*+2</sub>)) > 0.

In [`arXiv:2612.11185v1`](https://arxiv.org/abs/2612.11185v1) (December 7, 2026), Todor Antić, Mahmoud Elashmawi, Jelena Glišić, Morteza Saghafian, Josef Tkadlec, and Carola Wenk introduced turning codes, proved a computer-free 1-anchor bound *n*! / 2<sup>⌊(*n*−1)/2⌋</sup> (base √2 ≈ 1.414214) alongside a 3,315-order-type computer-assisted bound of base (720/61)<sup>1/6</sup> ≈ 1.508369 (Theorem 1.3), and posed Conjectures 4.1–4.4 in Section 4—asking in Conjecture 4.3 (generalizing Dumitrescu, Pach, Saghafian, and Scott 2026) whether *o*(*n*<sup>2</sup>) paths of code *w* always cover all edges of the complete geometric graph *K*<sub>*n*</sub>\[*S*\], and asking which codes partition convex *K*<sub>2*m*</sub> into *m* edge-disjoint spanning paths.

## Convex O(n log n) coverings, universal bounds, and symmetry thresholds

Thirty-three kernel-checked theorems in [`Solution.lean`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/8fefadb31d793cc95c8783168a5930d17c1518c7/Solution.lean) establish four main results while leaving general-position Conjectures 4.1–4.4 and multi-switch convex *K*<sub>*n*</sub> characterization for *n* ≥ 8 open:

- **Convex Conjecture 4.3 in *O*(*n* log *n*) paths:** For every strictly convex *n*-point set *S* (*n* ≥ 3) and every code *w* ∈ {`L`, `R`}<sup>*n*−2</sup>, at most 84*n*(⌊log<sub>2</sub> *n*⌋ + 1) = *O*(*n* log *n*) = *o*(*n*<sup>2</sup>) spanning paths of code *w* cover every edge of *K*<sub>*n*</sub>\[*S*\] (general-position Conjecture 4.3 for arbitrary codes remains open beyond convex sets).
- **Computer-free universal upper bound:** On every general-position *n*-point set (*n* ≥ 4), `gpFreq`(*S*, *w*) ≤ *n*! · (5/24)<sup>⌊(*n*−2)/4⌋</sup> with remainder factors `/6, /2, /3` (exponential base (24/5)<sup>1/4</sup> ≈ 1.480166) holds without order-type enumeration—improving Theorem 1.3's computer-free 1-anchor bound at *n* = 6, 8, 10 (150 < 180, 4,200 < 5,040, 157,500 < 226,800) and all *n* ≥ 12, while *n* ∈ {5, 7, 9, 11} favors the 1-anchor bound and computer-assisted (720/61)<sup>1/6</sup> remains tighter asymptotically.
- **Walsh–Fourier symmetry up to *n* = 7 vs. *n* = 8 asymmetry:** Every general-position set of 3 ≤ *n* ≤ 7 points has vanishing odd-degree Walsh–Fourier coefficients and equal counts across *w*, `compCode` *w*, `revCode` *w*, and `revCompCode` *w* (plus odd-*n* zigzag complement equality for all *n* = 2*m* + 1 ≥ 3), whereas the single-digit integer 8-point set `witnessS8` realizes 72 `LRLRLR` paths versus 68 `RLRLRL` paths (interactive above).
- **Even-*n* convex *K*<sub>2*m*</sub> decompositions & obstructions:** Formalizes Walecki zigzags and Theorem 1.7 `L`<sup>2*m*−2</sup> spirals, proves balanced `L`<sup>*m*−1</sup>`R`<sup>*m*−1</sup> decompositions for all *m* ≥ 2 (closing *n* ≡ 2 mod 4 via antipodal terraces beyond `%`-commented 4 ∣ *n* multipliers), piecewise-affine `L`<sup>*m*</sup>`R`<sup>*m*−2</sup> for odd *m* ≥ 3, all single-switch codes `L`<sup>*a*</sup>`R`<sup>6−*a*</sup> on *K*<sub>8</sub> (including non-rotational `LLRRRR` via two-arc `C-I-C` decoupling), Klein-4 obstructions `LL(RL)`<sup>*m*−2</sup>, near-zigzag counts *n* · *C*(*n* − 2, *k*), and *K*<sub>4</sub> (4/4) and *K*<sub>6</sub> (10/16 iff `switches` *w* ≠ 2, excluding `LRRL` and `RLLR`) classifications.

## Two-arc turn decoupling, Plücker tournaments, and Walsh cancellation

On any strictly convex counterclockwise *n*-gon (witnessed by `parabolaSet` *i* ↦ (*i*, *i*<sup>2</sup>)), planar orientation depends only on cyclic vertex order. Full-circle peeling covers chords at letter switches, while equal-turn runs `(L, L)` and `(R, R)` decouple across two disjoint boundary arcs *A* < *B*: alternating *a*<sub>1</sub> → *b*<sub>1</sub> → *a*<sub>2</sub> → *b*<sub>2</sub> makes the turn at *b*<sub>1</sub> `L` iff *a*<sub>2</sub> < *a*<sub>1</sub> and the turn at *a*<sub>2</sub> `L` iff *b*<sub>2</sub> < *b*<sub>1</sub>, driving both the `K`<sub>8</sub> `C-I-C` witness and quarter-octave dyadic *O*(*n* log *n*) coverings.

In general position, the five-point Grassmann–Plücker identity `[s₂, b, c][p, s₂, a] + [s₂, c, a][p, s₂, b] + [s₂, a, b][p, s₂, c] = 0` rules out directed 3-cycles among continuations from a 2-anchor prefix; checking all 64 tournaments on `Fin 4` caps 4-step continuations at 5 of 24. Meanwhile, encoding `L` ↦ +1 and `R` ↦ −1 expands `gpFreq` in the Walsh–Fourier basis: for *n* ≤ 7, every odd-sized turn subset either misses an endpoint (canceled by an endpoint transposition) or is palindromic (inverted by path reversal), until *n* = 8 opens the 6-turn index set `{0, …, 5}`.

## What Lean checks

All 33 declarations in [`Challenge.lean`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/8fefadb31d793cc95c8783168a5930d17c1518c7/Challenge.lean) and [`Solution.lean`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/8fefadb31d793cc95c8783168a5930d17c1518c7/Solution.lean) (expand **Theorems** above or inspect [`comparator.json`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/8fefadb31d793cc95c8783168a5930d17c1518c7/comparator.json)) are kernel-checked on `Lean v4.36.0` and `Mathlib v4.36.0` at commit [`8fefadb`](https://github.com/lflowers01/turning-codes-spanning-paths/tree/8fefadb31d793cc95c8783168a5930d17c1518c7) with **zero `sorry`**, **zero `native_decide`**, and standard axioms (`propext`, `Classical.choice`, `Quot.sound`). Unselected internal lemmas prove the five-point Plücker identity, 2/6 and 5/24 continuation bounds, and four-pointer bipartite batch splices, while [`verify/verify_turning_codes.py`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/8fefadb31d793cc95c8783168a5930d17c1518c7/verify/verify_turning_codes.py) checks *K*<sub>4</sub>/*K*<sub>6</sub>/*K*<sub>8</sub> censuses (`4/4`, `10/16`, `44/64`), 1-orbit convex coverings across all 2,046 codes on 3 ≤ *n* ≤ 12, and dyadic coverings at *n* ∈ {80, 160} alongside the [companion paper (PDF)](/assets/projects/turning-codes-spanning-paths.pdf). Mechanical preflight passed (Palomar submission pending).

## Credits & prior work

**Author:** Lucas Daniel Flowers (Purdue University), with **Google Antigravity** (`gemini-4-carbon`, `gemini-4-neon`, Google DeepMind) and read-only pre-submission review by **OpenAI Codex CLI** (`gpt-6.2-sol`). Todor Antić, Mahmoud Elashmawi, Jelena Glišić, Morteza Saghafian, Josef Tkadlec, and Carola Wenk ([`arXiv:2612.11185v1`](https://arxiv.org/abs/2612.11185v1), [`doi:10.48550/arXiv.2612.11185`](https://doi.org/10.48550/arXiv.2612.11185), Dec. 7, 2026) introduced turning codes, proved Theorems 1.1–1.7 and Proposition 1.8 (including Figure 2's 58 vs. 54 perturbed-parabola witness and `%`-commented `v1` draft notes on 4 ∣ *n* two-run relabelings and *n* = 6 `LRRR`), and posed Conjectures 4.1–4.4, generalizing Adrian Dumitrescu, János Pach, Morteza Saghafian, and Alex Scott ([`doi:10.2140/cnt.2026.15.73`](https://doi.org/10.2140/cnt.2026.15.73), 2026). Convex turning codes and cyclic terraces build on Sanjay Ramassamy ([`doi:10.37236/7145`](https://doi.org/10.37236/7145), 2018), Édouard Lucas (1892) and Brian Alspach (2008; abstract Walecki formalization [`PALOMAR-2026-11-08-000007-v1`](https://data.palomar-registry.org/entries/PALOMAR-2026-11-08-000007-v1.json)), E. J. Williams (1949), R. A. Bailey ([`doi:10.1111/j.2517-6161.1984.tb01305.x`](https://doi.org/10.1111/j.2517-6161.1984.tb01305.x), 1984), and M. A. Ollis ([`doi:10.1016/j.disc.2005.07.007`](https://doi.org/10.1016/j.disc.2005.07.007), 2005; [`doi:10.37236/30`](https://doi.org/10.37236/30), 2013). Priority is undetermined.
