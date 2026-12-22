---
rank: 9
title: Bipartite Strong Edge Coloring by Ore-Degree
date: '2026-12-13'
area: Graph theory
summary: 'Lean 4 proofs on strong edge coloring of bipartite graphs by Ore-degree: all graphs with one part of maximum degree at most 2, Tseng’s open Ore-degrees 7 and 8 (and all θ ∉ {5, 9, 10, 11}) when one part has maximum degree at most 3, a θ ≤ 7 core reduction, and ⌊θ²/4⌋ lower bounds.'
problem: 'Does every finite simple bipartite graph G admit a strong edge coloring (where each color class is an induced matching) using at most ⌊θ(G)<sup>2</sup> / 4⌋ colors in terms of its Ore-degree θ(G) = max(d(u) + d(v)), and in particular when one side has maximum degree at most 3 and θ(G) ∈ {7, 8}?'
posed_by: 'Eshal Adnan and Runze Wang (arXiv:2612.15484v1, Conjecture 1.1, Dec. 9, 2026) and I-Wei Tseng (Zenodo 10.5281/zenodo.25090395, Question 1(1), Dec. 11, 2026)'
result: 'Proved across four theorems in Lean 4: Conjecture 1.1 for all bipartite graphs with min(Δ<sub>A</sub>, Δ<sub>B</sub>) ≤ 2 via a 1-swap B-singular decomposition, Conjecture 1.1 for min(Δ<sub>A</sub>, Δ<sub>B</sub>) ≤ 3 across all θ(G) ∉ {5, 9, 10, 11} (settling both open values θ ∈ {7, 8} of Tseng’s Question 1(1)), a general θ(G) ≤ 7 reduction to induced [2, 4]-degree cores, and ⌊θ<sup>2</sup> / 4⌋ lower-bound attainment for all θ ≥ 2 (general bipartite θ ≥ 7 remains open).'
verification: 'Verified in Lean 4 (kernel-checked, comparator-audited)'
toolchain: 'Lean v4.36.0 · Mathlib v4.36.0 · 0 sorry · 0 native_decide'
declarations:
  - BipartiteStrongEdge.adnan_wang_of_min_part_maxDegree_le_two
  - BipartiteStrongEdge.adnan_wang_of_min_part_maxDegree_le_three_main
  - BipartiteStrongEdge.strong_colorable_12_of_oreDegree_le_seven_core
  - BipartiteStrongEdge.exists_bipartite_sharpness
palomar_status: Registered on Palomar (PALOMAR-2026-12-19-000048)
palomar_url: https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-19-000048
release_tag: v1.0.0
doi: 10.5281/zenodo.25518545
repo: https://github.com/lflowers01/bipartite-strong-edge-ore
commit: bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887
pdf: /assets/projects/bipartite-strong-edge-ore.pdf
author: Lucas Daniel Flowers
ai_system: Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) and OpenAI Codex CLI (gpt-6.2-sol)
disclosure: 'Author: Lucas Daniel Flowers (Purdue University). Disclosure: Candidate screening, structural proof construction, standalone Python verification, Lean 4 formalization, manuscript drafting, and this interactive page were carried out with Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) under the direction and responsibility of Lucas Daniel Flowers, with independent read-only prior-art and pre-submission editorial review by Google Antigravity (gemini-4-neon) and OpenAI Codex CLI (gpt-6.2-sol).'
source_label: 'arXiv:2612.15484'
source_url: https://arxiv.org/abs/2612.15484v1
image: /assets/projects/bipartite-strong-edge-ore.webp
image_alt: 'Preview card for the Lean 4 proofs on strong edge coloring of bipartite graphs bounded by Ore-degree'
---

## Induced matchings and the Ore-degree bound

In a finite simple undirected graph *G* = (*V*, *E*), two distinct edges conflict if they share an endpoint or if a third edge joins an endpoint of one to an endpoint of the other. A **strong *k*-edge-coloring** assigns colors in `{0, …, k − 1}` so conflicting edges receive distinct colors; equivalently, each color class is an induced matching and properly vertex-colors *L*(*G*)<sup>2</sup>. Writing *θ*(*G*) = max<sub>*uv* ∈ *E*</sub> (*d*(*u*) + *d*(*v*)) for the Ore-degree (`0` when *E* is empty), Eshal Adnan and Runze Wang ([`arXiv:2612.15484v1`](https://arxiv.org/abs/2612.15484v1), December 9, 2026, Conjecture 1.1) conjectured that every finite simple bipartite graph satisfies:

> *χ*′<sub>*s*</sub>(*G*) ≤ ⌊*θ*(*G*)<sup>2</sup> / 4⌋.

Adnan and Wang proved the bound fractionally, asymptotically, for *S*<sub>1,1,3</sub>-free bipartite graphs, and for *θ*(*G*) ≤ 6. Two days later, I-Wei Tseng ([`doi:10.5281/zenodo.25090395`](https://doi.org/10.5281/zenodo.25090395), December 11, 2026) proved Conjecture 1.1 when one side has maximum degree at most 2, addressed maximum degree 3 for *θ*(*G*) ≥ 9, and posed min(Δ<sub>*A*</sub>, Δ<sub>*B*</sub>) = 3 with *θ*(*G*) ∈ {7, 8} as Open Question 1(1).

## Side-bounded resolutions, core reduction, and lower bounds

Four kernel-checked theorems in [`Solution.lean`](https://github.com/lflowers01/bipartite-strong-edge-ore/blob/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/Solution.lean) (across seven modules in [`StrongEdge/`](https://github.com/lflowers01/bipartite-strong-edge-ore/tree/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/StrongEdge)) establish:

- **All Ore-degrees when min(Δ<sub>*A*</sub>, Δ<sub>*B*</sub>) ≤ 2:** Every finite simple bipartite graph in which one part has maximum degree at most 2 admits a strong edge coloring with ⌊*θ*(*G*)<sup>2</sup> / 4⌋ colors, giving a self-contained 1-swap *B*-singular proof of Tseng's Theorem 1 without Eulerian trails or Kőnig line coloring.
- **Resolution of Tseng's Question 1(1) (*θ* ∈ {7, 8}) and main Δ<sub>*A*</sub> ≤ 3 regime:** Every finite simple bipartite graph with min(Δ<sub>*A*</sub>, Δ<sub>*B*</sub>) ≤ 3 and *θ*(*G*) ∉ {5, 9, 10, 11} admits a strong ⌊*θ*(*G*)<sup>2</sup> / 4⌋-edge-coloring, settling both open values *θ* ∈ {7, 8}. Outside this Lean hypothesis, *θ* = 5 is proved in Wu and Lin (2008), *θ* ∈ {10, 11} follows from leaf deletion plus Huang–Yu–Zhou's 3Δ<sub>*B*</sub> theorem as in Tseng (2026), and Tseng's single-edge deletion step at *θ* = 9 is repaired mathematically in Remark 2.3 of the paper via two-edge incidence deletion and one-edge recoloring.
- **General *θ*(*G*) ≤ 7 core reduction:** Strong 12-edge-colorability of all finite simple bipartite graphs with *θ*(*G*) ≤ 7 follows from strong 12-edge-colorability of induced bipartite cores satisfying 2 ≤ *d*(*w*) ≤ 4; general bipartite *θ*(*G*) = 7 on such cores remains open.
- **Complete-bipartite lower bounds:** For every *θ* ≥ 2, the balanced complete bipartite graph *K*<sub>⌊*θ*/2⌋, ⌈*θ*/2⌉</sub> on `Fin θ` has Ore-degree *θ* and pairwise conflicting edges, admitting no strong *k*-edge-coloring for *k* < ⌊*θ*<sup>2</sup> / 4⌋ while its ⌊*θ*<sup>2</sup> / 4⌋ edges supply the matching upper bound.

## B-singular swaps, star Hall peeling, and the girth-6 core witness

Partitioning *E*(*G*) into *q* = Δ<sub>*B*</sub> buckets *G*<sub>*i*</sub> where every *b* ∈ *B* has degree at most 1 avoids Kőnig's theorem altogether. When Δ<sub>*A*</sub> ≤ 2, choosing a *B*-singular map that maximizes duplex *A*-vertices (*A*<sub>1</sub>) isolates every remaining single edge from non-duplex *B*-mates via a 1-swap argument, coloring each bucket in 2 colors (`2q` total). When Δ<sub>*A*</sub> ≤ 3, maximizing (|*A*<sub>1</sub>|, |*A*<sub>2</sub>|) colors lonely cycles and rooted trees in `4q` colors (closing all *θ* ≥ 12 after two-edge incidence deletion), while adding odd-cycle minimization for *q* ≤ 5 combines finite Hall matching with Brooks/*K*<sub>4</sub>-peeling to achieve `3q` colors.

Because deleting a single internal edge can destroy conflicts between surviving edges, our reductions delete only whole vertex stars (`deleteIncidenceSet` or `restrictOut`). At *θ* = 7 (*K* = 12), `Subdiv`(*K*<sub>6</sub>) has conflict degree 13 > 12 on all 30 edges, yet peeling a degree-5 hub with its five degree-2 neighbors (interactive above) chooses outer colors in at most 4 palette slots and finishes the 5 spokes by Hall's marriage theorem; *θ* = 8 (*K* = 16) closes via clopen *B*<sub>6</sub> splitting and two-edge bridge recoloring. Outside min(Δ<sub>*A*</sub>, Δ<sub>*B*</sub>) ≤ 3, Proposition 5.1 bridges two copies of `Subdiv`(*K*<sub>2,2,2</sub>) into a 36-vertex, 60-edge girth-6 core *G*<sub>oct</sub> (Δ<sub>*A*</sub> = Δ<sub>*B*</sub> = 4, *θ* = 7) with conflict degree 16 > 12 on every edge, while remaining strongly 12-colorable, showing that `[2, 4]`-cores survive greedy and star reductions.

## What Lean checks

All four declarations in [`Challenge.lean`](https://github.com/lflowers01/bipartite-strong-edge-ore/blob/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/Challenge.lean) and [`Solution.lean`](https://github.com/lflowers01/bipartite-strong-edge-ore/blob/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/Solution.lean) ([`comparator.json`](https://github.com/lflowers01/bipartite-strong-edge-ore/blob/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/comparator.json), [`Audit.lean`](https://github.com/lflowers01/bipartite-strong-edge-ore/blob/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/Audit.lean)) are kernel-checked on `Lean v4.36.0` and `Mathlib v4.36.0` at commit [`bf8c3fa`](https://github.com/lflowers01/bipartite-strong-edge-ore/tree/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887) with **zero `sorry`**, **zero `native_decide`**, and standard axioms (`propext`, `Classical.choice`, `Quot.sound`), without `[DecidableEq V]` on the target definitions. Independently, [`verify/verify_strong_edge_ore.py`](https://github.com/lflowers01/bipartite-strong-edge-ore/blob/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887/verify/verify_strong_edge_ore.py) checks 15 complete bipartite cases, 10,172 `(2, q)` instances (`6,382` swaps, `0` violations), 15,000 *θ* = 7 and 170,000 *θ* = 6 star trials, `Subdiv`(*K*<sub>6</sub>), `Subdiv`(*K*<sub>7</sub>), 1,172 *θ* = 8 graphs, 305 `(3, q)` and 200 `4q` instances, and *G*<sub>oct</sub> / *C*<sub>8</sub>\[2\] alongside the [companion paper (PDF)](/assets/projects/bipartite-strong-edge-ore.pdf). [Registered on Palomar (`PALOMAR-2026-12-19-000048`)](https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-19-000048) (version 1, [JSON record](https://data.palomar-registry.org/entries/PALOMAR-2026-12-19-000048-v1.json)), released on GitHub at [`v1.0.0`](https://github.com/lflowers01/bipartite-strong-edge-ore/releases/tag/v1.0.0) on locked commit [`bf8c3fa`](https://github.com/lflowers01/bipartite-strong-edge-ore/commit/bf8c3fa2b7639dfa6e6c388c36dd8c8aa1fc5887), and archived on Zenodo at DOI [`10.5281/zenodo.25518545`](https://doi.org/10.5281/zenodo.25518545).

## Credits & prior work

**Author:** Lucas Daniel Flowers (Purdue University), with **Google Antigravity** (`gemini-4-carbon`, `gemini-4-neon`, Google DeepMind) and read-only prior-art and editorial review by `gemini-4-neon` and **OpenAI Codex CLI** (`gpt-6.2-sol`). Eshal Adnan and Runze Wang ([`arXiv:2612.15484v1`](https://arxiv.org/abs/2612.15484v1), Dec. 2026) posed Conjecture 1.1 and proved *θ* ≤ 4, fractional, asymptotic (adapting Rong Luo, Gexin Yu, and Xiangqian Zhou, [`arXiv:2611.10883v1`](https://arxiv.org/abs/2611.10883v1), Nov. 2026, after Michał Dębski, [`doi:10.1016/j.disc.2017.02.006`](https://doi.org/10.1016/j.disc.2017.02.006), 2017), and *S*<sub>1,1,3</sub>-free cases, citing Jianzhuan Wu and Wensong Lin ([`doi:10.1016/j.disc.2007.11.051`](https://doi.org/10.1016/j.disc.2007.11.051), 2008) for *θ* = 5 and Keaitsuda and Kittikorn Nakprasit (*Ars Combin.* **118**, 2015) for *θ* = 6; I-Wei Tseng ([`doi:10.5281/zenodo.25090395`](https://doi.org/10.5281/zenodo.25090395), Dec. 2026) proved Δ<sub>*A*</sub> ≤ 2 and posed Question 1(1). Side-bounded bipartite bounds build on Brualdi and Quinn Massey (1993), Faudree, Gyárfás, Schelp, and Tuza (1989), K. Nakprasit ([`doi:10.1016/j.disc.2007.07.034`](https://doi.org/10.1016/j.disc.2007.07.034), 2008), Julien Bensmail, Aurélie Lagoutte, and Petru Valicov ([`doi:10.1016/j.disc.2015.08.026`](https://doi.org/10.1016/j.disc.2015.08.026), 2016), and Mingfang Huang, Gexin Yu, and Xiangqian Zhou ([`arXiv:1806.07017v1`](https://arxiv.org/abs/1806.07017v1), 2017). No priority claim is made.
