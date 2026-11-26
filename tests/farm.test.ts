import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildFarmPlan } from '../lib/farm.ts';
import { buildRadar } from '../lib/model.ts';

function fixture() {
  const snapshot = JSON.parse(readFileSync(`${process.env.HOME}/bounties/token-radar-01/token-radar-01-kit/input/snapshot.json`, 'utf8'));
  const radar = buildRadar(snapshot);
  return { radar, row: radar.rows.find((r) => r.category === 'Lending')! };
}

test('buildFarmPlan emits concrete mechanism-aware steps and a netted verdict', () => {
  const { radar, row } = fixture();
  const plan = buildFarmPlan(row, radar.rows, radar.fit);
  assert.ok(plan.steps.length >= 6 && plan.steps.length <= 12);
  assert.ok(plan.steps.every((step) => step.trim().length >= 20 && step.trim().length <= 600));
  assert.ok(plan.steps.some((step) => /Cost:/.test(step) && /Time:/.test(step)));
  assert.match(plan.steps.at(-1)!, /ECONOMIC VERDICT/);
  assert.match(plan.steps.at(-1)!, /assumptions/i);
  assert.ok(['farm', 'farm small', 'marginal', 'skip'].includes(plan.verdict));
  assert.ok(Number.isFinite(plan.netUsd));
});

test('farm economics expose a complete cost, time, break-even, probability, and pro-rata breakdown', () => {
  const { radar, row } = fixture();
  const plan = buildFarmPlan(row, radar.rows, radar.fit);
  assert.ok(Math.abs(plan.totalCostUsd - (plan.setupCostUsd + plan.gasCostUsd + plan.opportunityCostUsd)) < 1e-9);
  assert.ok(Math.abs(plan.netUsd - (plan.expectedSliceUsd - plan.totalCostUsd)) < 1e-9);
  assert.ok(plan.modeledHours > 0);
  assert.ok(Math.abs(plan.netPerHourUsd - plan.netUsd / plan.modeledHours) < 1e-9);
  assert.ok(Math.abs(plan.breakEvenShare - plan.totalCostUsd / plan.expectedSliceUsd) < 1e-9);
  assert.ok(plan.pureProRataUsd <= plan.expectedSliceUsd + 1e-9);
  assert.ok(plan.probabilityWeightedSliceUsd <= plan.expectedSliceUsd + 1e-9);
  assert.ok(plan.timing.setupMinutes > 0);
  assert.ok(plan.timing.weeklyMinutes > 0);
  assert.ok(plan.timing.weeklySessions >= 1);
  assert.match(plan.scenario, /6%.*12%.*\$50M/);
  assert.equal(plan.probabilityWeightedSliceUsd, plan.expectedSliceUsd);
  assert.ok(plan.valueIfLaunchedSliceUsd > plan.expectedSliceUsd, 'conditional upside should exceed EV-weighted slice when odds are below one');
  assert.ok(plan.assumptions.activityWeight > 1);
  assert.ok(plan.assumptions.contestedTvlUsd <= 50_000_000);
  assert.match(plan.steps.at(-1)!, /net\/h/i);
  assert.match(plan.steps.at(-1)!, /break-even/i);
  assert.match(plan.steps.at(-1)!, /pro-rata/i);
  assert.match(plan.steps.at(-1)!, /EV-weighted/i);
});
