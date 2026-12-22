---
rank: 8
title: Ordered Non-Nested Matching Ramsey Numbers
date: '2026-12-13'
area: Combinatorics
summary: 'Lean 4 proofs of exact off-diagonal ordered non-nested matching Ramsey families for k ≤ 5, exact diagonal values for n ≤ 5, the 4n − 6 upper bound for n ≥ 5, and a polarized safe-horizon obstruction.'
problem: 'How many left-to-right ordered vertices ensure that every red/blue edge-coloring of a complete graph contains a monochromatic non-nested matching (disjoint edges with no edge strictly enclosing another) of size n in either color, or of size k in red or size n in blue?'
posed_by: 'János Barát, András Gyárfás, and Géza Tóth (Journal of Graph Theory, 2024; Barát, Problem 1.1 in arXiv:2511.02892, ed. Alfréd Onderko, 2025)'
result: 'Proved for ordered complete graphs: exact diagonal Ramsey numbers 3n − 1 for 1 ≤ n ≤ 5, exact infinite off-diagonal rows 2n + k − 1 for all 1 ≤ k ≤ 5 and n ≥ k (resolving two-color rows k = 4 and k = 5 of Conjecture 2.8), and general diagonal upper bound 4n − 6 for all n ≥ 5, plus a safe-subset horizon bound on 3n − 1 vertices.'
verification: 'Verified in Lean 4 (kernel-checked, comparator-audited)'
toolchain: 'Lean v4.36.0 · Mathlib v4.36.0 · 0 sorry · 0 native_decide'
declarations:
  - NonNestedMatching.ramsey_non_nested.variants.three_mul_sub_one_le_five
  - NonNestedMatching.ramsey_non_nested_offdiag_four
  - NonNestedMatching.ramsey_non_nested_offdiag_five
  - NonNestedMatching.ramsey_non_nested_offdiag_le_five
  - NonNestedMatching.hasMonoNonNestedMatching_four_mul_sub_six
  - NonNestedMatching.ramsey_non_nested_bounds
palomar_status: Registered on Palomar (PALOMAR-2026-12-18-000001)
palomar_url: https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000001
release_tag: v1.0.0
doi: 10.5281/zenodo.25518655
repo: https://github.com/lflowers01/non-nested-matching
commit: 396056f4fa277c73f3d45e2f1d2a0366bffa60a4
pdf: /assets/projects/non-nested-matching.pdf
author: Lucas Daniel Flowers
ai_system: Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind)
disclosure: 'Author: Lucas Daniel Flowers (Purdue University). Disclosure: Literature screening, finite certificate search, proof construction, standalone Python verification, Lean 4 formalization, manuscript drafting, and this interactive page were carried out with Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) under the direction and responsibility of Lucas Daniel Flowers, with read-only pre-submission editorial review by OpenAI Codex CLI (gpt-6.2-sol).'
source_label: 'arXiv:2511.02892'
source_url: https://arxiv.org/abs/2511.02892v1
image: /assets/projects/non-nested-matching.webp
image_alt: 'Preview card for the Lean 4 bounds and exact off-diagonal formulas for ordered non-nested matching Ramsey numbers'
---

## Ordered chords without nesting

Place *m* vertices in order 0 < 1 < … < *m* − 1 along a horizontal spine and draw each edge (*i*, *j*) (*i* < *j*) as an upper chord. Disjoint chords are **separated**, **crossing**, or **nested**, where one sits strictly inside the other (*i* < *s* < *t* < *j*). A matching is **non-nested** when no two chords nest; equivalently, sorting its left endpoints strictly sorts its right endpoints (a 1-queue layout).

Write *R*\*(*k*, *n*) for the least *m* ensuring every red/blue coloring of ordered *K*<sub>*m*</sub> has a red non-nested *k*-matching or a blue non-nested *n*-matching, and *R*<sub>nn</sub>(*n*) = *R*\*(*n*, *n*):

> 3*n* − 1 ≤ *R*<sub>nn</sub>(*n*) ≤ max(3*n* − 1, 4*n* − 6) &emsp; (*n* ≥ 1).

Cockayne and Lorimer (1975) proved *R*\*(*k*, *n*) ≥ 2*n* + *k* − 1 and *R*<sub>nn</sub>(*n*) ≥ 3*n* − 1. Barát, Gyárfás, and Tóth (2024) proved *R*\*(2, *n*) = 2*n* + 1, *R*\*(3, *n*) = 2*n* + 2, and *R*<sub>nn</sub>(*n*) ≤ 4*n* − 3, conjecturing equality with the lower bounds (**Conjectures 2.5** and **2.8**; **Problem 1.1** in [`arXiv:2511.02892`](https://arxiv.org/abs/2511.02892v1)).

## Exact rows, small diagonals, and the 4n − 6 bound

In [`Solution.lean`](https://github.com/lflowers01/non-nested-matching/blob/396056f4fa277c73f3d45e2f1d2a0366bffa60a4/Solution.lean) and [`NonNestedMatching/Obstruction.lean`](https://github.com/lflowers01/non-nested-matching/blob/396056f4fa277c73f3d45e2f1d2a0366bffa60a4/NonNestedMatching/Obstruction.lean), four results are proved:

- **Exact diagonals through *n* = 5:** For 1 ≤ *n* ≤ 5, *R*<sub>nn</sub>(*n*) = 3*n* − 1 (values 2, 5, 8, 11, 14), verified in-kernel without external SAT trust.
- **Infinite off-diagonal rows *k* = 4 and *k* = 5:** *R*\*(4, *n*) = 2*n* + 3 (*n* ≥ 4), *R*\*(5, *n*) = 2*n* + 4 (*n* ≥ 5), and unified *R*\*(*k*, *n*) = 2*n* + *k* − 1 (1 ≤ *k* ≤ 5 ≤ *n*), resolving the *k* = 4 and *k* = 5 two-color infinite families of Conjecture 2.8.
- **General diagonal upper bound:** For all *n* ≥ 5, *R*<sub>nn</sub>(*n*) ≤ 4*n* − 6 (where 4·4 − 6 = 10 < 11 marks the threshold at *n* = 4), giving 3*n* − 1 ≤ *R*<sub>nn</sub>(*n*) ≤ max(3*n* − 1, 4*n* − 6) for all *n* ≥ 1. This improves 4*n* − 3 and independently proves the 4*n* − 6 bound reported without published proof in [`arXiv:2512.15461`](https://arxiv.org/abs/2512.15461v2) (Sec. 3.2).
- **Polarized safe-horizon bound:** On *G*<sub>polar</sub>(*n*) (3*n* − 1 vertices, *n* ≥ 3), every subset |*S*| ≤ *n* − 2 satisfies 2(*a* + *b*) ≤ |*S*| for color-independent *S*-safe red and blue non-nested matchings of sizes *a* and *b*.

## Single-hole prefixes, row peeling, and the polarized barrier

A chord inside *S* is **safe in *S*** if it never nests with any vertex pair outside *S*. Safe red and blue matchings of sizes (*a*, *b*) in *S* reduce (*k*, *n*) on *m* vertices to (*k* − *a*, *n* − *b*) on *m* − |*S*|. Safety holds on contiguous prefixes `{0, …, s − 1}` and on **single-hole prefixes** `{0, …, s} \ {p}` whenever *u* < *p*, *v* ≤ *s*, and *v* ≠ *p*.

Running this cascade at both ends either finishes by induction or forces red *K*<sub>4</sub> cliques at both ends, giving a red 4-matching for *k* = 4 (*m* ≥ 13), and for *k* = 5 (*m* ≥ 16) splitting all 32,768 residual *K*<sub>7</sub> colorings across `(1, 4), (2, 4), (2, 5), (3, 5), (3, 6)` into five red 3-matchings (plus the right-end 2-matching) and four safe `(2, 2)`-deletions on `{0..5}`, `{0..6} \ {5}`, or `{0..6} \ {4}`. Peeling `{0, 1}` lifts row *r* = 5 to 4*n* − 6, while partitioning *G*<sub>polar</sub>(*n*) into *A* (red), *B* (parity), and *C* (blue) traps safe chords of |*S*| ≤ *n* − 2 inside *A* or *C*, forcing 2(*a* + *b*) ≤ |*S*| and excluding nonempty |*S*| ≤ min(2*a* + *b*, *a* + 2*b*) at fixed horizon *H* (*n* ≥ *H* + 2) without ruling out color-dependent or global strategies.

## What Lean checks

All six Ramsey declarations in [`Challenge.lean`](https://github.com/lflowers01/non-nested-matching/blob/396056f4fa277c73f3d45e2f1d2a0366bffa60a4/Challenge.lean) and [`Solution.lean`](https://github.com/lflowers01/non-nested-matching/blob/396056f4fa277c73f3d45e2f1d2a0366bffa60a4/Solution.lean) (expand **Theorems** above or see [`comparator.json`](https://github.com/lflowers01/non-nested-matching/blob/396056f4fa277c73f3d45e2f1d2a0366bffa60a4/comparator.json)) are kernel-checked on `Lean v4.36.0` and `Mathlib v4.36.0` at commit [`396056f`](https://github.com/lflowers01/non-nested-matching/tree/396056f4fa277c73f3d45e2f1d2a0366bffa60a4) with **zero `sorry`**, **zero `native_decide`**, and standard axioms (`propext`, `Classical.choice`, `Quot.sound`). Shared definitions match [`NonNestedMatching.lean`](https://github.com/google-deepmind/formal-conjectures/blob/e9d6584f46a23a9b04d3a5ad09071b6b5cc9f322/FormalConjectures/Arxiv/2511.02892/NonNestedMatching.lean) character-for-character (in canonical namespace `NonNestedMatching` for `lean4export` compatibility), and *n* ≤ 5 is decided in-kernel (`by decide`) via five reflective `CertTree` witnesses (745 leaves, 1,485 nodes). Unselected modules export row-*r* lifting and [`polarized_safe_horizon_obstruction`](https://github.com/lflowers01/non-nested-matching/blob/396056f4fa277c73f3d45e2f1d2a0366bffa60a4/NonNestedMatching/Obstruction.lean), while the nonempty decrement corollary and Remark 5.4 boundary checks appear in the [paper (PDF)](/assets/projects/non-nested-matching.pdf) and [`verify/verify_nonnested_ramsey.py`](https://github.com/lflowers01/non-nested-matching/blob/396056f4fa277c73f3d45e2f1d2a0366bffa60a4/verify/verify_nonnested_ramsey.py). [Registered on Palomar (`PALOMAR-2026-12-18-000001`)](https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000001) (version 1, [JSON record](https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000001-v1.json)), released on GitHub at [`v1.0.0`](https://github.com/lflowers01/non-nested-matching/releases/tag/v1.0.0) on locked commit [`396056f`](https://github.com/lflowers01/non-nested-matching/commit/396056f4fa277c73f3d45e2f1d2a0366bffa60a4), and archived on Zenodo at DOI [`10.5281/zenodo.25518655`](https://doi.org/10.5281/zenodo.25518655).

## Credits & prior work

**Author:** Lucas Daniel Flowers (Purdue University), with **Google Antigravity** (`gemini-4-carbon`, `gemini-4-neon`, Google DeepMind) and read-only pre-submission review by **OpenAI Codex CLI** (`gpt-6.2-sol`). Lower bounds are due to Cockayne and Lorimer ([`doi:10.1017/S1446788700029554`](https://doi.org/10.1017/S1446788700029554), 1975); Barát, Gyárfás, and Tóth ([`doi:10.1002/jgt.23058`](https://doi.org/10.1002/jgt.23058), 2024; [`arXiv:2210.10135`](https://arxiv.org/abs/2210.10135v2)) posed Conjectures 2.5 and 2.8 and proved rows *k* = 2, 3 and 4*n* − 3, and Barát proposed Problem 1.1 in Onderko's collection ([`arXiv:2511.02892`](https://arxiv.org/abs/2511.02892v1), 2025; [`formal-conjectures` PR `#9433`](https://github.com/google-deepmind/formal-conjectures/pull/9433)). Barát, Freschi, and Tóth ([`arXiv:2512.15461`](https://arxiv.org/abs/2512.15461v2), Sec. 3.2) reported an unpublished communication of Frankl, Kovács, Ködmön, Szabó, and Zólomy for 4*n* − 6 and a conditional (2 + √3)*n* route via Turán Conjecture 2.6, proved for *k* = 3, 4 by Jandhyala ([`doi:10.5281/zenodo.24547648`](https://doi.org/10.5281/zenodo.24547648)) and for *k* = 3 in Lean 4 by Geng ([`doi:10.5281/zenodo.25146202`](https://doi.org/10.5281/zenodo.25146202)), and disproved for *k* ≥ 5 by de Castro ([`arXiv:2609.14484`](https://arxiv.org/abs/2609.14484v2)). External SAT/DRAT checks in [`TRBF/kogaion`](https://github.com/TRBF/kogaion/blob/4f3d3f8624b828241d550e81f5113851ee435e55/problems/barat-non-nested-matching-ordered-ramsey/verification.md) verified *n* = 4..7 outside this Lean package's exact 1 ≤ *n* ≤ 5 range, alongside [`unsolved-science`](https://github.com/josephcarlo102480-beep/unsolved-science/blob/00c9192c7c6232f752e3037043e3825ee7ab1e7d/submissions/graveyard/ARXM-30137/artifacts/josephcarlo102480-beep-problem-1-1-nonnested-sat-n6/RESULTS.md) and [`Tomi9029`](https://github.com/Tomi9029/MonochromaticNon-nestedMatching/blob/b54dce5dc709d4e9a58657f831e86e713abe85a5/Result); *n* ≥ 8 remains open, and no priority claim is made.
