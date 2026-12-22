---
rank: 1
title: Cycles of Weight Divisible by 3
date: '2026-12-13'
area: Graph theory
summary: 'Lean 4 proof that minimum degree 4 forces a simple cycle of weight divisible by 3 under arbitrary integer vertex and edge weights (Diwan’s Question 2 at k = 3), plus elementary abelian 2-group and even-vertex k = 4 extensions.'
problem: 'When every vertex and every edge of a finite simple graph carries an integer weight, does minimum degree 4 always force a simple cycle whose total vertex-plus-edge weight is divisible by 3?'
posed_by: 'Ajit A. Diwan (arXiv:2407.01198, July 1, 2024, Question 2; generalizing Alon & Krivelevich 2021)'
result: 'Proved in Lean 4: every finite simple graph of minimum degree at least 4 with arbitrary integer vertex and edge weights contains a simple cycle of weight divisible by 3 (establishing minimum degree k + 1 for 2 ≤ k ≤ 3), alongside minimum degree |A| + 1 for pure edge weights in finite elementary abelian 2-groups and minimum degree 5 for k = 4 when all vertex weights are even (unrestricted k ≥ 4 with odd vertex weights remains open).'
verification: 'Verified in Lean 4 (kernel-checked, comparator-audited)'
toolchain: 'Lean v4.36.0 · Mathlib v4.36.0 · 0 sorry · 0 native_decide'
declarations:
  - Arxiv2407_01198.exists_cycle_weight_dvd_three
  - Arxiv2407_01198.exists_cycle_weight_dvd_le_three
  - Arxiv2407_01198.exists_zero_edge_cycle_of_two_torsion
  - Arxiv2407_01198.exists_cycle_weight_dvd_four_of_even_vertex_weights
  - Arxiv2407_01198.exists_cycle_weight_dvd_of_two_mul_sub_one
  - Arxiv2407_01198.exists_arbitrarily_large_sharpness
palomar_status: Registered on Palomar (PALOMAR-2026-12-18-000100)
palomar_url: https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000100
release_tag: v1.0.0
doi: 10.5281/zenodo.25518532
upstream_status: 'Aligned with formal-conjectures CyclesOfWeightDivisibleByK.lean (PR #10020)'
upstream_url: https://github.com/google-deepmind/formal-conjectures/blob/e9d6584f46a23a9b04d3a5ad09071b6b5cc9f322/FormalConjectures/Arxiv/2407.01198/CyclesOfWeightDivisibleByK.lean
repo: https://github.com/lflowers01/cycles-weight-divisible-by-k
commit: 773e6c906b131b36ee17c635c7cdf516c23e1d8c
pdf: /assets/projects/cycles-weight-divisible-by-3.pdf
author: Lucas Daniel Flowers
ai_system: Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) and OpenAI Codex CLI (gpt-6.2-sol)
disclosure: 'Author: Lucas Daniel Flowers (Purdue University). Disclosure: Candidate screening, structural proof construction, standalone Python verification, Lean 4 formalization, manuscript drafting, and this interactive page were carried out with Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind), with independent read-only prior-art and pre-submission editorial review by Google Antigravity (gemini-4-neon) and OpenAI Codex CLI (gpt-6.2-sol), under the direction and responsibility of Lucas Daniel Flowers.'
source_label: 'arXiv:2407.01198'
source_url: https://arxiv.org/abs/2407.01198
image: /assets/projects/cycles-weight-divisible-by-k.webp
image_alt: 'Diagram for the Lean 4 proof that minimum degree 4 forces a simple cycle of total vertex-and-edge weight divisible by 3'
---

## Weighted cycles between degree k and 2k − 1

Assign an integer weight *w*<sub>*v*</sub>(*u*) to each vertex and *w*<sub>*e*</sub>(*e*) to each undirected edge of a finite simple graph *G* = (*V*, *E*). A simple cycle *C* has total weight:

> *w*(*C*) = ∑<sub>*u* ∈ *V*(*C*)</sub> *w*<sub>*v*</sub>(*u*) + ∑<sub>*e* ∈ *E*(*C*)</sub> *w*<sub>*e*</sub>(*e*).

Motivated by Noga Alon and Michael Krivelevich's directed zero-sum cycle problem ([*J. Graph Theory* **98**(4), 2021](https://doi.org/10.1002/jgt.22716)), Ajit A. Diwan ([`arXiv:2407.01198`](https://arxiv.org/abs/2407.01198), July 2024, Theorem 2) proved that minimum degree δ(*G*) ≥ 2*k* − 1 forces a simple cycle of weight divisible by *k* for every *k* ≥ 2, while joining a unit-weight (*k* − 1)-clique to an unweighted tree (*K*<sub>*k*−1</sub> ∨ *T*) gives arbitrarily large connected graphs of minimum degree *k* with no *k*-divisible cycle. Question 2 asks whether minimum degree *k* + 1 suffices for all *k* ≥ 2; since 2*k* − 1 = 3 settles *k* = 2, *k* = 3 at minimum degree 4 was the smallest open modulus.

## Modulo-3 resolution, parity groups, and clique barriers

Six kernel-checked theorems in [`Solution.lean`](https://github.com/lflowers01/cycles-weight-divisible-by-k/blob/773e6c906b131b36ee17c635c7cdf516c23e1d8c/Solution.lean) (across [`CyclesMod3/`](https://github.com/lflowers01/cycles-weight-divisible-by-k/tree/773e6c906b131b36ee17c635c7cdf516c23e1d8c/CyclesMod3) and `Solution.lean`) establish:

- **Modulo-3 cycles at minimum degree 4 (and 2 ≤ *k* ≤ 3):** Every finite simple graph with δ(*G*) ≥ 4 and arbitrary integer vertex and edge weights contains a simple cycle of weight divisible by 3, lowering Diwan's 2(3) − 1 = 5 bound to 4 and establishing minimum degree *k* + 1 across 2 ≤ *k* ≤ 3; by 3-degeneracy (informal Corollary 4.5 in the paper), |*E*(*G*)| ≥ 3*n* − 5 on *n* ≥ 4 vertices forces a 3-divisible simple cycle while *K*<sub>2</sub> ∨ *T* attains 3*n* − 6 with none, restricting Diwan's open edge-density question to *k* ≥ 4.
- **Elementary abelian 2-groups & even-vertex *k* = 4:** For pure edge weights in any finite group *A* (|*A*| ≥ 2) with *a* + *a* = 0, minimum degree |*A*| + 1 suffices to force a zero-sum simple cycle (also obtainable via longest-path prefix-sum pigeonhole, whereas G. A. Dirac's 1952 *K*<sub>4</sub>-subdivision theorem, [`doi:10.1112/jlms/s1-27.1.85`](https://doi.org/10.1112/jlms/s1-27.1.85), gives δ ≥ 3 at |*A*| = 4; cf. [Diwan 2020](https://arxiv.org/abs/2004.08528v1)). At *k* = 4, minimum degree 5 suffices whenever all vertex weights are even; unrestricted *k* ≥ 4 remains open.
- **Formalized baselines & structural boundaries:** Both Diwan's 2*k* − 1 bound and the connected *K*<sub>*k*−1</sub> ∨ *K*<sub>1,*m*</sub> counterexamples at minimum degree *k* are proved in Lean 4, alongside unselected companions in [`CyclesMod3/ExtremalAndBarriers.lean`](https://github.com/lflowers01/cycles-weight-divisible-by-k/blob/773e6c906b131b36ee17c635c7cdf516c23e1d8c/CyclesMod3/ExtremalAndBarriers.lean) verifying the 5-vertex jump from 9-edge *K*<sub>5</sub> − *e* (δ = 3) to 10-edge *K*<sub>5</sub> (δ = 4) and the (*K*<sub>2*k*−4</sub> ⊔ 2*K*<sub>1</sub>) ∨ *tK*<sub>1</sub> clique-removal barrier at minimum degree 2*k* − 2 (with full three-legged Type *D*(*r*<sub>0</sub>) failure verified mathematically in Theorem 4.4(iii) of the paper).

## Pure-edge absorption and five-state deficit induction

For odd *k* = 2*m* − 1, shifting each edge weight to *w*<sub>*e*</sub>(*uv*) + *m*(*w*<sub>*v*</sub>(*u*) + *w*<sub>*v*</sub>(*v*)) absorbs every vertex weight modulo *k* because 2*m* ≡ 1 (mod *k*), reducing *k* = 3 to pure ℤ/3ℤ edge weights (whereas undirected spanning-tree zeroing fails modulo odd *k* because potential shifts alter cycle sums by twice the vertex sum). To bypass the 2*k* − 2 clique barrier, the proof tracks a connected subset *U* ⊆ *V* and vertex-deficit function *m*(*u*) with deg<sub>*U*</sub>(*u*) + *m*(*u*) ≥ 4.

If no zero-sum simple cycle exists, deleting a vertex of maximum deficit inducts across five states: four high-deficit or multi-weight path states (`ConfigA`, `ConfigB`, `ConfigC2`, `ConfigC3`) plus `ConfigCorePendant`, a finite escaping core *H*<sub>0</sub> (`C^` = *K*<sub>4</sub> − *e*, `C~` = *K*<sub>4</sub>, or `D]w` = *K*<sub>2,3</sub> + *e*, interactive above) with a pendant path *P*<sub>*L*</sub> at a degree-deficit root. A ℤ/3ℤ three-arc triad lemma, Cauchy–Davenport cut-vertex gluing, and virtual-edge ear smoothing close every attachment, while all five states fail on the full graph (*U* = *V*, *m* = 0, δ(*G*) ≥ 4). In the 2-torsion and ℤ/4ℤ pure-edge regimes, Diwan's Case 1.3 obstacle collapses algebraically without Type *D*.

## What Lean checks

All six declarations in [`Challenge.lean`](https://github.com/lflowers01/cycles-weight-divisible-by-k/blob/773e6c906b131b36ee17c635c7cdf516c23e1d8c/Challenge.lean) and [`Solution.lean`](https://github.com/lflowers01/cycles-weight-divisible-by-k/blob/773e6c906b131b36ee17c635c7cdf516c23e1d8c/Solution.lean) (see **Theorems** above and [`comparator.json`](https://github.com/lflowers01/cycles-weight-divisible-by-k/blob/773e6c906b131b36ee17c635c7cdf516c23e1d8c/comparator.json)) are kernel-checked on `Lean v4.36.0` and `Mathlib v4.36.0` at commit [`773e6c9`](https://github.com/lflowers01/cycles-weight-divisible-by-k/tree/773e6c906b131b36ee17c635c7cdf516c23e1d8c) with **zero `sorry`**, **zero `native_decide`**, and standard axioms (`propext`, `Classical.choice`, `Quot.sound`), matching `cycleWeight` in [`CyclesOfWeightDivisibleByK.lean`](https://github.com/google-deepmind/formal-conjectures/blob/e9d6584f46a23a9b04d3a5ad09071b6b5cc9f322/FormalConjectures/Arxiv/2407.01198/CyclesOfWeightDivisibleByK.lean) (`e9d6584f`, PR `#10020`). Independently, [`verify/verify_cycles_div_k.py`](https://github.com/lflowers01/cycles-weight-divisible-by-k/blob/773e6c906b131b36ee17c635c7cdf516c23e1d8c/verify/verify_cycles_div_k.py) checks ℤ/3ℤ zero-cycle-free counts (`0 / 59,049` on *K*<sub>5</sub>, `24 / 19,683` on *K*<sub>5</sub> − *e*, `72 / 243` on `C^`, `42 / 729` on `C~`, `126 / 2,187` on `D]w`) alongside the [companion paper (PDF)](/assets/projects/cycles-weight-divisible-by-3.pdf). [Registered on Palomar (`PALOMAR-2026-12-18-000100`)](https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000100) (version 1, [JSON record](https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000100-v1.json)), released on GitHub at [`v1.0.0`](https://github.com/lflowers01/cycles-weight-divisible-by-k/releases/tag/v1.0.0) on locked commit [`773e6c9`](https://github.com/lflowers01/cycles-weight-divisible-by-k/commit/773e6c906b131b36ee17c635c7cdf516c23e1d8c), and archived on Zenodo at DOI [`10.5281/zenodo.25518532`](https://doi.org/10.5281/zenodo.25518532).

## Credits & prior work

**Author:** Lucas Daniel Flowers (Purdue University), with **Google Antigravity** (`gemini-4-carbon`, `gemini-4-neon`, Google DeepMind) and read-only prior-art and pre-submission review by `gemini-4-neon` and **OpenAI Codex CLI** (`gpt-6.2-sol`). Ajit A. Diwan ([`arXiv:2407.01198`](https://arxiv.org/abs/2407.01198), 2024) proved the 2*k* − 1 bound, noted even-vertex absorption, constructed *K*<sub>*k*−1</sub> ∨ *T*, and posed Question 2, building on G. A. Dirac ([`doi:10.1112/jlms/s1-27.1.85`](https://doi.org/10.1112/jlms/s1-27.1.85), 1952), Noga Alon and Michael Krivelevich ([`doi:10.1002/jgt.22716`](https://doi.org/10.1002/jgt.22716), 2021), unweighted modulo-3 cycle results of Chen and Saito ([`doi:10.1006/jctb.1994.1019`](https://doi.org/10.1006/jctb.1994.1019), 1994) and Luo, Ma, and Zhao ([`arXiv:2601.13552v1`](https://arxiv.org/abs/2601.13552v1), 2026), and directed zero-sum bounds by Mészáros and Steiner ([`doi:10.1016/j.ejc.2021.103399`](https://doi.org/10.1016/j.ejc.2021.103399), 2021), Berendsohn, Boyadzhiyska, and Kozma ([`doi:10.4230/LIPIcs.MFCS.2022.17`](https://doi.org/10.4230/LIPIcs.MFCS.2022.17), 2022), Akrami et al. ([`arXiv:2205.07638`](https://arxiv.org/abs/2205.07638), 2022), Letzter and Morrison ([`arXiv:2306.09033`](https://arxiv.org/abs/2306.09033), 2024), Campbell, Gollin, Hendrey, and Steiner ([`doi:10.1016/j.jctb.2025.04.003`](https://doi.org/10.1016/j.jctb.2025.04.003), 2025), and Varun Sivashankar ([`arXiv:2608.14515v1`](https://arxiv.org/abs/2608.14515v1), 2026). Contributor `minimumnz` in [`lefttosolve2/open-math-agents`](https://github.com/lefttosolve2/open-math-agents/blob/b2932978eb761a65453e8e626dc4d79e4d92a58e/reductions/arxiv-2407.01198.R1.lean) (`b2932978`) formalized *k* = 2, and [`google-deepmind/formal-conjectures`](https://github.com/google-deepmind/formal-conjectures/blob/e9d6584f46a23a9b04d3a5ad09071b6b5cc9f322/FormalConjectures/Arxiv/2407.01198/CyclesOfWeightDivisibleByK.lean) PR `#10020` (`e9d6584f`) contributed the upstream statement. No priority claim is made.
