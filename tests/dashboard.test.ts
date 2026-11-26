import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('dashboard/app.js', 'utf8');
const css = readFileSync('dashboard/app.css', 'utf8');

test('dashboard source presents the required evidence surfaces and removes the fabricated confidence meter', () => {
  for (const text of ['THE MODEL', 'VALIDATION', 'LEDGER', 'TOP FARM', 'factor miss', 'Spearman', 'rank range', 'PLAN ECONOMICS', 'break-even', 'pure pro-rata', 'MODEL CARD', 'PROTOCOL ACCOUNTING', 'IF LAUNCHED', 'IMPLIED EV', 'ODDS MODEL', 'Brier', 'range honesty', 'checksum', 'data-vchip']) {
    assert.ok(app.includes(text), `missing dashboard evidence text: ${text}`);
  }
  assert.equal(app.includes('class="conf"'), false, 'fabricated confidence meter is still present');
  assert.ok(css.includes('.topfarm'), 'missing TOP FARM styling');
});

test('dashboard source remains self-contained with no network specifier', () => {
  for (const file of ['dashboard/index.html', 'dashboard/app.css', 'dashboard/app.js']) {
    const source = readFileSync(file, 'utf8');
    assert.equal(/https?:\/\//i.test(source), false, `${file} contains a network URL`);
  }
});
