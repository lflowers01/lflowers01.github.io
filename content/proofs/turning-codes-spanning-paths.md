---
rank: 10
title: Turning Codes of Planar Spanning Paths
date: '2026-12-13'
area: Discrete geometry
summary: 'Lean 4 proofs on turning codes of planar spanning paths: O(n log n) coverings of convex point sets for all codes (Conjecture 4.3 on convex sets), a computer-free (24/5) quarter-power general-position bound, 3 ≤ n ≤ 7 Walsh–Fourier symmetry vs. n = 8 asymmetry, and even-n convex path decompositions.'
problem: 'Given n planar points in general position and a binary sequence of left and right turns, can o(n²) spanning paths of that turning code cover every segment, how many paths can realize one code, and which codes partition convex complete graphs?'
posed_by: 'Todor Antić, Mahmoud Elashmawi, Jelena Glišić, Morteza Saghafian, Josef Tkadlec, and Carola Wenk (arXiv:2612.11185, Section 4 & Theorem 1.3, December 7, 2026)'
result: 'Proved across 33 theorems in Lean 4: O(n log n) spanning-path coverings for every turning code on every strictly convex n-point set (resolving Conjecture 4.3 on convex sets), a computer-free four-block general-position frequency bound with base (24/5) to the 1/4, exact complement and reversal invariance for 3 ≤ n ≤ 7 versus n = 8 existential asymmetry certified by an integer 72 ≠ 68 witness, and convex K₂ₘ decomposition and obstruction families.'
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
palomar_status: Registered on Palomar (PALOMAR-2026-12-18-000062)
palomar_url: https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000062
release_tag: v1.0.0
doi: 10.5281/zenodo.25518350
repo: https://github.com/lflowers01/turning-codes-spanning-paths
commit: c6ec4a90187c7e601e9029e07dd04dd605cdada5
pdf: /assets/projects/turning-codes-spanning-paths.pdf
author: Lucas Daniel Flowers
ai_system: Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) and OpenAI Codex CLI (gpt-6.2-sol)
disclosure: 'Author: Lucas Daniel Flowers (Purdue University). Disclosure: Candidate screening, mathematical derivations, standalone Python verification, Lean 4 formalization, manuscript drafting, and this interactive page were carried out with Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) under the direction and responsibility of Lucas Daniel Flowers, with read-only pre-submission editorial review by OpenAI Codex CLI (gpt-6.2-sol).'
source_label: 'arXiv:2612.11185'
source_url: https://arxiv.org/abs/2612.11185v1
image: /assets/projects/turning-codes-spanning-paths.webp
image_alt: 'Preview card for the Lean 4 proofs on O(n log n) convex coverings and general-position bounds for planar spanning-path turning codes'
---

## Left and right turns along planar spanning paths

Given *n* ≥ 3 planar points *S* in general position, a directed spanning path bends at each of its *n* − 2 interior vertices. Recording `L` when signed determinant `orient2D` > 0 (left turn) and `R` when `orient2D` < 0 (right turn) assigns the path its **turning code** *w* ∈ {`L`, `R`}<sup>*n*−2</sup>, counted by `gpFreq`(*S*, *w*):

> `turningCode`(*S*, π)<sub>*i*</sub> = `L` &ensp;⟺&ensp; `orient2D`(*S*(π<sub>*i*</sub>), *S*(π<sub>*i*+1</sub>), *S*(π<sub>*i*+2</sub>)) > 0.

In [`arXiv:2612.11185v1`](https://arxiv.org/abs/2612.11185v1) (Dec. 7, 2026), Todor Antić, Mahmoud Elashmawi, Jelena Glišić, Morteza Saghafian, Josef Tkadlec, and Carola Wenk introduced turning codes, proved Lemma 1.2, Theorem 1.6, and Theorem 1.3 (computer-free *n*! / 2<sup>⌊(*n*−1)/2⌋</sup> (base √2 ≈ 1.414214) and 3,315-order-type computer-assisted *n*! / (720/61)<sup>⌊(*n*−2)/6⌋</sup> (base (720/61)<sup>1/6</sup> ≈ 1.508923)), and posed Section 4's Conjectures 4.1-4.4 on *o*(*n*<sup>2</sup>) path coverings and convex *K*<sub>2*m*</sub> decompositions.

## Convex O(n log n) coverings, universal bounds, and symmetry thresholds

Thirty-three theorems in [`Solution.lean`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/c6ec4a90187c7e601e9029e07dd04dd605cdada5/Solution.lean) establish four main results while leaving general-position Conjectures 4.1-4.4 and multi-switch convex *K*<sub>*n*</sub> characterization for *n* ≥ 8 open:

- **Convex Conjecture 4.3 in *O*(*n* log *n*) paths:** For every strictly convex *n*-point set *S* (*n* ≥ 3) and every code *w* ∈ {`L`, `R`}<sup>*n*−2</sup>, at most 84*n*(⌊log<sub>2</sub> *n*⌋ + 1) = *O*(*n* log *n*) = *o*(*n*<sup>2</sup>) spanning paths of code *w* cover all edges of *K*<sub>*n*</sub>\[*S*\] (general-position Conjecture 4.3 remains open for arbitrary codes).
- **Computer-free universal upper bound:** With *q* = ⌊(*n* − 2)/4⌋ and *r* = (*n* − 2) mod 4 (*n* ≥ 4), `gpFreq`(*S*, *w*) is bounded by *n*!(5/24)<sup>*q*</sup> (*r* = 0), *n*!(5/24)<sup>*q*−1</sup>/6 (*r* = 1), and *n*!(5/24)<sup>*q*</sup>/2 or /3 (*r* = 2, 3), giving base (24/5)<sup>1/4</sup> ≈ 1.480166, tying 1-anchor at *n* = 4 and beating it at *n* = 6, 8, 10 and all *n* ≥ 12, while *n* ∈ {5, 7, 9, 11} favors 1-anchor and computer-assisted (720/61)<sup>1/6</sup> ≈ 1.508923 stays tighter asymptotically.
- **Walsh–Fourier symmetry up to *n* = 7 vs. *n* = 8 asymmetry:** Every general-position set on 3 ≤ *n* ≤ 7 points has zero odd-degree Walsh–Fourier modes and equal counts across *w*, `compCode` *w*, `revCode` *w*, and `revCompCode` *w* (plus odd-*n* zigzag complement equality), whereas `exists_gp_eight_zigzag_freq_ne_comp` proves existential *n* = 8 asymmetry on ℝ<sup>2</sup>, certified internally by integer `witnessS8` at 72 `LRLRLR` vs. 68 `RLRLRL` paths.
- **Even-*n* convex *K*<sub>2*m*</sub> decompositions & obstructions:** Formalizes Walecki zigzags and Theorem 1.7 spirals, proves balanced `L`<sup>*m*−1</sup>`R`<sup>*m*−1</sup> decompositions for all *m* ≥ 2 (closing *n* ≡ 2 mod 4 beyond `%`-commented 4 ∣ *n* multipliers), piecewise-affine `L`<sup>*m*</sup>`R`<sup>*m*−2</sup> for odd *m* = 2*q* + 1 ≥ 3 (extending *n* = 6 `LRRR` and Figure 8's *n* = 10 `L`<sup>5</sup>`R`<sup>3</sup> to *q* ≥ 3, *n* ≥ 14), all single-switch *K*<sub>8</sub> codes (including non-rotational `LLRRRR` via `C-I-C`), Proposition 1.8 obstructions `LL(RL)`<sup>*m*−2</sup>, near-zigzag counts *n* · *C*(*n* − 2, *k*), and *K*<sub>4</sub> (4/4) and *K*<sub>6</sub> (10/16 iff `switches` ≠ 2) classifications.

## Two-arc turn decoupling, Plücker tournaments, and Walsh cancellation

On any strictly convex counterclockwise *n*-gon (witnessed by `parabolaSet` *i* ↦ (*i*, *i*<sup>2</sup>)), orientation depends only on cyclic vertex order. Full-circle peeling covers chords at letter switches, while equal-turn runs `(L, L)` and `(R, R)` decouple across disjoint boundary arcs *A* < *B*: alternating *a*<sub>1</sub> → *b*<sub>1</sub> → *a*<sub>2</sub> → *b*<sub>2</sub> makes each turn depend on only one arc's order, driving both *K*<sub>8</sub> `C-I-C` paths and dyadic *O*(*n* log *n*) coverings.

In general position, the five-point Grassmann–Plücker identity `[s₂, b, c][p, s₂, a] + [s₂, c, a][p, s₂, b] + [s₂, a, b][p, s₂, c] = 0` rules out directed 3-cycles among continuations from a 2-anchor prefix, and checking all 64 tournaments on `Fin 4` caps 4-step continuations at 5 of 24. Encoding `L` ↦ +1 and `R` ↦ −1 expands `gpFreq` in the Walsh–Fourier basis: for *n* ≤ 7, every odd-sized turn subset misses an endpoint or is palindromic, canceling until *n* = 8 opens `{0, …, 5}`.

## What Lean checks

All 33 declarations in [`Challenge.lean`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/c6ec4a90187c7e601e9029e07dd04dd605cdada5/Challenge.lean) and [`Solution.lean`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/c6ec4a90187c7e601e9029e07dd04dd605cdada5/Solution.lean) ([`comparator.json`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/c6ec4a90187c7e601e9029e07dd04dd605cdada5/comparator.json)) are kernel-checked on `Lean v4.36.0` and `Mathlib v4.36.0` at commit [`c6ec4a9`](https://github.com/lflowers01/turning-codes-spanning-paths/tree/c6ec4a90187c7e601e9029e07dd04dd605cdada5) with **zero `sorry`**, **zero `native_decide`**, and standard axioms (`propext`, `Classical.choice`, `Quot.sound`). Internal lemmas in `TurningCodesLib/` certify `witnessS8`, the five-point Plücker identity, 2/6 and 5/24 continuation bounds, and four-pointer splices, while [`verify/verify_turning_codes.py`](https://github.com/lflowers01/turning-codes-spanning-paths/blob/c6ec4a90187c7e601e9029e07dd04dd605cdada5/verify/verify_turning_codes.py) checks *K*<sub>4</sub>/*K*<sub>6</sub>/*K*<sub>8</sub> censuses (`4/4`, `10/16`, `44/64`), 1-orbit convex coverings across all 2,046 codes on 3 ≤ *n* ≤ 12 (open for *n* ≥ 13), and dyadic coverings at *n* ∈ {80, 160} alongside the [paper (PDF)](/assets/projects/turning-codes-spanning-paths.pdf). [Registered on Palomar (`PALOMAR-2026-12-18-000062`)](https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000062) (version 1, [JSON record](https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000062-v1.json)), released on GitHub at [`v1.0.0`](https://github.com/lflowers01/turning-codes-spanning-paths/releases/tag/v1.0.0) on locked commit [`c6ec4a9`](https://github.com/lflowers01/turning-codes-spanning-paths/commit/c6ec4a90187c7e601e9029e07dd04dd605cdada5), and archived on Zenodo at DOI [`10.5281/zenodo.25518350`](https://doi.org/10.5281/zenodo.25518350).

## Credits & prior work

**Author:** Lucas Daniel Flowers (Purdue University), with **Google Antigravity** (`gemini-4-carbon`, `gemini-4-neon`, Google DeepMind) and read-only review by **OpenAI Codex CLI** (`gpt-6.2-sol`). Todor Antić, Mahmoud Elashmawi, Jelena Glišić, Morteza Saghafian, Josef Tkadlec, and Carola Wenk ([`arXiv:2612.11185v1`](https://arxiv.org/abs/2612.11185v1), [`doi:10.48550/arXiv.2612.11185`](https://doi.org/10.48550/arXiv.2612.11185), Dec. 7, 2026) introduced turning codes, proved Lemma 1.2, Theorems 1.1-1.7, and Proposition 1.8 (including Figure 2's 58 vs. 54 witness, Figure 8's *n* = 10 `L`<sup>5</sup>`R`<sup>3</sup> relabeling, `%`-commented `v1` notes on 4 ∣ *n* multipliers and *n* = 6 `LRRR`, and Theorem 1.3's 3,315-order-type bound using Oswin Aichholzer, Franz Aurenhammer, and Hannes Krasser 2002), and posed Conjectures 4.1-4.4, generalizing Adrian Dumitrescu, János Pach, Morteza Saghafian, and Alex Scott ([`doi:10.2140/cnt.2026.15.73`](https://doi.org/10.2140/cnt.2026.15.73), 2026). Convex turning codes and cyclic terraces build on Sanjay Ramassamy ([`doi:10.37236/7145`](https://doi.org/10.37236/7145), 2018), Édouard Lucas (1892) and Brian Alspach (2008; [`PALOMAR-2026-11-08-000007-v1`](https://data.palomar-registry.org/entries/PALOMAR-2026-11-08-000007-v1.json)), E. J. Williams (1949), R. A. Bailey ([`doi:10.1111/j.2517-6161.1984.tb01305.x`](https://doi.org/10.1111/j.2517-6161.1984.tb01305.x), 1984), and M. A. Ollis ([`doi:10.1016/j.disc.2005.07.007`](https://doi.org/10.1016/j.disc.2005.07.007), 2005; [`doi:10.37236/30`](https://doi.org/10.37236/30), 2013). Priority is undetermined.
