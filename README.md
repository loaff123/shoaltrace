# ShoalTrace

[Open the survey · 在线体验](https://loaff123.github.io/shoaltrace/)

A lake survey recorded 162 captures over 14 days. Only 24 were recaptures. How many fish were there at the start, and did the marked fish return unusually late?

ShoalTrace uses the catch sizes, recaptures and known removals from each visit. It computes an exact 95% confidence interval for initial abundance under a fixed sampling design. A second calculation holds the final number seen fixed and tests the timing of recaptures across the whole survey. Both run locally. No individual IDs or coordinates are needed.

## Try it

With Node 22.12+ in this directory, run the Indiana case offline.

```sh
node cli.mjs > result.json
node cli.mjs --verify result.json
```

Expect 138 distinct individuals, limits 319 and 670, a pooled Schnabel estimate of 447.5 and a timing p-value near 0.231. Compare with [the full output](evidence/indiana.json). Verification recalculates every field from the included rows. It cannot establish their provenance.

For the interactive tool run `python3 -m http.server 3000 --bind 127.0.0.1` here and open <http://127.0.0.1:3000/>. The graph starts at the largest discrepancy. Move the slider with arrow keys or tap the graph. Open the table to see the live marked population before each visit. Compare **Steady returns** and **Late returns**, then edit a row, analyse and export JSON.

For your own data, save an ordered text file without headers. Each row gives the total caught, the number already marked and the number permanently removed from this catch. Separate counts with commas or spaces. All first-time captures remaining in the population are marked. Use each individual at most once per visit. Include 2–60 visits, two or more positive catches and at most 600 captures. Zero catches are allowed.

```sh
printf '8,0,0\n8,1,0\n8,2,0\n8,2,0\n8,3,0\n8,4,0\n8,4,0\n8,4,0\n' > catches.csv
node cli.mjs catches.csv
```

This synthetic example gives 55–107 and p ≈ 0.997. With no recaptures there is no finite upper endpoint. JSON uses null for an unbounded upper endpoint or undefined pooled estimate. The exact timing fraction is tail / paths. Use pScientific for very small values, since the numeric p field becomes null on underflow. The peak index starts at zero.

## Limits and reproduction

Assume a closed population except for recorded removals, reliable marks, full mixing and a uniform random subset on each visit with fixed catch and removal counts. Adaptive effort, selective capture, deaths outside the catch or tag loss can invalidate the inference. A permanently unseen group can evade the timing check. This is a teaching and analysis tool. Survey design still needs independent scrutiny.

Run `sh tests/run.sh` with Node and Python 3.10+ for the offline suite. Full checks use the locked development tools, Chromium at /usr/bin/chromium (or set CHROMIUM) and no application dependencies.

```sh
npm ci --ignore-scripts --no-audit --no-fund
BENCH=1 BROWSER=1 sh tests/run.sh
```

See [method, evidence and counterexample](REPORT.md), [release gates](ACCEPTANCE.md), [recorded run](evidence/run.txt) and [licence](LICENSE). The Indiana figures come from Gerking (1953) as reported in [Krebs, Table 2.2](https://www.zoology.ubc.ca/~krebs/downloads/krebs_chapter_02_2021.pdf#page=46). Other presets are constructed examples.

## 简体中文

14 轮调查共捕获 162 次，其中 24 次为重捕。ShoalTrace 同时估计初始种群数量的 95% 置信区间，并在已知最终个体总数的条件下，检验重捕出现的时间是否异常。无需个体编号或位置，数据留在浏览器中。

在源码目录使用 Node 22.12 或更新版本运行 `node cli.mjs > result.json`，再运行 `node cli.mjs --verify result.json` 复算。印第安纳州太阳鱼案例共见到 138 个个体，区间为 319–670，Schnabel 估计值为 447.5，时序检验 p 约为 0.231。复算只校验文件内数据和结果是否一致。

运行 `python3 -m http.server 3000 --bind 127.0.0.1`，访问 <http://127.0.0.1:3000/>，切换到简体中文。可用方向键调整滑块、点按曲线、展开明细、编辑调查记录并导出报告。比较“稳定重捕”和“后期重捕”两个模拟案例，区间均为 55–107，时序检验结果却相差很大。

自备文件可用 `node cli.mjs catches.csv`。按轮次每行填写总捕获数、其中已有标记的数量、本轮捕获后永久移除的数量。使用英文逗号或空格分隔，无表头。每轮同一个体只计一次，未移除的新个体全部标记。限 2–60 轮，至少两轮捕获量为正，合计不超过 600 次。无重捕时上界无穷，汇总估计无定义，两项在 JSON 中均为 null。精确时序概率为 tail / paths，极小数请读 pScientific。

模型假定捕获量与移除数固定、个体充分混合且捕获机会均等、标记可靠，种群仅因记录的移除而变化。若部分个体始终无法捕获，时序检验可能看不出问题，区间也可能严重低估总数。实测数据来源与假设详见上方报告。使用 Node 和 Python 3.10+ 运行 `sh tests/run.sh` 即可离线复核，完整浏览器和性能测试见英文部分命令。
