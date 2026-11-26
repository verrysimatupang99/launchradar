import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ageDays,
  boardChecksum,
  buildBoardSelfCheck,
  buildRadar,
  classifyProtocol,
  classifySnapshotProtocols,
  huberReweightedRegression,
  ordinaryLeastSquares,
  shrinkCategoryOffsets,
  validationMetrics,
  type SnapshotProtocol,
} from '../lib/model.ts';

function protocol(patch: Partial<SnapshotProtocol>): SnapshotProtocol {
  return {
    slug: 'x',
    name: 'Project 0',
    category: 'Lending',
    chains: ['Ethereum'],
    tvl_usd: 10_000_000,
    change_7d: 1,
    mcap_usd: null,
    listed_at: '2025-01-01',
    gecko_id: null,
    symbol: null,
    ...patch,
  };
}

function snapshot() {
  return JSON.parse(readFileSync(`${process.env.HOME}/bounties/token-radar-01/token-radar-01-kit/input/snapshot.json`, 'utf8'));
}

test('classifyProtocol uses the exact canonical-version suffix and keeps Project 0 rankable', () => {
  assert.equal(classifyProtocol(protocol({})).kind, 'rankable');
  assert.equal(classifyProtocol(protocol({ name: 'Project V2' })).reason, 'canonical-version');
  assert.equal(classifyProtocol(protocol({ name: 'Project v2.1' })).reason, 'canonical-version');
  assert.equal(classifyProtocol(protocol({ name: 'Project 2.0' })).reason, 'canonical-version');
  assert.equal(classifyProtocol(protocol({ name: 'Project 0' })).kind, 'rankable');
});

test('classifyProtocol separates priced comparables, unpriced live tokens, and excluded pre-token rows', () => {
  assert.equal(classifyProtocol(protocol({ gecko_id: 'token', mcap_usd: 1000 })).kind, 'priced-comparable');
  assert.equal(classifyProtocol(protocol({ symbol: 'TKN', mcap_usd: null })).kind, 'excluded');
  assert.equal(classifyProtocol(protocol({ category: 'CEX' })).reason, 'cex');
  assert.equal(classifyProtocol(protocol({ name: 'Binance Alpha' })).reason, 'exchange-prefix');
  assert.equal(classifyProtocol(protocol({ name: 'Alpha Staked Asset' })).reason, 'wrapped-staked-word');
});

test('ordinaryLeastSquares recovers an exact line', () => {
  const x = [[1, 0], [1, 1], [1, 2], [1, 3]];
  const y = [3, 5, 7, 9];
  const beta = ordinaryLeastSquares(x, y);
  assert.ok(Math.abs(beta[0]! - 3) < 1e-9);
  assert.ok(Math.abs(beta[1]! - 2) < 1e-9);
});

test('huberReweightedRegression resists one large outlier better than plain OLS', () => {
  const x = [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]];
  const y = [1, 3, 5, 7, 30];
  const plain = ordinaryLeastSquares(x, y);
  const robust = huberReweightedRegression(x, y).coefficients;
  assert.ok(Math.abs(robust[1]! - 2) < Math.abs(plain[1]! - 2), `robust slope ${robust[1]} should beat plain ${plain[1]}`);
});

test('shrinkCategoryOffsets applies median residual times n/(n+8) only with three priced peers', () => {
  const rows = [
    { category: 'A', residual: 1 },
    { category: 'A', residual: 2 },
    { category: 'A', residual: 3 },
    { category: 'B', residual: 10 },
  ];
  const offsets = shrinkCategoryOffsets(rows);
  assert.ok(Math.abs(offsets.get('A')!.offset - 2 * 3 / 11) < 1e-12);
  assert.equal(offsets.has('B'), false);
});

test('validationMetrics reports factor miss, log error, hit rates, and Spearman rank correlation', () => {
  const metrics = validationMetrics([
    { actual: 100, predicted: 100 },
    { actual: 100, predicted: 200 },
    { actual: 200, predicted: 100 },
  ]);
  assert.equal(metrics.count, 3);
  assert.equal(metrics.within2x, 1);
  assert.equal(metrics.within5x, 1);
  assert.ok(Math.abs(metrics.factorMiss - Math.cbrt(4)) < 1e-12);
  assert.ok(metrics.medaeUsd > 0);
  assert.ok(metrics.rmseLog10 > 0);
  assert.ok(metrics.spearman >= -1 && metrics.spearman <= 1);

  const ordered = validationMetrics([
    { actual: 10, predicted: 9 },
    { actual: 20, predicted: 19 },
    { actual: 30, predicted: 40 },
  ]);
  assert.ok(Math.abs(ordered.spearman - 1) < 1e-12);
  const reversed = validationMetrics([
    { actual: 10, predicted: 40 },
    { actual: 20, predicted: 19 },
    { actual: 30, predicted: 9 },
  ]);
  assert.ok(Math.abs(reversed.spearman + 1) < 1e-12);
});

test('ageDays is deterministic calendar arithmetic', () => {
  assert.equal(ageDays('2026-11-14', '2026-11-01'), 13);
  assert.equal(ageDays('2026-11-14', null), null);
});

test('buildRadar fits the real snapshot, accounts for every protocol, and preserves board invariants', () => {
  const radar = buildRadar(snapshot());
  const ledgerTotal = Object.values(radar.ledger.counts).reduce((a, b) => a + b, 0);
  assert.equal(ledgerTotal, 758);
  assert.equal(radar.ledger.counts['priced-comparable'], 128);
  assert.equal(radar.rows.length >= 100, true);
  const slugs = new Set(radar.rows.map((row) => row.slug));
  assert.deepEqual(radar.watchlist.filter((slug) => !slugs.has(slug)), []);
  for (let i = 1; i < radar.rows.length; i++) {
    assert.ok(radar.rows[i]!.implied_value_usd <= radar.rows[i - 1]!.implied_value_usd);
  }
  assert.equal(radar.rows[0]!.rank, 1);
  assert.ok(radar.fit.selection.trials.length >= 8);
  assert.ok(radar.validation.loo.model.within2x >= 0 && radar.validation.loo.model.within2x <= 1);
  assert.ok(radar.fit.coefficients.length >= 2);
});

test('term selection reports the new structural candidates as honest guarded ablations', () => {
  const radar = buildRadar(snapshot());
  const labels = radar.fit.selection.trials.map((trial) => trial.label);
  for (const label of ['size + chains', 'size + ethereum', 'size + curvature']) {
    assert.ok(labels.includes(label), `missing ablation row ${label}`);
  }
  for (const trial of radar.fit.selection.trials) {
    assert.ok(['base', 'kept', 'rejected', 'not-selected'].includes(trial.decision));
    assert.ok(Number.isFinite(trial.medaeLog10));
    assert.ok(Number.isFinite(trial.rmseLog10));
  }
});

test('validation suite carries factor miss, Spearman, and measured worst-decile limits', () => {
  const radar = buildRadar(snapshot());
  for (const metrics of [radar.validation.loo.model, radar.validation.loo.baseline]) {
    assert.ok(metrics.factorMiss >= 1, `factorMiss ${metrics.factorMiss}`);
    assert.ok(metrics.spearman >= -1 && metrics.spearman <= 1);
  }
  assert.equal(radar.validation.loo.baseline.spearman, 0, 'constant-per-fold baseline is reported as no rank skill');
  assert.ok(radar.validation.limits.worstDecile.count >= 8);
  assert.ok(radar.validation.limits.worstDecile.factorMiss >= 1);
  assert.match(radar.validation.limits.worstDecile.label, /\$/);
  assert.ok(radar.validation.limits.worstMisses.length >= 3);
  assert.ok(radar.validation.limits.worstMisses[0]!.factorMiss >= radar.validation.limits.worstMisses.at(-1)!.factorMiss);
});

test('rank bootstrap intervals are deterministic, ordered, and within the board', () => {
  const input = snapshot();
  const a = buildRadar(input);
  const b = buildRadar(input);
  assert.equal(a.rows.length, b.rows.length);
  for (let i = 0; i < a.rows.length; i++) {
    const row = a.rows[i]!;
    assert.equal(row.rank_p05, b.rows[i]!.rank_p05);
    assert.equal(row.rank_p95, b.rows[i]!.rank_p95);
    assert.ok(Number.isInteger(row.rank_p05));
    assert.ok(Number.isInteger(row.rank_p95));
    assert.ok(row.rank_p05 >= 1 && row.rank_p05 <= a.rows.length);
    assert.ok(row.rank_p95 >= 1 && row.rank_p95 <= a.rows.length);
    assert.ok(row.rank_p05 <= row.rank_p95);
  }
});

test('each row surfaces coherent recorded-token odds aliases and shrunk age evidence', () => {
  const radar = buildRadar(snapshot());
  for (const row of radar.rows) {
    assert.equal(row.odds, row.launch_odds);
    assert.equal(row.token_record_share, row.launch_odds);
    assert.ok(row.launch_odds !== null && row.launch_odds >= 0 && row.launch_odds <= 1);
  }
  for (const band of radar.launchOdds.bands) {
    assert.ok(Math.abs(band.smoothedShare - radar.launchOdds.pooledShare) <= Math.abs(band.share - radar.launchOdds.pooledShare) + 1e-12);
  }
});

test('classifySnapshotProtocols never excludes Project 0 through the version rule', () => {
  const rows = [protocol({ slug: 'project-0', name: 'Project 0' })];
  const ledger = classifySnapshotProtocols({ as_of: '2026-11-14', source: 'test', floor_usd: 1, protocols: rows, watchlist: [] });
  assert.equal(ledger.rankable.length, 1);
});

test('board implied value is exactly probability-weighted EV and rank follows EV', () => {
  const radar = buildRadar(snapshot());
  let previous = Infinity;
  for (const row of radar.rows) {
    assert.ok(Number.isSafeInteger(row.value_if_launched_usd) && row.value_if_launched_usd > 0);
    assert.ok(row.launch_odds !== null && row.launch_odds > 0 && row.launch_odds <= 1);
    assert.equal(row.implied_value_usd, Math.max(1, Math.round(row.value_if_launched_usd * row.launch_odds)));
    assert.equal(row.probability_weighted_ev_usd, row.implied_value_usd);
    assert.ok(row.implied_value_usd < row.value_if_launched_usd, `${row.slug} EV should differ from conditional value`);
    assert.ok(row.implied_value_usd <= previous, `EV rises at ${row.slug}`);
    previous = row.implied_value_usd;
    assert.ok(row.value_p10_usd <= row.value_p25_usd);
    assert.ok(row.value_p25_usd <= row.value_p75_usd);
    assert.ok(row.value_p75_usd <= row.value_p90_usd);
  }
});

test('odds model carries a gated Brier evidence ladder over base, age, category, size, and growth', () => {
  const radar = buildRadar(snapshot());
  const odds = radar.launchOdds;
  assert.deepEqual(odds.trials.map((trial) => trial.label), ['base rate', 'base + age', 'base + age + category', 'base + age + category + size', 'base + age + category + size + growth']);
  assert.equal(odds.trials[0]!.decision, 'base');
  assert.ok(odds.kept.includes('age'));
  assert.deepEqual(odds.terms, odds.kept);
  for (const trial of odds.trials) {
    assert.ok(Number.isFinite(trial.looBrier));
    assert.ok(Number.isFinite(trial.walkForwardBrier));
    assert.ok(['base', 'kept', 'rejected', 'not-selected'].includes(trial.decision));
  }
  assert.ok(odds.validation.loo.modelBrier < odds.validation.loo.baseBrier);
  assert.ok(odds.validation.walkForward.modelBrier < odds.validation.walkForward.baseBrier);
});

test('range honesty reports measured P25-P75 and P10-P90 coverage on held-out rows', () => {
  const radar = buildRadar(snapshot());
  const honesty = radar.validation.rangeHonesty;
  assert.equal(honesty.stated.interquartile, 0.5);
  assert.equal(honesty.stated.outer, 0.8);
  assert.equal(honesty.loo.count, radar.fit.comparablesCount);
  assert.ok(honesty.loo.insideP25P75 > 0.4 && honesty.loo.insideP25P75 < 0.6, `P25-P75 share ${honesty.loo.insideP25P75}`);
  assert.ok(honesty.loo.insideP10P90 > 0.7 && honesty.loo.insideP10P90 < 0.9, `P10-P90 share ${honesty.loo.insideP10P90}`);
  assert.ok(honesty.walkForward.count > 0);
  assert.ok(honesty.walkForward.insideP25P75 >= 0 && honesty.walkForward.insideP25P75 <= 1);
  assert.match(honesty.calibration, /out-of-fold residuals/);
});

test('board self-check metadata is deterministic and the protocol accounting partitions the snapshot', () => {
  const input = snapshot();
  const radar = buildRadar(input);
  const checksum = boardChecksum(radar.rows);
  assert.match(checksum, /^[0-9a-f]{8}$/);
  const altered = radar.rows.map((row, index) => index === 0 ? { ...row, implied_value_usd: row.implied_value_usd + 1 } : row);
  assert.notEqual(boardChecksum(altered), checksum);
  const check = buildBoardSelfCheck(radar.rows, input, radar.ledger);
  assert.equal(check.impliedValueSumUsd, radar.rows.reduce((sum, row) => sum + row.implied_value_usd, 0));
  assert.equal(check.checksum, checksum);
  assert.equal(check.rowCount, radar.rows.length);
  assert.equal(check.watchlistCovered, input.watchlist.length);
  assert.equal(check.watchlistTotal, input.watchlist.length);
  assert.equal(check.accounting.total, input.protocols.length);
  assert.equal(check.accounting.groups.reduce((sum, group) => sum + group.count, 0), input.protocols.length);
  for (const key of ['ranked-watchlist', 'ranked-early', 'ranked-off-list', 'priced-comparable', 'token-no-usable-cap', 'excluded-structural']) {
    assert.ok(check.accounting.groups.some((group) => group.key === key), `missing accounting group ${key}`);
  }
});
