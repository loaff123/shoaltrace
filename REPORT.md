# Counting histories without guessing the population first

## The Indiana survey

C. J. Krebs, [Estimating Abundance and Density](https://www.zoology.ubc.ca/~krebs/downloads/krebs_chapter_02_2021.pdf), chapter 2, pp. 46–47, gives Gerking's 1953 sunfish observations. We transcribed the numerical columns in Table 2.2, June 2–15, and recorded the two deaths on June 12 and one on June 14 after those catches. The dash in the final new-mark column is left unresolved. That column is unnecessary after the last catch. The original sample sizes and losses are treated as fixed for this exercise. Their publication does not establish random mixing or a fixed design.

Sum of catch times previously marked at large is 10,740. Dividing by 24 recaptures reproduces the unadjusted Schnabel estimate of 447.5. Krebs gives about 310–720 by Poisson limits. Here we estimate the **initial** count with known depletion and a different conditional sampling law, obtaining 319–670. A shorter interval alone cannot establish better performance. The largest cumulative discrepancy was on June 9, with 3 recaptures so far versus a conditional mean of 6.7512. The whole-curve tail probability is 0.23097. This is weak evidence against the assumed timing law and does not validate the survey.

Optional provenance check with curl and Poppler, separate from the offline tests. The program compares dates, catches, recaptures, pre-catch marks and reported net releases. The loss schedule was checked manually against note c.

```sh
mkdir -p dist
curl -qfsSL https://www.zoology.ubc.ca/~krebs/downloads/krebs_chapter_02_2021.pdf -o dist/chapter.pdf
sha256sum dist/chapter.pdf
pdftotext -layout dist/chapter.pdf dist/chapter.txt
python3 -B tests/source.py dist/chapter.txt
```

PDF SHA-256 at verification was 0d6e0d8dfedb0fbb65e3ca81e099abf89902aa382408f97ffb680dea755caf02. No pages of the publication are redistributed.

## Computation and assumptions

The browser and CLI both use engine.mjs. Suppose the initial population is N. At each visit take a fresh uniform subset of the survivors, then permanently remove a known fixed number from that catch. All survivors of that catch carry reliable marks. The identities removed do not affect future counts under equal catchability. There is no additional loss or recruitment. Conditioning on effort chosen in response to past returns would require a different analysis.

Let u count distinct individuals ever seen, including those later lost. Order each catch at random. If d have already been removed on earlier visits and j fish have already been drawn this visit, there are u − d − j available old labels and N − u new ones. A repeat keeps u unchanged, a new label increases it by one. Across any history ending at u the product of the new-label factors is the same falling factorial (N)ᵤ. With that factor removed, the initial weight is W(0) = 1. Each draw updates

    W_next(u) = W(u-1) + (u-d-j) W(u)

on the feasible states. Zero effort gives the identity. The final mass at u is proportional to W(u)(N)ᵤ, zero above N. For N + 1 relative to N the multiplier (N+1)/(N+1−u) increases in u and any new support is on the right. Hence the distribution shifts stochastically to larger u. We bracket by doubling, then binary search for the integer N values where both inclusive tails at the observed distinct count exceed 1/40. Each rejected tail has probability at most 1/40 under its own N, so coverage is at least 95% under the model. The probability of any repeat vanishes as N grows. This gives an infinite upper bound precisely for zero observed repeats. With at most 600 draws even the union bound 600²/(N−600) drops below 1/40 well within safe integer range.

Fix the observed final u. Population factors now cancel. A reverse pass counts suffixes leading to that endpoint, multiplying by prefix weights at each visit. This gives the exact mean cumulative repeat count at each visit. Let D be the largest absolute difference between the observed cumulative counts and those means. A second forward pass discards paths reaching or exceeding D at any visit. Subtract the surviving count from all endpoint paths and divide by the endpoint count. The result includes ties and accounts for selecting the largest gap across visits. A fixed trajectory has p = 1 and no timing information. A small p does not identify the cause. Rounding happens only after integer comparisons. JSON retains the exact fraction and the numerators of each mean over the same denominator. Printed decimal approximations have 16 significant digits or fewer.

For S captures and T visits the forward and reverse work is O(S²) arithmetic operations plus O(S log Nmax) for inversion to the largest bracket tested. Memory is O(TS) integers with growing bit lengths. Retaining snapshots makes the conditional diagnostic possible. A synchronous solver is appropriate for these bounded examples. More effort or many repeated analyses could block a slower mobile device.

## Attempts to break the inference

* Eight catches of eight with 20 returns give 44 different animals, interval 55–107. Changing recaptures from (0,1,2,2,3,4,4,4) to (0,0,0,0,0,5,7,8) changes timing p from 0.99686 to 0.000003047. Both are constructed. The pooled estimates also change, from 71.6 to 82.8.
* In six catches of ten without removals from 100 individuals, summing the exact probability of intervals covering 100 gives 97.475%. If 50 are permanently inaccessible, sampling uniformly from the remaining 50 gives just 1.403% coverage of 100. Such a population produces exactly the same data as one with only 50 members. Timing alone cannot tell them apart.
* With 60 catches of ten and complete recapture on visits 2–15 only, a positive timing probability underflows in binary64. The regression test requires 2.259198895359963e-381 in decimal form and null in the numeric field. Another regression observes a repeat in two unit catches. At N = 40 the tail equals the cutoff, giving upper endpoint 39.
* tests/oracle.py checks all 41,254 labelled histories for 164 small four-visit designs at N = 4, including removal subsets. A separate visit-level hypergeometric calculation enumerates 1,524 observable tracks, uses linear scans for endpoints and checks conditional means and inclusive timing counts. Minimum exact coverage across 3,566 design and N pairs was 142/147. The Indiana check propagates visit-level moments independently. The grid is finite. All tests are deterministic without random sampling.

## Timings and delivery

See [individual measurements](evidence/run.txt). Linux x64, AMD EPYC 9V74, Node 24.22.3, one JS thread. Same Indiana input and inclusive tails, one warm-up then five alternating timed calls per interval implementation. The direct baseline caches binomial rows per trial N and propagates a fresh hypergeometric distribution on each visit. Both return 319–670. Median time was 60.93 ms for the direct method (226,665 transition additions) and 1.92 ms for reusable weights (at most 13,203 draw-state updates plus tail evaluations). The simple pooled point estimate was much faster at about 0.006 ms and supplies neither an interval nor a timing check. JIT, allocations and integer lengths affect these numbers. No general speed ratio is claimed.

At 60 visits with 10 captures each, three returns after the first visit and one removal every fifth visit starting at visit 1, full analysis including timing took 129.09 ms median, maximum 180.55 ms. Peak benchmark process RSS was 125,168 KiB. The Chromium tests use emulated widths, not physical devices. Automated accessibility scans cover only part of accessibility.

MIT for project code and original SVG. No runtime packages, network data, third-party assets or storage. Test dependencies are Playwright and Playwright Core (Apache-2.0), axe-core (MPL-2.0), and optional macOS fsevents (MIT). They are absent from the standalone site. The site consists solely of index.html, style.css, app.mjs, engine.mjs, examples.mjs, LICENSE and .nojekyll.
