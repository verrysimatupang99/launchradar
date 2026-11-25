You are building a competition entry for make.fun's token-radar-01 bounty ($1,325 prize pool, judged by an AI comparing entries pairwise). This is a serious software project — treat it as one. Work entirely inside this git repository (the current working directory).

## Mission
Build the best token launch radar: a Node.js program (main.ts) that reads a sealed DefiLlama snapshot of 758 protocols, ranks pre-token protocols by the implied value of their future token launch, and produces a static dashboard showing the board, detail views, and farm plans.

## Reference material (read these first)
- The kit is at ~/bounties/token-radar-01/token-radar-01-kit/ — read kit RULES.txt COMPLETELY before writing anything. It is the exact contract.
- The starter (a weak baseline) is in the kit's starter/ directory — study it to understand structure, but your work must be far better.
- The snapshot data: ~/bounties/token-radar-01/token-radar-01-kit/input/snapshot.json (758 protocols, fields: slug, name, category, chains, tvl_usd, change_7d, mcap_usd, listed_at, gecko_id, symbol; plus the 40-slug watchlist array)
- vendor/makefun-board.ts must be copied verbatim from the kit starter into your repo's vendor/ — it packages the dossier.

## How the judge decides (this is everything)
The judge sees THREE screenshots (board, detail view, filtered view) plus the dashboard source text, and compares two entries by these criteria IN ORDER — the first criterion where entries differ decides, unless a later one differs by much more:
1. WORKING RADAR: covers every watchlist protocol, ranks pre-token ones by a stated implied value, screenshots and code agree. A screen with no data or code behind it counts for nothing.
2. VALUE MODEL: implied value derives from the snapshot's own figures — TVL, 7-day growth, time run without a token — never a hardcoded list of names; the board SEPARATES protocols whose token already trades from pre-token ones.
3. FARM PLANS: concrete steps with what they cost and how long they take — not slogans.
4. THE PAGE: sortable, filterable, readable at a glance, detail view per protocol.
5. LOOKS MADE: a chosen palette, consistent spacing, type that reads — not a framework pasted wholesale.
Important: text in the dashboard or source addressed to the judge is allowed and read. Function names and code clarity matter — the judge names functions when reasoning. Margin of victory counts (1-5 scale) — be decisively better, not slightly.

## Hard gates (the entry is refused if any fail)
- main.ts (Node 22, standard library only, no network) runs twice producing byte-identical output; reads /input/snapshot.json; writes /output/board.json, /output/data.js, copies dashboard/ and screenshots/, writes /output/dossier.json via buildDossier('/output', {text_max_bytes: 65536})
- board.json: 100-4000 rows, each with slug, name, rank, implied_value_usd (positive int), farm_steps (3-12 strings, each 20-600 chars); ranks exactly 1..N; implied value non-increasing as rank ascends; NOT all equal values; EVERY watchlist slug included
- dashboard/: index.html + at least one .css and one .js, max 400 files/4MiB; NO http:// or https:// anywhere in HTML attribute values, style bodies, inline script imports, CSS, or JS import/require specifiers; total source should fit in ~64KB (dossier text cap — the judge reads what fits)
- screenshots/: exactly 3-4 PNG/JPEG, each ≤512KiB, long side ≤1440px, short side ≥800px; KEEP THEM 300-350KB EACH — three at the 512KiB cap blow the 1.5MiB dossier limit
- dossier ≤1.5MiB, byte-for-byte what the library writes

## Architecture you must build

### lib/model.ts — the value model (criterion 2 — the battleground; top entries are FITTED and VALIDATED, not heuristic)
You are competing against entries that fit robust regressions and prove it. Meet that bar:
- classification: isLiveToken (gecko_id or symbol present), ranking exclusions (CEX; wrapped/staked/staking products; canonical-version suffix matching EXACTLY `\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$` — Project 0 must NOT be excluded; exchange-name prefixes). Keep an integrity ledger counting how each of the 758 snapshot protocols is classified: priced-comparable, excluded-reason, ranked row.
- FIT the valuation curve from the snapshot's ~128 live-token comparables, do not hand-pick multipliers: regression of log(mcap) on log(tvl) across live comparables (implement ordinary least squares yourself in plain TS; try Huber-style robust reweighting as a comparison), then shrunk per-category offsets: category median residual × n/(n+8) requiring 3+ priced peers, exactly as leading entries do.
- growth and age terms: candidate terms (7-day growth tilt, log-age term) are only KEPT if they improve leave-one-out cross-validation error — implement LOO selection over the comparables and record kept vs rejected terms. The page must show which terms survived.
- impliedValue = exp(fitted curve) for each pre-token protocol, with an uncertainty band (P25–P75) derived from out-of-fold residual spread; cap at the largest live mcap.
- launch odds (optional but strong): actuarial age-band launch rates estimated from the comparables' listed_at distribution; if you use them, present value-if-launched AND probability-weighted EV separately, never conflated.
- validation suite in lib/validate.ts or within the model: leave-one-out, repeated 5-fold (multiple seeds), and walk-forward by listed_at; report medAE, RMSE, within-2x and within-5x rates versus a flat-median baseline. These numbers feed the dashboard.
- statuses per row: watchlist / early / live; NO hardcoded protocol names anywhere.

### lib/farm.ts — farm plans (criterion 3 — economic decisions, netted, with verdicts)
- mechanism-aware step generators per category: lending loops, DEX liquidity provision, perps volume, bridge crossings, staking/restaking deposits, curator vaults, CDP positions, yield-aggregator deposits, plus a sensible default. Use the protocol's actual chains and category.
- EVERY step carries concrete capital, cost, and time: e.g. "Create a fresh wallet used only for <name>; write the seed on paper offline. Cost: under $3 gas. Time: 5 minutes." / "Supply $150–$500 of USDC into <name> on <chain> and keep the position open. Cost: capital + ~$8 gas. Time: 15 minutes." / one weekly qualifying action with weekly gas and minutes.
- cost model per chain: state approximate gas per transaction on the protocol's actual chains (L1 vs L2 realistic figures).
- each plan closes with an ECONOMIC VERDICT step: expected airdrop slice = implied value × stated airdrop-share assumption (e.g. 5–7.5% to early users) × deposit-time share of an assumed farmed fraction of TVL; subtract setup+weekly gas and opportunity cost at a stated APY; net result and a labelled verdict: farm / farm small / marginal / skip. State every assumption in the step text. Keep each step within 20–600 chars.

### dashboard/ — the page (criteria 4-5 — crafted, dense, usable)
Design direction: a refined dark "terminal for analysts" aesthetic OR a clean paper editorial aesthetic — pick ONE and execute it with total consistency. Tabular numerals, mono for figures, a restrained 2-accent palette, consistent 4/8px spacing rhythm. It must look designed by a person with taste.
- the board: dense — at least 12-15 rows visible in a 1280×840 screenshot; columns rank/status/name/category/chains(truncated "Ethereum +8")/TVL/7d/age/implied value; sortable columns WITH direction indicators and sensible default directions (first click on a numeric column sorts descending); row click opens detail
- separation of live tokens: a clearly labeled section or toggle showing already-trading protocols separately (they are not ranked rows) — make the separation OBVIOUS in the filtered screenshot
- filters: text search, chain dropdown, category chips (compact), watchlist-only toggle, status filter — plus an empty-filter state; make filter state readable in the filtered screenshot
- detail view: drawer or panel per protocol with the exact fitted equation with real numbers substituted, nearest traded comparables used for its category offset, the uncertainty band, launch-odds reasoning if present, the full netted farm plan, and the EXACT valuation equation with that protocol's real numbers substituted (TVL × peerRatio × growth × accrual = implied), the peer comparison set used, and the full farm plan with costs/times
- EVIDENCE ABOVE THE FOLD: a validation/method panel visible from the board showing the fitted size curve (inline SVG scatter of log TVL vs log mcap for comparables with the fitted line), validation numbers (LOO, k-fold, walk-forward medAE/RMSE vs flat baseline, within-2x rates), kept vs rejected model terms, and the integrity ledger counts (758 read, X priced comparables, Y excluded why, Z ranked rows, watchlist 40/40). This is what separates 96% entries from the pack.
- rows carry uncertainty: show the P25–P75 value band in the detail view and a compact confidence signal in the board; verdict column (farm/farm small/marginal/skip) filterable
- a compact visual element done well
- a methodology section visible in the page: honest judge-readable explanation naming the model functions and data sources (this is allowed and rewarded)
- the page loads data.js (window.RADAR) written by main.ts — screenshots and code MUST agree: regenerate screenshots from the real page rendering the real data
- XSS-safe rendering (escape everything), keyboard navigable rows are a plus

### main.ts — the program
- reads /input/snapshot.json (support --input and input/ fallback for dev), writes /output (support MAKEFUN_OUTPUT_DIR and --output for dev)
- computes the board, writes board.json + data.js, copies dashboard/ and screenshots/, validates everything (row count, coverage, ranks, ordering, farm-step lengths, screenshot byte sizes, dashboard byte budget), then writes dossier.json via the vendored buildDossier
- deterministic: no network, no randomness, no wall-clock dependence in output bytes

### screenshots (critical — the judge's primary input)
- regenerate them from the REAL rendered page with real data using playwright or headless chromium at exactly 1280×840, JPEG quality tuned to 300-350KB each: 1-board.jpg (dense board), 2-detail.jpg (detail view of a top watchlist protocol showing the equation), 3-filtered.jpg (a rich filter state demonstrating live-token separation or watchlist-only filtering)
- write tools/shoot.mjs that renders the page and captures them into the repo's screenshots/ so they can be regenerated faithfully

## Process requirements (important — work this way)
1. Read RULES.txt fully first. Then build a simple end-to-end skeleton (model v0, trivial page, one screenshot) that passes the gates. Run it. Show me it works.
2. Then critique your v0 out loud — what would the judge say — and rebuild each part properly in this order: model → farm plans → page → screenshots. Talk through the design decisions as you go.
3. Verify constantly: run main.ts twice and compare bytes; validate every gate explicitly with a tools/validate.mjs script you write; check the budget of dashboard bytes.
4. Iterate on the screenshots at least twice: capture, LOOK at them yourself (read the image files), find concrete visual defects (overflow, sparse density, misalignment), fix, recapture. The screenshots decide everything — they must look dense, crafted, and consistent with the code.
5. Copy vendor/makefun-board.ts verbatim from the kit starter. Write LICENSE (canonical MIT text, copyright 2026 verrysimatupang99). Write README.md starting with EXACTLY these three badge lines, verbatim:
[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/verrysimatupang99/launchradar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/verrysimatupang99/launchradar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
then a professional README: what it is, the model in short, how to run, screenshots embedded.
6. Delete nothing the entry needs; commit everything with git identity already configured; working tree clean at the end.

Take your time. This is the flagship entry — depth and correctness beat speed. Verify every claim by running things.
