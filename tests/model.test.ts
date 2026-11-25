import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ageDays,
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

test('validationMetrics reports dollar error, log error, and within-multiplier rates', () => {
  const metrics = validationMetrics([
    { actual: 100, predicted: 150 },
    { actual: 100, predicted: 190 },
    { actual: 100, predicted: 400 },
  ]);
  assert.equal(metrics.count, 3);
  assert.equal(metrics.within2x, 2 / 3);
  assert.equal(metrics.within5x, 1);
  assert.ok(metrics.medaeUsd > 0);
  assert.ok(metrics.rmseLog10 > 0);
});

test('ageDays is deterministic calendar arithmetic', () => {
  assert.equal(ageDays('2026-11-14', '2026-11-01'), 13);
  assert.equal(ageDays('2026-11-14', null), null);
});

test('buildRadar fits the real snapshot, accounts for every protocol, and preserves board invariants', () => {
  const snapshot = JSON.parse(readFileSync(`${process.env.HOME}/bounties/token-radar-01/token-radar-01-kit/input/snapshot.json`, 'utf8'));
  const radar = buildRadar(snapshot);
  const ledgerTotal = Object.values(radar.ledger.counts).reduce((a, b) => a + b, 0);
  assert.equal(ledgerTotal, snapshot.protocols.length);
  assert.equal(radar.ledger.counts['priced-comparable'], 128);
  assert.equal(radar.rows.length >= 100, true);
  const slugs = new Set(radar.rows.map((row) => row.slug));
  assert.deepEqual(snapshot.watchlist.filter((slug) => !slugs.has(slug)), []);
  for (let i = 1; i < radar.rows.length; i++) {
    assert.ok(radar.rows[i]!.implied_value_usd <= radar.rows[i - 1]!.implied_value_usd);
  }
  assert.equal(radar.rows[0]!.rank, 1);
  assert.ok(radar.fit.selection.trials.length >= 4);
  assert.ok(radar.validation.loo.model.within2x >= 0 && radar.validation.loo.model.within2x <= 1);
  assert.ok(radar.fit.coefficients.length >= 2);
});

test('classifySnapshotProtocols never excludes Project 0 through the version rule', () => {
  const rows = [protocol({ slug: 'project-0', name: 'Project 0' })];
  const ledger = classifySnapshotProtocols({ as_of: '2026-11-14', source: 'test', floor_usd: 1, protocols: rows, watchlist: [] });
  assert.equal(ledger.rankable.length, 1);
});
