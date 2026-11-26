[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/verrysimatupang99/launchradar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/verrysimatupang99/launchradar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=token-radar-01)

# Launch Radar

A deterministic pre-token launch radar for the sealed DefiLlama snapshot in make.fun `token-radar-01`. `main.ts` reads the snapshot, accounts for every one of the 758 protocols in an integrity ledger, fits a valuation curve from the snapshot's own traded comparables, ranks 198 rankable pre-token protocols, nets farm economics, renders a static analyst dashboard, validates the output contract, captures four tuned evidence screenshots, and packages the dossier with the vendored `buildDossier` byte-for-byte.

## Model in short

- `classifySnapshotProtocols` separates priced comparables, live-token records, structural exclusions, and ranked pre-token rows. No protocol name is hardcoded.
- `fitValuationCurve` fits `log(mcap) = intercept + beta * log(TVL)` across 128 live-token comparables using ordinary least squares implemented in plain TypeScript; Huber reweighting is fitted and recorded as the robust comparison.
- `shrinkCategoryOffsets` applies category median residuals shrunk by exactly `n/(n+8)` when at least three priced peers exist.
- `selectTermsByLeaveOneOut` evaluates growth, age, chain-count, Ethereum-presence, and log-TVL-curvature overlays. The current guarded LOO selection keeps growth, age, and curvature; rejected and non-selected candidates remain visible on the dashboard.
- `validateValuationModel` reports leave-one-out, repeated seeded 5-fold, and walk-forward medAE, RMSE, factor miss, Spearman rank correlation, within-2x, and within-5x rates against flat training-median baselines, plus worst-decile and worst-miss limits.
- `buildFarmPlan` produces mechanism-aware steps with capital, chain-specific gas, weekly time, opportunity cost, gross airdrop slice, probability-weighted context, net result, and one of `farm`, `farm small`, `marginal`, or `skip`.

## Run

```sh
node main.ts --input /path/to/snapshot.json --output out
```

Production judges run it without development flags; then it reads `/input/snapshot.json` and writes `/output`. The implementation uses Node 22 standard-library modules only, performs no network access, uses no randomness, and has no wall-clock-dependent output. Running it twice on the same input produces byte-identical output trees.

Regenerate the four real browser captures after building:

```sh
node tools/shoot.mjs out screenshots
```

Validate the packed output explicitly:

```sh
node tools/validate.mjs out /path/to/snapshot.json
```

## Screenshots

![Dense ranked pre-token board with validation evidence](screenshots/1-board.jpg)

![Detail view with substituted valuation equation and netted farm plan](screenshots/2-detail.jpg)

![Filtered watchlist/Ethereum state with live-token separation control](screenshots/3-filtered.jpg)

![Model card, validation limits, rank uncertainty, and farm economics](screenshots/4-method.jpg)

## Output contract

`main.ts` writes `board.json`, `data.js`, `dashboard/`, `screenshots/`, and `dossier.json`. `board.json` contains exactly 198 rows: every watchlist slug plus additional early pre-token rows. Ranks are exactly `1..198`, implied values are positive integers and non-increasing by rank, and each row carries eight concrete farm steps. `dashboard/methodology.md` is generated into the dossier-visible dashboard tree so the numerical validation evidence travels with the source text.
