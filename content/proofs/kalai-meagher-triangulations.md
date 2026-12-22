---
rank: 11
title: Kalai–Meagher Polygon Triangulations
date: '2026-12-13'
area: Discrete geometry
summary: 'Lean 4 proofs of the Kalai–Meagher Catalan bound and ear-star equality for intersecting polygon triangulations through n = 10, Hilton–Milner maxima HM(7) = 11 and HM(8) = 32, and rational fractional clique numbers for 5 ≤ n ≤ 8.'
problem: 'When every two triangulations in a family of convex n-gon triangulations share at least one interior chord, is the family size bounded by the Catalan number of an ear-star, and how large can a non-star family be?'
posed_by: 'Gil Kalai and Karen Meagher (MathOverflow #114646, November 27, 2012)'
result: 'Proved in Lean 4 across 4 ≤ n ≤ 10: the Catalan upper bound and ear-star equality for pairwise chord-intersecting n-gon triangulations (up to 429 of 1,430 on the decagon; n ≥ 11 remains open in Lean), non-star Hilton–Milner maxima 11 (n = 7) and 32 (n = 8), and rational fractional clique numbers 5/2, 6, 63/4, and 133/3 exceeding the Catalan bound for 5 ≤ n ≤ 8.'
verification: 'Verified in Lean 4 (kernel-checked, comparator-audited)'
toolchain: 'Lean v4.36.0 · Mathlib v4.36.0 · 0 sorry · 0 native_decide'
declarations:
  - KalaiMeagher.ambientTriangulations_spec_and_card
  - KalaiMeagher.kalai_triangulations_le_ten
  - KalaiMeagher.kalai_triangulations_eq_catalan_iff
  - KalaiMeagher.hilton_milner_seven
  - KalaiMeagher.hilton_milner_eight
  - KalaiMeagher.fractional_clique_five_to_eight
palomar_status: Registered on Palomar (PALOMAR-2026-12-18-000035)
palomar_url: https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000035
release_tag: v1.0.0
doi: 10.5281/zenodo.25518680
upstream_status: 'Aligned with formal-conjectures open PR #9817 (awaiting review)'
upstream_url: https://github.com/google-deepmind/formal-conjectures/pull/9817
repo: https://github.com/lflowers01/kalai-meagher-triangulations
commit: def180418ff6c503c11754c00918f84e0d460180
pdf: /assets/projects/kalai-meagher-triangulations.pdf
author: Lucas Daniel Flowers
ai_system: Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) and OpenAI Codex (gpt-6.2-sol editorial review)
disclosure: 'Author: Lucas Daniel Flowers (Purdue University). Disclosure: Prior-art auditing, static certificate construction, standalone Python verification, Lean 4 formalization, manuscript drafting, and this interactive page were carried out with Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) under the direction and responsibility of Lucas Daniel Flowers, with read-only pre-submission editorial review by Google Antigravity (gemini-4-neon) and OpenAI Codex (gpt-6.2-sol).'
source_label: 'MathOverflow #114646'
source_url: https://mathoverflow.net/questions/114646/intersecting-family-of-triangulations
image: /assets/projects/kalai-meagher-triangulations.webp
image_alt: 'Preview card for the Lean 4 proofs of the Kalai-Meagher Catalan bound and ear-star equality on intersecting polygon triangulations through n = 10'
---

## Intersecting triangulations and ear-stars

A triangulation of a labeled convex *n*-gon cuts the polygon into *n* − 2 triangles using *n* − 3 pairwise non-crossing interior chords; there are *C*<sub>*n*−2</sub> triangulations in all (2, 5, 14, 42, 132, 429, 1,430 for *n* = 4..10). Fixing an **ear chord** (a chord between vertices two steps apart along the boundary, slicing off a single corner triangle and leaving a convex (*n* − 1)-gon) produces an **ear-star** of *C*<sub>*n*−3</sub> triangulations that all share that ear (2 ears at *n* = 4, and *n* ears for *n* ≥ 5). Fixing any chord that cuts off *d* triangles (1 ≤ *d* ≤ *n* − 3) splits the polygon into a (*d* + 2)-gon and an (*n* − *d*)-gon with *C*<sub>*d*</sub> · *C*<sub>*n*−2−*d*</sub> ≤ *C*<sub>*n*−3</sub> completions, attained at the ear endpoints *d* = 1 and *d* = *n* − 3 and strictly smaller for deeper chords (2 ≤ *d* ≤ *n* − 4).

On [MathOverflow #114646](https://mathoverflow.net/questions/114646/intersecting-family-of-triangulations) (November 27, 2012), Gil Kalai and Karen Meagher asked an Erdős–Ko–Rado question for associahedra:

> |ℱ| ≤ *C*<sub>*n*−3</sub> &emsp; whenever every *T*, *S* ∈ ℱ share at least one interior chord.

Olarte, Santos, Spreer, and Stump (*J. Combin. Theory Ser. A* **172** (2020), 105205) proved the bound mathematically for *n* ≤ 7 and reported an uncertified computer check for *n* ≤ 9, while the general all-*n* conjecture remains open for *n* ≥ 11.

## Through the decagon, non-star geometry, and the LP barrier

In [`Solution.lean`](https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/Solution.lean), six kernel-checked theorems establish three finite regimes:

- **Catalan bound & ear-star equality through *n* = 10:** Across 4 ≤ *n* ≤ 10, `ambientTriangulations n` has cardinality *C*<sub>*n*−2</sub>, every pairwise chord-intersecting family ℱ satisfies |ℱ| ≤ *C*<sub>*n*−3</sub>, and |ℱ| = *C*<sub>*n*−3</sub> holds **if and only if** ℱ is the full ear-star of some ear chord. This supplies kernel-checked proofs for *n* = 8, 9 and extends both the bound and ear-star equality to the decagon *n* = 10 (|ℱ| ≤ 429 among 1,430 triangulations; *n* ≥ 11 remains open in Lean).
- **Hilton–Milner non-star maxima (HM(7) = 11, HM(8) = 32):** Requiring empty common intersection across all of ℱ yields HM(7) = 11 < 14 = *C*<sub>4</sub> on the heptagon and HM(8) = 32 < 42 = *C*<sub>5</sub> on the octagon (interactive above). At both *n* = 7 and *n* = 8, HM(*n*) is attained both by a single-ear near-star (1 + 10 = 11 and 1 + (42 − 11) = 32) and by taking all triangulations containing **at least two** of three pairwise non-crossing ears (reaching 3·14 − 2·5 = 32 at *n* = 8).
- **Fractional-clique LP barrier (*n* = 5..8):** On the chord-intersection graph *G*<sub>*n*</sub>, explicit rational primal weights and dual disjoint-triangulation covers prove ω<sub>*f*</sub>(*G*<sub>5</sub>) = 5/2, ω<sub>*f*</sub>(*G*<sub>6</sub>) = 6, ω<sub>*f*</sub>(*G*<sub>7</sub>) = 63/4, and ω<sub>*f*</sub>(*G*<sub>8</sub>) = 133/3, each strictly above *C*<sub>*n*−3</sub> (2, 5, 14, 42). At *n* = 5, ⌊5/2⌋ = 2 (matching ⌊√5⌋ = 2 on *G*<sub>5</sub> ≅ *C*<sub>5</sub> outside Lean) still implies |ℱ| ≤ 2 = *C*<sub>2</sub>, whereas the rounded LP bound ⌊ω<sub>*f*</sub>(*G*<sub>*n*</sub>)⌋ = 6, 15, 44 exceeds *C*<sub>*n*−3</sub> = 5, 14, 42 for 6 ≤ *n* ≤ 8.

Outside Lean (pure-Python computation only), [`verify/verify_kalai_meagher.py`](https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/verify/verify_kalai_meagher.py) verifies a 9-gon non-star witness *W*<sub>9</sub> of size 107 (107 ≤ HM(9) ≤ 131, with HM(9) open), and an unbundled offline 3,098-node *D*<sub>11</sub>-peeled search checks |ℱ| ≤ 1,430 = *C*<sub>8</sub> across all 4,862 hendecagon (*n* = 11) triangulations while *n* ≥ 11 remains open for certified or formal proof.

## Dihedral orbit peeling and 60-bit kernel replay

Up to *n* = 10, a convex *n*-gon has *n*(*n* − 3)/2 ≤ 35 interior chords, fitting inside one `UInt64` bitmask so chord intersection reduces to a bitwise `AND`. Under the 2-generator dihedral action of *D*<sub>*n*</sub> (cyclic rotation and reflection), candidate triangulations peel orbit by orbit, shrinking the decagon bound and ear-star equality check across 1,430 triangulations to 942 static branch-and-color nodes across 157 subgoals and 44 orbit chunks (1,381 static EKR nodes across 4 ≤ *n* ≤ 10, plus 1,456 Hilton–Milner nodes across *n* = 7, 8). Packing node fields into 60-bit unboxed scalars and clearing rational LP denominators lets Lean's kernel check every tree and dual disjoint-triangulation cover (of exported sizes 1, 5, 6, 31, 63 for *n* = 4..8) by structural evaluation without `native_decide`.

## What Lean checks

All six declarations in [`Challenge.lean`](https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/Challenge.lean) and [`Solution.lean`](https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/Solution.lean) (expand **Theorems** above or inspect [`comparator.json`](https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/comparator.json)) are kernel-checked on `Lean v4.36.0` and `Mathlib v4.36.0` at commit [`def1804`](https://github.com/lflowers01/kalai-meagher-triangulations/tree/def180418ff6c503c11754c00918f84e0d460180) with **zero `sorry`**, **zero `native_decide`**, and standard axioms (`propext`, `Classical.choice`, `Quot.sound`). Unselected Lean companions in [`KalaiMeagher/Companions.lean`](https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/KalaiMeagher/Companions.lean) verify upstream definitional equivalences, *n* ≤ 3 truncation guards, *n* = 4, 5 non-star vacuity, ω<sub>*f*</sub>(*G*<sub>4</sub>) = 1 = *C*<sub>1</sub>, and HM(6) = 4 witness attainment, while [`verify/verify_kalai_meagher.py`](https://github.com/lflowers01/kalai-meagher-triangulations/blob/def180418ff6c503c11754c00918f84e0d460180/verify/verify_kalai_meagher.py) independently checks all 15 bundled certificates alongside the [companion paper (PDF)](/assets/projects/kalai-meagher-triangulations.pdf). [Registered on Palomar (`PALOMAR-2026-12-18-000035`)](https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000035) (version 1, [JSON record](https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000035-v1.json)), released on GitHub at [`v1.0.0`](https://github.com/lflowers01/kalai-meagher-triangulations/releases/tag/v1.0.0) on locked commit [`def1804`](https://github.com/lflowers01/kalai-meagher-triangulations/commit/def180418ff6c503c11754c00918f84e0d460180), and archived on Zenodo at DOI [`10.5281/zenodo.25518680`](https://doi.org/10.5281/zenodo.25518680); [`formal-conjectures` PR `#9817`](https://github.com/google-deepmind/formal-conjectures/pull/9817) is an open upstream statement PR.

## Credits & prior work

**Author:** Lucas Daniel Flowers (Purdue University), with **Google Antigravity** (`gemini-4-carbon`, `gemini-4-neon`, Google DeepMind) and read-only pre-submission review by `gemini-4-neon` and **OpenAI Codex** (`gpt-6.2-sol`). Gil Kalai and Karen Meagher posed the problem on [MathOverflow #114646](https://mathoverflow.net/questions/114646/intersecting-family-of-triangulations) (November 27, 2012), where Robert Frost ([answer `#270134`](https://mathoverflow.net/a/270134), 2017) recorded the Catalan product bound *C*<sub>*d*</sub> · *C*<sub>*n*−2−*d*</sub> ≤ *C*<sub>*n*−3</sub>. Jorge Olarte, Francisco Santos, Jonathan Spreer, and Christian Stump ([`doi:10.1016/j.jcta.2019.105205`](https://doi.org/10.1016/j.jcta.2019.105205), *JCTA* **172** (2020), 105205) proved |ℱ| ≤ *C*<sub>*n*−3</sub> for *n* ≤ 7 and reported an uncertified check for *n* ≤ 9; Imre Leader and Ta Sheng Tan ([`arXiv:2610.39116`](https://arxiv.org/abs/2610.39116v1), 2026) proved *D*-intersecting compression bounds; Toru Tanaka ([`PALOMAR-2026-12-06-000008`](https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-06-000008), [`truth-mines/ear-intersecting-triangulations`](https://github.com/truth-mines/ear-intersecting-triangulations/tree/5bae80a8218b2efc8a67aebf4c325e53d099900e), Dec. 2026) formalized the all-*n* ear-intersecting variant in Lean 4; [`lefttosolve2/open-math-agents`](https://github.com/lefttosolve2/open-math-agents/tree/3a30e2cdc4a7c81b8956ecbd90bc90937dd77b01) (PRs `#11636`, `#211443`, `#220800`, `#250422`, `#253397`, Dec. 2026) proved arbitrary-family Catalan bounds ≤ *C*<sub>*n*−2</sub>, *n* = 4, 5 star equality, HM(6) ≤ 4, and common-diagonal star bounds ≤ *C*<sub>*n*−3</sub>; and `IsChord`, `Crosses`, and `IsTriangulation` match [`google-deepmind/formal-conjectures` open PR `#9817`](https://github.com/google-deepmind/formal-conjectures/pull/9817) (`e8f2b2efc628`). No priority claim is made.
