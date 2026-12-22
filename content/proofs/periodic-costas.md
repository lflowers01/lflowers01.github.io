---
rank: 12
title: Singly Periodic Costas Permutations
date: '2026-12-13'
area: Combinatorics
summary: 'Lean 4 proofs on Golomb and Taylor’s 1984 singly periodic Costas conjecture: Welch sufficiency, odd-order impossibility, even-order antipodality, prime-modulus circular equivalence, sign-collision parity, and classification through n = 15.'
problem: 'When a Costas permutation remains a Costas permutation under all n cyclic column shifts (using ordinary integer row differences), must it come from the Welch exponential construction modulo a prime p = n + 1?'
posed_by: 'Solomon W. Golomb and Herbert Taylor (Proc. IEEE 72(9):1143-1163, 1984, Problem 8; restated by Drakakis 2011 and Torres & Rubio 2023)'
result: 'Proved in Lean 4: Welch sufficiency for all n ≥ 1, odd-order impossibility for all odd n ≥ 3, the antipodal endpoint law for all even n ≥ 2, prime-modulus circular equivalence, complementary-sign collision parity (never a single collided residue for even n ≥ 2), and equivalence with Welch permutations across 1 ≤ n ≤ 15 (general even n remains open).'
verification: 'Verified in Lean 4 (kernel-checked, comparator-audited)'
toolchain: 'Lean v4.36.0 · Mathlib v4.36.0 · 0 sorry · 0 native_decide'
declarations:
  - PeriodicCostas.isWelch_imp_isSinglyPeriodic
  - PeriodicCostas.not_isSinglyPeriodic_of_odd
  - PeriodicCostas.singlyPeriodic_antipodal_sub
  - PeriodicCostas.isCircularCostas_iff_isWelch_of_prime
  - PeriodicCostas.isSinglyPeriodic_not_isCircularCostas_iff_complementarySignPair
  - PeriodicCostas.card_collided_residues_ne_one
  - PeriodicCostas.golomb_taylor_upto_fifteen
palomar_status: Registered on Palomar (PALOMAR-2026-12-18-000015)
palomar_url: https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000015
release_tag: v1.0.0
doi: 10.5281/zenodo.25518687
upstream_status: 'Aligned with formal-conjectures PeriodicCostas.lean (PR #10378)'
upstream_url: https://github.com/google-deepmind/formal-conjectures/blob/efec437a49762c6673b77af7f747d4c2b4a80b0d/FormalConjectures/Arxiv/2210.16661/PeriodicCostas.lean
repo: https://github.com/lflowers01/periodic-costas
commit: b6df3beafaf3dfecae857ca45ede98182c10a948
pdf: /assets/projects/periodic-costas.pdf
author: Lucas Daniel Flowers
ai_system: Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind)
disclosure: 'Author: Lucas Daniel Flowers (Purdue University). Disclosure: Prior-art auditing, algebraic proof exploration, bit-parallel certificate construction, standalone Python verification, Lean 4 formalization, manuscript drafting, and this interactive page were carried out with Google Antigravity (gemini-4-carbon and gemini-4-neon, Google DeepMind) under the direction and responsibility of Lucas Daniel Flowers, with read-only pre-submission editorial review by Google Antigravity (gemini-4-neon).'
source_label: 'arXiv:2210.16661'
source_url: https://arxiv.org/abs/2210.16661
image: /assets/projects/periodic-costas.webp
image_alt: 'Preview card for the Lean 4 proofs on singly periodic Costas permutations and Golomb-Taylor classification through order 15'
---

## Costas arrays on a cylinder

A **Costas permutation** of order *n* places one dot per column and row on an *n* × *n* sonar or radar grid (`f` on `{0, …, n − 1}`) so all signed integer displacement vectors (*j* − *i*, *f*(*j*) − *f*(*i*)) across 0 ≤ *i* < *j* < *n* are pairwise distinct. Repeating the pattern horizontally wraps columns onto a cylinder: *f* is **singly periodic** (`IsSinglyPeriodic`) when all *n* cyclic column shifts *i* ↦ *f*((*i* + *s*) mod *n*) stay Costas permutations with ordinary integer vertical differences. Whenever *p* = *n* + 1 is prime, the **Welch construction** picks a primitive root α mod *p* and offset *c*, setting *f*(*i*) + 1 ≡ α<sup>*i*+*c*</sup> (mod *p*) to give *n* · φ(*n*) singly periodic arrays.

In [Problem 8 of their 1984 survey](https://doi.org/10.1109/PROC.1984.12994) (Problem 14 in [Drakakis 2011](https://arxiv.org/abs/1102.5727v1); Conjecture 3 in [Torres and Rubio](https://arxiv.org/abs/2210.16661)), Solomon W. Golomb and Herbert Taylor asked for the converse:

> `IsCostas` *f* &emsp;⟹&emsp; (`IsSinglyPeriodic` *f* &ensp;⟺&ensp; `IsWelch` *f*).

Empirical Costas censuses reach *n* ≤ 29 ([OEIS A008404](https://oeis.org/A008404)) with no non-Welch singly periodic examples found, while the forward direction remains open for general even *n*.

## Integer differences, step bijections, and circularity

Modular classifications of **circular** Costas sequences (`IsCircularCostas`) require cyclic jumps *f*(*i* + *d*) − *f*(*i*) to be distinct modulo *n* + 1, whereas single periodicity tests jumps in ℤ, where +&#916; and −(*n* + 1 − &#916;) (2 ≤ &#916; ≤ *n* − 1) are distinct integers that collide modulo *n* + 1. Seven kernel-checked theorems in [`Solution.lean`](https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/Solution.lean) establish:

- **Welch sufficiency, odd-order impossibility, and even antipodality:** Every Welch permutation is singly periodic (*n* ≥ 1). Because consecutive row steps δ<sub>*a*</sub> ≡ *f*<sup>−1</sup>(*a* + 1) − *f*<sup>−1</sup>(*a*) (mod *n*) biject {0, …, *n* − 2} onto nonzero residues of ℤ/*n*ℤ, telescoping gives *f*<sup>−1</sup>(*n* − 1) − *f*<sup>−1</sup>(0) ≡ *n*(*n* − 1)/2 (mod *n*). For odd *n* ≥ 3 this vanishes mod *n*, ruling out all odd orders *n* ≥ 3 without search; for even *n* ≥ 2 it equals *n*/2 mod *n*, pinning *f*(*n*/2) = *n* − 1 whenever *f*(0) = 0.
- **Prime-modulus circular equivalence:** When *p* = *n* + 1 is prime, a five-step `ZMod (n + 1)` proof via power-sum vanishing, binomial character convolution, triangular strong induction, and Parseval counting (with no group-ring or cyclotomic imports) proves `IsCircularCostas` *f* ⟺ `IsWelch` *f*.
- **Complementary-sign bridge & double-collision parity:** A singly periodic *f* fails `IsCircularCostas` if and only if some nonzero lag *d* attains both +&#916; and −(*n* + 1 − &#916;) (2 ≤ &#916; ≤ *n* − 1). For even *n* ≥ 2, collided residues *C*<sub>*d*</sub> match omitted residues *O*<sub>*d*</sub> in size and mod-(*n* + 1) sum, forcing |*C*<sub>*d*</sub>| ≠ 1.

## Unboxed 62-bit kernel certificates through order 15

With odd *n* ≥ 3 excluded algebraically, certifying 1 ≤ *n* ≤ 15 reduces to even orders *n* ∈ {2, 4, 6, 8, 10, 12, 14}, including composite *n* + 1 = 9 at *n* = 8 (where 444 of 40,320 permutations are Costas and 12 also satisfy δ<sub>*a*</sub> bijectivity, while 0 are singly periodic) and *n* + 1 = 15 at *n* = 14. Shift normalization *f*(0) = 0, the antipodal lock *f*(*n*/2) = *n* − 1, bidirectional column order, and index-reversal symmetry compress 1 ≤ *n* ≤ 15 to 420,436 `S0` tree nodes (`111` Welch witnesses on *n* ∈ {1, 2, 4, 6, 10, 12}; `0` at *n* = 8, 14). Packing bitmasks into `< 2`<sup>62</sup> scalar `Nat` registers in [`PeriodicCostas/FiniteCerts14.lean`](https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/PeriodicCostas/FiniteCerts14.lean) avoids GMP heap allocation across 615 depth-3 sub-lemmas on *n* = 14 (`393,237` `S0` nodes).

Outside Lean (script computation only), [`verify/verify_periodic_costas.py`](https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/verify/verify_periodic_costas.py) replays Klein-four *V*<sub>4</sub> dual `S4` trees through *n* ≤ 17 (`23,291` static `S4` nodes on 1 ≤ *n* ≤ 15 plus `340,965` bitmask `S4` nodes at *n* = 16 for `364,256` cumulative `S4` nodes, 128 Welch arrays at *n* = 16) plus moment-relaxation controls (*f*<sub>8</sub>, *g*<sub>14</sub>), while an offline Numba JIT solver outside `verify/` checks *n* = 18 (`4,732,295` `S4` nodes, 3 *V*<sub>4</sub> Welch orbits, 108 Welch arrays) and *n* = 20 (*n* + 1 = 21, `80,430,309` `S4` nodes, 0 solutions).

## What Lean checks

All seven declarations in [`Challenge.lean`](https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/Challenge.lean) and [`Solution.lean`](https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/Solution.lean) (see **Theorems** above and [`comparator.json`](https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/comparator.json)) are kernel-checked on `Lean v4.36.0` and `Mathlib v4.36.0` at commit [`b6df3be`](https://github.com/lflowers01/periodic-costas/tree/b6df3beafaf3dfecae857ca45ede98182c10a948) with **zero `sorry`**, **zero `native_decide`**, and standard axioms (`propext`, `Classical.choice`, `Quot.sound`). Unselected companions under [`PeriodicCostas/`](https://github.com/lflowers01/periodic-costas/tree/b6df3beafaf3dfecae857ca45ede98182c10a948/PeriodicCostas) prove toroidal lag equivalence, `stepResidue` bijectivity, |*C*<sub>*d*</sub>| = |*O*<sub>*d*</sub>|, the descent law *W*<sub>1</sub> = *n*/2 − 1, and the prime sign-collision reduction, while [`verify/verify_periodic_costas.py`](https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/verify/verify_periodic_costas.py) checks [`verify/certificates.json.gz`](https://github.com/lflowers01/periodic-costas/blob/b6df3beafaf3dfecae857ca45ede98182c10a948/verify/certificates.json.gz) alongside the [companion paper (PDF)](/assets/projects/periodic-costas.pdf). [Registered on Palomar (`PALOMAR-2026-12-18-000015`)](https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-18-000015) (version 1, [JSON record](https://data.palomar-registry.org/entries/PALOMAR-2026-12-18-000015-v1.json)), released on GitHub at [`v1.0.0`](https://github.com/lflowers01/periodic-costas/releases/tag/v1.0.0) on locked commit [`b6df3be`](https://github.com/lflowers01/periodic-costas/commit/b6df3beafaf3dfecae857ca45ede98182c10a948), and archived on Zenodo at DOI [`10.5281/zenodo.25518687`](https://doi.org/10.5281/zenodo.25518687); predicates match [`CostasArray32.lean`](https://github.com/google-deepmind/formal-conjectures/blob/dc33c55e9f76fbd1eb446b952bb913f59f72d825/FormalConjectures/Arxiv/1102.5727/CostasArray32.lean) (`dc33c55e`, PR `#8144`) and [`PeriodicCostas.lean`](https://github.com/google-deepmind/formal-conjectures/blob/efec437a49762c6673b77af7f747d4c2b4a80b0d/FormalConjectures/Arxiv/2210.16661/PeriodicCostas.lean) (`efec437a`, PR `#10378`).

## Credits & prior work

**Author:** Lucas Daniel Flowers (Purdue University), with **Google Antigravity** (`gemini-4-carbon`, `gemini-4-neon`, Google DeepMind) and read-only pre-submission review by `gemini-4-neon`. Solomon W. Golomb and Herbert Taylor ([`doi:10.1109/PROC.1984.12994`](https://doi.org/10.1109/PROC.1984.12994), *Proc. IEEE* **72**(9):1143-1163, 1984; Taylor [2003 Vatican-square chapter](https://doi.org/10.1007/978-1-4615-0304-0_6)) proved Welch sufficiency and odd-order exclusion and posed Problem 8, restated by Konstantinos Drakakis ([`arXiv:1102.5727v1`](https://arxiv.org/abs/1102.5727v1), 2011) and Jaziel Torres and Ivelisse Rubio ([`doi:10.1007/s12095-023-00654-2`](https://doi.org/10.1007/s12095-023-00654-2), *Cryptogr. Commun.* **15**:941-958, 2023; [`arXiv:2210.16661`](https://arxiv.org/abs/2210.16661)). Modular circular Costas classifications are due to Golomb and Oscar Moreno ([`doi:10.1109/18.556616`](https://doi.org/10.1109/18.556616), 1996), Amela Muratović-Ribić, Alexander Pott, David Thomson, and Qiang Wang ([`doi:10.1090/conm/632/12635`](https://doi.org/10.1090/conm/632/12635), 2015, Theorem 3.4), and Jamie Jiaqi Low and Bernhard Schmidt ([`arXiv:2611.20974v1`](https://arxiv.org/abs/2611.20974v1), 2026), alongside Shiv Munagala ([`arXiv:2611.00098v1`](https://arxiv.org/abs/2611.00098v1), 2026) and Costas censuses through *n* ≤ 29 ([OEIS A008404](https://oeis.org/A008404); Beard et al. [`doi:10.1109/TAES.2007.4285351`](https://doi.org/10.1109/TAES.2007.4285351), 2007; Drakakis, Iorio, Rickard, and Walsh [`doi:10.3934/amc.2011.5.547`](https://doi.org/10.3934/amc.2011.5.547), 2011). Upstream Lean statements come from [`google-deepmind/formal-conjectures`](https://github.com/google-deepmind/formal-conjectures) PRs `#8144` and `#10378`. No priority claim is made.
