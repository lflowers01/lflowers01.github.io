---
rank: 3
title: Scoring Rule Weak-Order Ranges
date: '2026-12-13'
area: Social choice
summary: 'Lean 4 resolution of Karpov and Karabekyan’s Section 11 open questions on fixed-voter weak-order ranges, parity dependence, and voter thresholds for k-approval, two-valued, and balanced best–worst scoring rules.'
problem: 'When a fixed number n of voters rank m alternatives under a positional scoring rule other than Borda’s, which tied-and-ranked weak orders can occur, does the answer depend only on whether n is even or odd, and how many voters are needed?'
posed_by: 'Alexander Karpov and Daniel Karabekyan (arXiv:2612.15764, Section 11, December 9, 2026; building on Jerry S. Kelly and Shaofang Qi, Social Choice and Welfare, 2016)'
result: 'Proved across 14 theorems: exact fixed-voter weak-order ranges for k-approval, two-valued top-k rules, and balanced best–worst voting (for both single-voter and multi-voter electorates), refutation of parity-only dependence across even and odd voter counts, exact voter thresholds for strict rankings and universal electorates, and general strict-ranking lower bounds.'
verification: 'Verified in Lean 4 (kernel-checked, comparator-audited)'
toolchain: 'Lean v4.36.0 · Mathlib v4.36.0 · 0 sorry · 0 native_decide'
declarations:
  - ScoringRange.kApproval_attainable_iff
  - ScoringRange.twoValued_attainable_iff
  - ScoringRange.kApproval_duality_iff
  - ScoringRange.kApproval_parity_refutation_even
  - ScoringRange.kApproval_parity_refutation_odd
  - ScoringRange.kApproval_strictOrder_iff
  - ScoringRange.kApproval_twoLevel_one_pred_iff
  - ScoringRange.kApproval_universal_electorate_iff
  - ScoringRange.kApproval_gcd_complete_eventually
  - ScoringRange.pluralityWithVeto_attainable_one_iff
  - ScoringRange.pluralityWithVeto_attainable_iff
  - ScoringRange.pluralityWithVeto_strictOrder_iff
  - ScoringRange.positional_strictOrder_int_lower_bound
  - ScoringRange.positional_strictOrder_support_lower_bound
palomar_status: Registered on Palomar (PALOMAR-2026-12-18-000008)
palomar_url: https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000008
release_tag: v1.0.0
doi: 10.5281/zenodo.25518335
repo: https://github.com/lflowers01/karpov-karabekyan-scoring-range
commit: b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1
pdf: /assets/projects/karpov-karabekyan-scoring-range.pdf
author: Lucas Daniel Flowers
ai_system: Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind)
disclosure: 'Author: Lucas Daniel Flowers (Purdue University). Disclosure: Candidate screening, mathematical derivations, standalone Python verification, Lean 4 formalization, manuscript preparation, and this interactive page were carried out with Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) under the direction and responsibility of Lucas Daniel Flowers, with read-only pre-submission editorial review by OpenAI Codex CLI (gpt-6.2-sol).'
source_label: 'arXiv:2612.15764'
source_url: https://arxiv.org/abs/2612.15764v1
image: /assets/projects/karpov-karabekyan-scoring-range.webp
image_alt: 'Preview card for the Lean 4 characterization of fixed-voter weak-order ranges under k-approval and positional scoring rules'
---

## Beyond Borda's parity law

When *n* voters each submit a strict ranking of *m* alternatives, a positional scoring rule awards integer weights *w*<sub>0</sub>, …, *w*<sub>*m*−1</sub> from bottom rank to top rank and groups tied totals into ordered indifference classes. Up to relabeling alternatives, the outcome is captured by its **weak-order pattern** *L* = [*m*<sub>1</sub>, …, *m*<sub>*T*</sub>], the ordered positive composition of *m* listing class sizes from lowest score to highest (2<sup>*m*−1</sup> patterns in all; 4 patterns versus 13 labeled weak orders at *m* = 3).

For Borda's rule (1, 2, …, *m*), Alexander Karpov and Daniel Karabekyan ([`arXiv:2612.15764`](https://arxiv.org/abs/2612.15764v1), December 2026) resolved the Kelly–Qi conjecture: for *n* ≥ 2, *L* occurs if and only if gcd(*L*) divides *nm*(*m* + 1)/2, so Borda's range depends only on the parity of *n* and stabilizes at 2 or 3 voters. In Section 11 (p. 18), they asked:

> *"For scoring rules other than Borda's, the range of the ranking for a fixed number of voters is open: which weak orders occur, is the answer again described by a parity condition, and how many voters are needed?"*

## Exact ranges, broken parity, and quadratic voter thresholds

Fourteen target theorems in [`Solution.lean`](https://github.com/lflowers01/karpov-karabekyan-scoring-range/blob/b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1/Solution.lean) answer all three questions for *k*-approval (1 ≤ *k* < *m*, covering plurality *k* = 1 and veto *k* = *m* − 1), two-valued top-*k* rules, and balanced best–worst voting (0, 1, …, 1, 2):

- **Exact *k*-approval & two-valued range:** For *n* ≥ 1 and 1 ≤ *k* < *m*, *L* occurs under *k*-approval (and any two-valued top-*k* rule) iff integers 0 ≤ *c*<sub>0</sub> < … < *c*<sub>*T*−1</sub> ≤ *n* satisfy ∑ *m*<sub>*i*</sub> *c*<sub>*i*</sub> = *nk*, with *L* attainable under *k*-approval iff *L*<sup>rev</sup> is attainable under (*m* − *k*)-approval.
- **Parity refutation & non-monotonicity:** For all *m* ≥ 3 and 1 ≤ *k* < *m*, parity-only dependence fails across both even (*n* ≥ 2) and odd (*n* ≥ 3) electorates. Pattern `[1, m − 1]` occurs iff ⌊*nk*/*m*⌋ + 1 ≤ ⌊*nk*/(*m* − 1)⌋: under plurality at *m* = 3, `[1, 2]` holds at *n* = 2, vanishes at *n* = 3, and returns at *n* = 4 (while veto realizes `[1, m − 1]` for all *n* ≥ 1, and `[m]` requires *m* ∣ *nk*).
- **Voter thresholds & asymptotic completeness:** Under *k*-approval, strict rankings occur iff *m*(*m* − 1) ≤ 2*n* min(*k*, *m* − *k*), universal electorates realizing all 2<sup>*m*−1</sup> patterns occur iff *m* ∣ *nk* and *m*(*m* − 1) ≤ *n* min(*k*, *m* − *k*) (8 vs. 15 voters at *m* = 6, *k* = 2), and gcd(*L*) ∣ *nk* is exact for *n* ≥ *N*<sub>0</sub>.
- **Balanced best–worst voting & general lower bounds:** Under (0, 1, …, 1, 2) (*m* ≥ 3), *n* = 1 realizes `[1, m − 2, 1]` alone, *n* ≥ 2 realizes *L* iff integers −*n* ≤ *c*<sub>0</sub> < … < *c*<sub>*T*−1</sub> ≤ *n* satisfy ∑ *m*<sub>*i*</sub> *c*<sub>*i*</sub> = 0 and ∑ *m*<sub>*i*</sub> max(*c*<sub>*i*</sub>, 0) ≤ *n*, and strict rankings hold iff ⌊*m*/2⌋(⌊*m*/2⌋ + 1)/2 ≤ *n* (*m* = 3 shifts Borda; for *m* ≥ 4 on *n* ≥ 2, parity failure follows). Necessary strict-ranking lower bounds for any integer rule in `[*a*, *b*]` require *m*(*m* − 1) ≤ 2*n* min(∑(*w* − *a*), ∑(*b* − *w*)), *m* − 1 ≤ *n*(*b* − *a*), and *m* − 1 ≤ *nk* when *w* = *a* outside the top *k* ranks.

## Cyclic modular intervals and directed ballot arcs

Every *k*-approval ballot chooses *k* approved alternatives, so an *n*-voter profile forms an *n* × *m* `(0, 1)`-matrix with row sums *k*. Rather than invoking general network flows, we lay out contiguous intervals of lengths *c*<sub>*i*</sub> along `{0, …, nk − 1}` and reduce modulo *n* (interactive above): because 0 ≤ *c*<sub>*i*</sub> ≤ *n*, each alternative hits *c*<sub>*i*</sub> distinct voters, each voter approves *k* alternatives, and every *k*-set lifts to a full permutation ballot. Under (0, 1, …, 1, 2), subtracting 1 turns each ballot into a directed arc from its bottom choice (−1) to its top choice (+1). Any zero-sum net-score vector with positive part *K* ≤ *n* decomposes into *K* loopless arcs; remaining *n* − *K* ballots cancel in neutral 2- and 3-cycles when *n* − *K* ≠ 1, or subdivide one arc `w → z → u` when *n* − *K* = 1.

## What Lean checks

All 14 declarations in [`Challenge.lean`](https://github.com/lflowers01/karpov-karabekyan-scoring-range/blob/b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1/Challenge.lean) and [`Solution.lean`](https://github.com/lflowers01/karpov-karabekyan-scoring-range/blob/b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1/Solution.lean) ([`comparator.json`](https://github.com/lflowers01/karpov-karabekyan-scoring-range/blob/b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1/comparator.json)) are kernel-checked on `Lean v4.36.0` and `Mathlib v4.36.0` at commit [`b2da118`](https://github.com/lflowers01/karpov-karabekyan-scoring-range/tree/b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1) with **zero `sorry`**, **zero `native_decide`**, and standard axioms (`propext`, `Classical.choice`, `Quot.sound`). Unselected companions in `Solution.lean` prove half-approval step-2 monotonicity (`kApproval_half_step_two` via *c*<sub>*i*</sub> + 1), the plurality failure at *n* = *m*(*m* − 2) (`plurality_frobenius_obstruction`), relabeling neutrality (`exists_profile_relabel_cells`), and three-valued universal sufficiency *n* ≥ ⌊*m*<sup>2</sup>/4⌋ with matching odd-*m* `[q, q + 1]` lower bound (`pluralityWithVeto_universal_of_quarter_sq`, `pluralityWithVeto_odd_universal_not_attainable`), cross-checked by [`verify/verify_scoring_range.py`](https://github.com/lflowers01/karpov-karabekyan-scoring-range/blob/b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1/verify/verify_scoring_range.py) and the [paper (PDF)](/assets/projects/karpov-karabekyan-scoring-range.pdf). Closed-form even-*m* universal bounds beyond *m* ∈ `{4, 6, 8}` (3, 6, 15) and ⌊*m*<sup>2</sup>/4⌋, unbalanced three-valued rules, and ≥ 4-valued rules remain open. [Registered on Palomar (`PALOMAR-2026-12-18-000008`)](https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000008) (version 1, [JSON record](https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000008-v1.json)), released on GitHub at [`v1.0.0`](https://github.com/lflowers01/karpov-karabekyan-scoring-range/releases/tag/v1.0.0) on locked commit [`b2da118`](https://github.com/lflowers01/karpov-karabekyan-scoring-range/commit/b2da118a11f066bcb5aa8b9713b403ce5cd3b7a1), and archived on Zenodo at DOI [`10.5281/zenodo.25518335`](https://doi.org/10.5281/zenodo.25518335).

## Credits & prior work

**Author:** Lucas Daniel Flowers (Purdue University), with **Google Antigravity** (`gemini-4-carbon`, `gemini-4-neon`, Google DeepMind) and read-only pre-submission review by **OpenAI Codex CLI** (`gpt-6.2-sol`). This work addresses Section 11 of Alexander Karpov and Daniel Karabekyan ([`arXiv:2612.15764`](https://arxiv.org/abs/2612.15764v1), Dec. 2026), building on Jerry S. Kelly and Shaofang Qi ([`doi:10.1007/s00355-015-0948-6`](https://doi.org/10.1007/s00355-015-0948-6), 2016, Thms. 1-2 for *m* = 3) and Kelly ([`arXiv:1712.09629`](https://arxiv.org/abs/1712.09629v1), 2017, Sec. 2 plurality choice-set overlap), alongside Emilio De Santis and Fabio Spizzichino ([`doi:10.1007/s10203-023-00393-2`](https://doi.org/10.1007/s10203-023-00393-2), 2023, Sec. 4), José Luis García-Lapresta, A. A. J. Marley, and Miguel Martínez-Panero ([`doi:10.1007/s00355-009-0417-1`](https://doi.org/10.1007/s00355-009-0417-1), 2010), Zoi Terzopoulou, Jérôme Lang, and William S. Zwicker ([`doi:10.1007/s00355-025-01588-9`](https://doi.org/10.1007/s00355-025-01588-9), 2026) and Zenodo [`24547593`](https://doi.org/10.5281/zenodo.24547593) (v0.1.0), David Gale ([`doi:10.2140/pjm.1957.7.1073`](https://doi.org/10.2140/pjm.1957.7.1073), 1957) and H. J. Ryser ([`doi:10.4153/cjm-1957-044-3`](https://doi.org/10.4153/cjm-1957-044-3), 1957; independent network-flow Gale–Ryser in [`PALOMAR-2026-11-06-000015-v1`](https://data.palomar-registry.org/entries/PALOMAR-2026-11-06-000015-v1.json)), Jorge L. Ramírez Alfonsín ([`doi:10.1093/acprof:oso/9780198568209.001.0001`](https://doi.org/10.1093/acprof:oso/9780198568209.001.0001), 2005), and Dhruv Mubayi, Todd G. Will, and Douglas B. West ([`doi:10.1016/S0012-365X(01)00048-6`](https://doi.org/10.1016/S0012-365X(01)00048-6), 2001). Priority is undetermined.
