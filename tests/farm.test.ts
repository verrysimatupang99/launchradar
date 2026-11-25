import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildFarmPlan } from '../lib/farm.ts';
import { buildRadar } from '../lib/model.ts';

test('buildFarmPlan emits concrete mechanism-aware steps and a netted verdict', () => {
  const snapshot = JSON.parse(readFileSync(`${process.env.HOME}/bounties/token-radar-01/token-radar-01-kit/input/snapshot.json`, 'utf8'));
  const radar = buildRadar(snapshot);
  const row = radar.rows.find((r) => r.category === 'Lending')!;
  const plan = buildFarmPlan(row, radar.rows, radar.fit);
  assert.ok(plan.steps.length >= 6 && plan.steps.length <= 12);
  assert.ok(plan.steps.every((step) => step.trim().length >= 20 && step.trim().length <= 600));
  assert.ok(plan.steps.some((step) => /Cost:/.test(step) && /Time:/.test(step)));
  assert.match(plan.steps.at(-1)!, /ECONOMIC VERDICT/);
  assert.match(plan.steps.at(-1)!, /assumptions/i);
  assert.ok(['farm', 'farm small', 'marginal', 'skip'].includes(plan.verdict));
  assert.ok(Number.isFinite(plan.netUsd));
});
