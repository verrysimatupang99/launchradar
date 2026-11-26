export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export type ClassificationKind = 'priced-comparable' | 'rankable' | 'excluded';
export type CandidateTerm = 'growth' | 'age' | 'chains' | 'ethereum' | 'curvature';
export type RegressionMethod = 'ols' | 'huber';

export interface ProtocolClassification {
  protocol: SnapshotProtocol;
  kind: ClassificationKind;
  reason: string | null;
  reasons: string[];
  liveToken: boolean;
}

export interface IntegrityLedger {
  counts: Record<string, number>;
  entries: ProtocolClassification[];
  pricedComparables: SnapshotProtocol[];
  rankable: SnapshotProtocol[];
  live: SnapshotProtocol[];
  excluded: ProtocolClassification[];
}

export interface TrainingExample {
  protocol: SnapshotProtocol;
  category: string;
  x: number;
  y: number;
  actualUsd: number;
}

export interface CategoryOffset {
  category: string;
  n: number;
  medianResidual: number;
  shrinkage: number;
  offset: number;
}

export interface PipelineFit {
  coefficients: number[];
  terms: CandidateTerm[];
  method: RegressionMethod;
  medianAgeDays: number;
  medianLogTvl: number;
  scaleLogTvl: number;
  categoryOffsets: Map<string, CategoryOffset>;
  capUsd: number;
}

export interface SelectionTrial {
  terms: CandidateTerm[];
  label: string;
  medaeLog10: number;
  rmseLog10: number;
  within2x: number;
  decision: 'base' | 'kept' | 'rejected' | 'not-selected';
  note: string;
}

export interface TermSelection {
  method: RegressionMethod;
  methodComparison: { olsMedaeLog10: number; huberMedaeLog10: number; chosen: RegressionMethod };
  terms: CandidateTerm[];
  kept: CandidateTerm[];
  rejected: CandidateTerm[];
  trials: SelectionTrial[];
  criterion: string;
}

export interface FittedCurve extends PipelineFit {
  intercept: number;
  sizeCoefficient: number;
  growthCoefficient: number;
  ageCoefficient: number;
  chainsCoefficient: number;
  ethereumCoefficient: number;
  curvatureCoefficient: number;
  comparablesCount: number;
  selection: TermSelection;
  residualBand: { p25: number; p75: number; median: number };
  outOfFoldResiduals: number[];
  categoryOffsetList: CategoryOffset[];
  comparables: ComparablePoint[];
}

export interface ComparablePoint {
  slug: string;
  name: string;
  category: string;
  tvl_usd: number;
  mcap_usd: number;
  logTvl: number;
  logMcap: number;
  residual: number;
}

export interface ValidationMetrics {
  count: number;
  medaeUsd: number;
  rmseUsd: number;
  medaeLog10: number;
  rmseLog10: number;
  factorMiss: number;
  spearman: number;
  within2x: number;
  within5x: number;
}

export interface ValidationPair {
  actual: number;
  predicted: number;
  slug?: string;
  name?: string;
  category?: string;
  tvlUsd?: number;
}

export interface ValidationMiss {
  slug: string;
  name: string;
  category: string;
  actualUsd: number;
  predictedUsd: number;
  factorMiss: number;
  direction: 'over' | 'under';
}

export interface ValidationDecile {
  decile: number;
  count: number;
  minTvlUsd: number;
  maxTvlUsd: number;
  factorMiss: number;
  label: string;
}

export interface ValidationLimits {
  deciles: ValidationDecile[];
  worstDecile: ValidationDecile;
  worstMisses: ValidationMiss[];
}

export interface ValidationSuite {
  loo: { model: ValidationMetrics; baseline: ValidationMetrics };
  repeated5fold: { model: ValidationMetrics; baseline: ValidationMetrics; repetitions: number; folds: number; seeds: number[] };
  walkForward: { model: ValidationMetrics; baseline: ValidationMetrics; windows: number; datedCount: number; omittedNoDate: number };
  limits: ValidationLimits;
  baseline: string;
  units: string;
}

export interface LaunchOddsBand {
  label: string;
  minDays: number;
  maxDays: number | null;
  total: number;
  live: number;
  share: number;
  smoothedShare: number;
}

export interface LaunchOddsModel {
  bands: LaunchOddsBand[];
  pooledShare: number;
  universe: number;
  datedUniverse: number;
  caveat: string;
}

export interface ScoredRadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  status: 'watchlist' | 'early';
  implied_value_usd: number;
  value_p25_usd: number;
  value_p75_usd: number;
  token_record_share: number | null;
  odds: number | null;
  probability_weighted_ev_usd: number | null;
  rank_p05: number;
  rank_p95: number;
  valuation: {
    intercept: number;
    sizeCoefficient: number;
    growthCoefficient: number;
    ageCoefficient: number;
    chainsCoefficient: number;
    ethereumCoefficient: number;
    curvatureCoefficient: number;
    categoryOffset: number;
    categoryPeerCount: number;
    logTvl: number;
    growthInput: number;
    ageInput: number;
    chainsInput: number;
    ethereumInput: number;
    curvatureInput: number;
    predictedLogMcap: number;
    uncappedValueUsd: number;
    capUsd: number;
    capped: boolean;
  };
  categoryPeers: ComparablePoint[];
}

export interface LiveTokenRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  gecko_id: string | null;
  symbol: string | null;
  priced: boolean;
}

export interface RadarResult {
  as_of: string;
  source: string;
  floor_usd: number;
  rows: ScoredRadarRow[];
  liveRows: LiveTokenRow[];
  fit: FittedCurve;
  validation: ValidationSuite;
  ledger: IntegrityLedger;
  launchOdds: LaunchOddsModel;
  watchlist: string[];
}

const DAY_MS = 86_400_000;
const VERSION_SUFFIX = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_STAKED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
const DERIVATIVE_PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);
const REPEATED_CV_SEEDS = [11, 29, 47, 71, 97];
const ODDS_PRIOR_STRENGTH = 12;
const RANK_BOOTSTRAP_DRAWS = 400;
const RANK_BOOTSTRAP_SEED = 0xC0FFEE;

// Bounded pre-token overlays, deliberately small so they tilt ranks without overwhelming the fitted size curve.
// Positive growth is a momentum premium; the negative age coefficient is a freshness premium observed out-of-fold.
// The three structural candidates are fixed hypotheses too: validation may reject them, but their sign and scale
// are never tuned per protocol or hidden inside the fitted size slope.
const GROWTH_TILT_COEFFICIENT = 0.25;
const AGE_DECAY_COEFFICIENT = -0.05;
const CHAIN_REACH_COEFFICIENT = 0.04;
const ETHEREUM_PRESENCE_COEFFICIENT = 0.04;
const SIZE_CURVATURE_COEFFICIENT = -0.04;

export function parseSnapshot(text: string): Snapshot {
  const raw = JSON.parse(text) as Snapshot;
  if (!raw || typeof raw !== 'object') throw new Error('snapshot is not an object');
  if (!Array.isArray(raw.protocols) || !Array.isArray(raw.watchlist)) throw new Error('snapshot lacks protocols or watchlist');
  return raw;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (!listedAt) return null;
  const start = Date.parse(`${listedAt}T00:00:00Z`);
  const end = Date.parse(`${asOf}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.max(0, Math.floor((end - start) / DAY_MS));
}

export function isLiveToken(p: SnapshotProtocol): boolean {
  return Boolean(p.gecko_id || p.symbol);
}

export function isPricedComparable(p: SnapshotProtocol): boolean {
  return isLiveToken(p) && typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) && p.mcap_usd > 0;
}

function rankingExclusionReasons(p: SnapshotProtocol): string[] {
  const reasons: string[] = [];
  if (p.category === 'CEX') reasons.push('cex');
  if (p.category !== null && DERIVATIVE_PRODUCT_CATEGORIES.has(p.category)) reasons.push('derivative-category');
  if (VERSION_SUFFIX.test(p.name)) reasons.push('canonical-version');
  if (WRAPPED_STAKED_WORD.test(p.name)) reasons.push('wrapped-staked-word');
  if (EXCHANGE_PREFIX.test(p.name)) reasons.push('exchange-prefix');
  return reasons;
}

export function classifyProtocol(p: SnapshotProtocol): ProtocolClassification {
  const liveToken = isLiveToken(p);
  if (isPricedComparable(p)) {
    return { protocol: p, kind: 'priced-comparable', reason: 'priced-comparable', reasons: ['priced-comparable'], liveToken };
  }
  if (liveToken) {
    return { protocol: p, kind: 'excluded', reason: 'live-unpriced-token', reasons: ['live-unpriced-token'], liveToken };
  }
  const reasons = rankingExclusionReasons(p);
  if (reasons.length > 0) return { protocol: p, kind: 'excluded', reason: reasons[0]!, reasons, liveToken };
  return { protocol: p, kind: 'rankable', reason: null, reasons: [], liveToken };
}

export function classifySnapshotProtocols(snapshot: Snapshot): IntegrityLedger {
  const entries = snapshot.protocols.map(classifyProtocol);
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    const key = entry.kind === 'rankable' ? 'ranked-row' : entry.reason ?? 'excluded';
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return {
    counts,
    entries,
    pricedComparables: entries.filter((e) => e.kind === 'priced-comparable').map((e) => e.protocol),
    rankable: entries.filter((e) => e.kind === 'rankable').map((e) => e.protocol),
    live: entries.filter((e) => e.liveToken).map((e) => e.protocol),
    excluded: entries.filter((e) => e.kind === 'excluded'),
  };
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const mix = pos - lo;
  return sorted[lo]! * (1 - mix) + sorted[hi]! * mix;
}

function cloneMatrix(a: number[][]): number[][] {
  return a.map((row) => row.slice());
}

export function invertMatrix(matrix: number[][]): number[][] {
  const n = matrix.length;
  const a = cloneMatrix(matrix);
  const inv = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(a[row]![col]!) > Math.abs(a[pivot]![col]!)) pivot = row;
    if (Math.abs(a[pivot]![col]!) < 1e-13) throw new Error('singular regression matrix');
    if (pivot !== col) {
      [a[col], a[pivot]] = [a[pivot]!, a[col]!];
      [inv[col], inv[pivot]] = [inv[pivot]!, inv[col]!];
    }
    const divisor = a[col]![col]!;
    for (let j = 0; j < n; j++) {
      a[col]![j]! /= divisor;
      inv[col]![j]! /= divisor;
    }
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row]![col]!;
      if (factor === 0) continue;
      for (let j = 0; j < n; j++) {
        a[row]![j]! -= factor * a[col]![j]!;
        inv[row]![j]! -= factor * inv[col]![j]!;
      }
    }
  }
  return inv;
}

export function ordinaryLeastSquares(x: number[][], y: number[], weights?: number[]): number[] {
  if (x.length === 0 || x.length !== y.length) throw new Error('OLS input length mismatch');
  const p = x[0]!.length;
  const xtx = Array.from({ length: p }, () => Array(p).fill(0));
  const xty = Array(p).fill(0);
  for (let i = 0; i < x.length; i++) {
    const w = weights?.[i] ?? 1;
    for (let a = 0; a < p; a++) {
      xty[a] += w * x[i]![a]! * y[i]!;
      for (let b = 0; b < p; b++) xtx[a]![b] += w * x[i]![a]! * x[i]![b]!;
    }
  }
  for (let a = 0; a < p; a++) xtx[a]![a] += 1e-12;
  const inverse = invertMatrix(xtx);
  return inverse.map((row) => row.reduce((sum, value, index) => sum + value * xty[index]!, 0));
}

export function huberReweightedRegression(x: number[][], y: number[]): { coefficients: number[]; weights: number[]; iterations: number; scale: number } {
  let beta = ordinaryLeastSquares(x, y);
  let weights = x.map(() => 1);
  let scale = 0;
  let iterations = 0;
  for (; iterations < 30; iterations++) {
    const residuals = y.map((actual, i) => actual - x[i]!.reduce((sum, value, j) => sum + value * beta[j]!, 0));
    const center = median(residuals);
    const deviations = residuals.map((r) => Math.abs(r - center));
    scale = 1.4826 * median(deviations);
    if (!Number.isFinite(scale) || scale < 1e-9) scale = Math.max(1e-9, deviations.reduce((a, b) => a + b, 0) / Math.max(1, deviations.length));
    const cutoff = 1.345 * scale;
    weights = residuals.map((r) => {
      const magnitude = Math.abs(r - center);
      return magnitude <= cutoff ? 1 : cutoff / magnitude;
    });
    const next = ordinaryLeastSquares(x, y, weights);
    const movement = Math.max(...next.map((value, i) => Math.abs(value - beta[i]!)));
    beta = next;
    if (movement < 1e-10) break;
  }
  return { coefficients: beta, weights, iterations: iterations + 1, scale };
}

function dot(a: number[], b: number[]): number {
  return a.reduce((sum, value, index) => sum + value * b[index]!, 0);
}

export function shrinkCategoryOffsets(rows: Array<{ category: string | null; residual: number }>): Map<string, CategoryOffset> {
  const groups = new Map<string, number[]>();
  for (const row of rows) {
    const category = row.category ?? 'Uncategorized';
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category)!.push(row.residual);
  }
  const offsets = new Map<string, CategoryOffset>();
  for (const [category, residuals] of groups) {
    const n = residuals.length;
    if (n < 3) continue;
    const medianResidual = median(residuals);
    const shrinkage = n / (n + 8);
    offsets.set(category, { category, n, medianResidual, shrinkage, offset: medianResidual * shrinkage });
  }
  return offsets;
}

export function trainingExamples(comparables: SnapshotProtocol[]): TrainingExample[] {
  return comparables.map((protocol) => ({
    protocol,
    category: protocol.category ?? 'Uncategorized',
    x: Math.log(protocol.tvl_usd),
    y: Math.log(protocol.mcap_usd!),
    actualUsd: protocol.mcap_usd!,
  }));
}

export function medianKnownAge(protocols: SnapshotProtocol[], asOf: string): number {
  const ages = protocols.map((p) => ageDays(asOf, p.listed_at)).filter((age): age is number => age !== null);
  return median(ages.length ? ages : [365]);
}

function growthInput(p: SnapshotProtocol): number {
  const growth = p.change_7d ?? 0;
  return Math.max(-0.5, Math.min(0.5, growth / 100));
}

function ageInput(p: SnapshotProtocol, asOf: string, medianAgeDays: number): number {
  const age = ageDays(asOf, p.listed_at) ?? medianAgeDays;
  return Math.log1p(Math.max(0, age)) / Math.log1p(3650);
}

function chainCountInput(p: SnapshotProtocol): number {
  return Math.log1p(Math.min(32, Math.max(0, p.chains.length))) / Math.log1p(32);
}

function ethereumInput(p: SnapshotProtocol): number {
  return p.chains.some((chain) => chain.toLowerCase() === 'ethereum') ? 1 : 0;
}

function curvatureInput(p: SnapshotProtocol, medianLogTvl: number, scaleLogTvl: number): number {
  const z = (Math.log(Math.max(1, p.tvl_usd)) - medianLogTvl) / Math.max(1e-9, scaleLogTvl);
  const bounded = Math.max(-2.5, Math.min(2.5, z));
  return bounded * bounded;
}

export function featureVector(p: SnapshotProtocol, asOf: string, terms: CandidateTerm[], medianAgeDays: number, medianLogTvl = Math.log(Math.max(1, p.tvl_usd)), scaleLogTvl = 1): number[] {
  const features = [1, Math.log(Math.max(1, p.tvl_usd))];
  if (terms.includes('growth')) features.push(growthInput(p));
  if (terms.includes('age')) features.push(ageInput(p, asOf, medianAgeDays));
  if (terms.includes('chains')) features.push(chainCountInput(p));
  if (terms.includes('ethereum')) features.push(ethereumInput(p));
  if (terms.includes('curvature')) features.push(curvatureInput(p, medianLogTvl, scaleLogTvl));
  return features;
}

function fitRegression(x: number[][], y: number[], method: RegressionMethod): number[] {
  return method === 'huber' ? huberReweightedRegression(x, y).coefficients : ordinaryLeastSquares(x, y);
}

export function fitPipeline(examples: TrainingExample[], asOf: string, terms: CandidateTerm[], method: RegressionMethod): PipelineFit {
  const protocols = examples.map((example) => example.protocol);
  const medianAgeDays = medianKnownAge(protocols, asOf);
  // The fitted market curve itself is deliberately two-parameter: log(mcap) on log(TVL).
  // Growth and age enter later as bounded, validation-selected overlays, so their noisy coefficients
  // cannot distort the size slope or extrapolate violently outside the comparables' range.
  const x = protocols.map((p) => [1, Math.log(Math.max(1, p.tvl_usd))]);
  const y = examples.map((example) => example.y);
  const coefficients = fitRegression(x, y, method);
  const residualRows = examples.map((example, i) => ({
    category: example.category,
    residual: example.y - dot(x[i]!, coefficients),
  }));
  const logTvls = protocols.map((p) => Math.log(Math.max(1, p.tvl_usd)));
  const medianLogTvl = median(logTvls);
  const logDeviations = logTvls.map((value) => Math.abs(value - medianLogTvl));
  const scaleLogTvl = Math.max(0.5, 1.4826 * median(logDeviations));
  return {
    coefficients,
    terms: terms.slice(),
    method,
    medianAgeDays,
    medianLogTvl,
    scaleLogTvl,
    categoryOffsets: shrinkCategoryOffsets(residualRows),
    capUsd: Math.max(...examples.map((example) => example.actualUsd)),
  };
}

export function predictLogMcap(fit: PipelineFit, p: SnapshotProtocol, asOf: string): { logMcap: number; categoryOffset: number; categoryPeerCount: number; base: number } {
  const x = [1, Math.log(Math.max(1, p.tvl_usd))];
  const base = dot(x, fit.coefficients);
  const category = p.category ?? 'Uncategorized';
  const offset = fit.categoryOffsets.get(category);
  const growthTilt = fit.terms.includes('growth') ? GROWTH_TILT_COEFFICIENT * growthInput(p) : 0;
  const ageTilt = fit.terms.includes('age') ? AGE_DECAY_COEFFICIENT * ageInput(p, asOf, fit.medianAgeDays) : 0;
  const chainsTilt = fit.terms.includes('chains') ? CHAIN_REACH_COEFFICIENT * chainCountInput(p) : 0;
  const ethereumTilt = fit.terms.includes('ethereum') ? ETHEREUM_PRESENCE_COEFFICIENT * ethereumInput(p) : 0;
  const curvatureTilt = fit.terms.includes('curvature') ? SIZE_CURVATURE_COEFFICIENT * curvatureInput(p, fit.medianLogTvl, fit.scaleLogTvl) : 0;
  return {
    logMcap: base + (offset?.offset ?? 0) + growthTilt + ageTilt + chainsTilt + ethereumTilt + curvatureTilt,
    categoryOffset: offset?.offset ?? 0,
    categoryPeerCount: offset?.n ?? 0,
    base,
  };
}

export function predictMcapUsd(fit: PipelineFit, p: SnapshotProtocol, asOf: string): number {
  return Math.min(fit.capUsd, Math.exp(predictLogMcap(fit, p, asOf).logMcap));
}

function factorOf(pair: ValidationPair): number {
  return pair.predicted >= pair.actual ? pair.predicted / pair.actual : pair.actual / pair.predicted;
}

function averageRanks(values: number[]): number[] {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value || a.index - b.index);
  const ranks = Array(values.length).fill(0);
  let at = 0;
  while (at < order.length) {
    let end = at + 1;
    while (end < order.length && order[end]!.value === order[at]!.value) end++;
    const rank = (at + 1 + end) / 2;
    for (let i = at; i < end; i++) ranks[order[i]!.index] = rank;
    at = end;
  }
  return ranks;
}

function spearmanCorrelation(actual: number[], predicted: number[]): number {
  if (actual.length < 2) return 0;
  const ar = averageRanks(actual);
  const pr = averageRanks(predicted);
  const meanA = ar.reduce((a, b) => a + b, 0) / ar.length;
  const meanP = pr.reduce((a, b) => a + b, 0) / pr.length;
  let numerator = 0;
  let aa = 0;
  let pp = 0;
  for (let i = 0; i < ar.length; i++) {
    const da = ar[i]! - meanA;
    const dp = pr[i]! - meanP;
    numerator += da * dp;
    aa += da * da;
    pp += dp * dp;
  }
  return aa > 0 && pp > 0 ? numerator / Math.sqrt(aa * pp) : 0;
}

export function validationMetrics(pairs: ValidationPair[]): ValidationMetrics {
  const clean = pairs.filter((pair) => pair.actual > 0 && pair.predicted > 0 && Number.isFinite(pair.actual) && Number.isFinite(pair.predicted));
  const absUsd = clean.map((pair) => Math.abs(pair.predicted - pair.actual));
  const sqUsd = clean.map((pair) => (pair.predicted - pair.actual) ** 2);
  const absLog = clean.map((pair) => Math.abs(Math.log10(pair.predicted / pair.actual)));
  const sqLog = absLog.map((value) => value ** 2);
  const factors = clean.map(factorOf);
  const within = (multiple: number) => clean.filter((pair) => factorOf(pair) <= multiple).length / Math.max(1, clean.length);
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
  return {
    count: clean.length,
    medaeUsd: median(absUsd),
    rmseUsd: Math.sqrt(mean(sqUsd)),
    medaeLog10: median(absLog),
    rmseLog10: Math.sqrt(mean(sqLog)),
    factorMiss: Math.exp(mean(factors.map((factor) => Math.log(factor)))),
    spearman: spearmanCorrelation(clean.map((pair) => pair.actual), clean.map((pair) => pair.predicted)),
    within2x: within(2),
    within5x: within(5),
  };
}

function pairWithMeta(example: TrainingExample, predicted: number): ValidationPair {
  return {
    actual: example.actualUsd,
    predicted,
    slug: example.protocol.slug,
    name: example.protocol.name,
    category: example.category,
    tvlUsd: example.protocol.tvl_usd,
  };
}

function baselinePairs(train: TrainingExample[], test: TrainingExample[]): ValidationPair[] {
  const center = median(train.map((example) => example.actualUsd));
  return test.map((example) => pairWithMeta(example, center));
}

function modelPairs(train: TrainingExample[], test: TrainingExample[], asOf: string, terms: CandidateTerm[], method: RegressionMethod): ValidationPair[] {
  const fit = fitPipeline(train, asOf, terms, method);
  return test.map((example) => pairWithMeta(example, predictMcapUsd(fit, example.protocol, asOf)));
}

function evaluateSplit(train: TrainingExample[], test: TrainingExample[], asOf: string, terms: CandidateTerm[], method: RegressionMethod): { model: ValidationPair[]; baseline: ValidationPair[] } {
  return { model: modelPairs(train, test, asOf, terms, method), baseline: baselinePairs(train, test) };
}

function leaveOneOutPairs(examples: TrainingExample[], asOf: string, terms: CandidateTerm[], method: RegressionMethod): { model: ValidationPair[]; baseline: ValidationPair[] } {
  const model: ValidationPair[] = [];
  const baseline: ValidationPair[] = [];
  for (let i = 0; i < examples.length; i++) {
    const train = examples.filter((_, index) => index !== i);
    const test = [examples[i]!];
    const pairs = evaluateSplit(train, test, asOf, terms, method);
    model.push(...pairs.model);
    baseline.push(...pairs.baseline);
  }
  return { model, baseline };
}

function looMetrics(examples: TrainingExample[], asOf: string, terms: CandidateTerm[], method: RegressionMethod): ValidationMetrics {
  return validationMetrics(leaveOneOutPairs(examples, asOf, terms, method).model);
}

function termLabel(terms: CandidateTerm[]): string {
  return terms.length === 0 ? 'size only' : `size + ${terms.join(' + ')}`;
}

function selectTermsByLeaveOneOut(examples: TrainingExample[], asOf: string): TermSelection {
  const baseOls = looMetrics(examples, asOf, [], 'ols');
  const baseHuber = looMetrics(examples, asOf, [], 'huber');
  const method: RegressionMethod = baseHuber.medaeLog10 < baseOls.medaeLog10 ? 'huber' : 'ols';
  const candidates: CandidateTerm[][] = [
    [],
    ['growth'],
    ['age'],
    ['chains'],
    ['ethereum'],
    ['curvature'],
    ['growth', 'age'],
    ['growth', 'age', 'chains'],
    ['growth', 'age', 'ethereum'],
    ['growth', 'age', 'curvature'],
  ];
  const evaluated = candidates.map((terms) => ({ terms, metrics: looMetrics(examples, asOf, terms, method) }));
  const base = evaluated.find((trial) => trial.terms.length === 0)!;
  // Select the lowest LOO medAE among models whose RMSE is within 0.002 dex of the base model.
  // The guard stops a median-only win that is bought with materially worse tail error.
  const rmseTolerance = 0.002;
  const eligible = evaluated.filter((trial) => trial.terms.length > 0 && trial.metrics.medaeLog10 < base.metrics.medaeLog10 && trial.metrics.rmseLog10 <= base.metrics.rmseLog10 + rmseTolerance);
  const chosen = eligible.sort((a, b) => a.metrics.medaeLog10 - b.metrics.medaeLog10)[0];
  const selectedTerms = chosen?.terms ?? [];
  const selectedKey = selectedTerms.join(',');
  const trials = evaluated.map(({ terms, metrics: m }) => {
    const key = terms.join(',');
    let decision: SelectionTrial['decision'] = 'not-selected';
    let note = 'evaluated but not selected';
    if (terms.length === 0) {
      decision = 'base';
      note = 'reference model: fitted size curve plus shrunken category offsets';
    } else if (key === selectedKey) {
      decision = 'kept';
      note = `kept: best guarded LOO medAE, ${(base.metrics.medaeLog10 - m.medaeLog10).toFixed(4)} dex better than size-only`;
    } else if (m.medaeLog10 >= base.metrics.medaeLog10) {
      decision = 'rejected';
      note = `rejected: LOO medAE is ${(m.medaeLog10 - base.metrics.medaeLog10).toFixed(4)} dex worse than size-only`;
    } else if (m.rmseLog10 > base.metrics.rmseLog10 + rmseTolerance) {
      decision = 'rejected';
      note = `rejected: median gain fails the RMSE tail guard (+${(m.rmseLog10 - base.metrics.rmseLog10).toFixed(4)} dex)`;
    } else {
      decision = 'not-selected';
      note = 'improved LOO medAE but was dominated by the selected combination';
    }
    return { terms: terms.slice(), label: termLabel(terms), medaeLog10: m.medaeLog10, rmseLog10: m.rmseLog10, within2x: m.within2x, decision, note };
  });
  return {
    method,
    methodComparison: { olsMedaeLog10: baseOls.medaeLog10, huberMedaeLog10: baseHuber.medaeLog10, chosen: method },
    terms: selectedTerms.slice(),
    kept: selectedTerms.slice(),
    rejected: (['growth', 'age', 'chains', 'ethereum', 'curvature'] as CandidateTerm[]).filter((term) => !selectedTerms.includes(term)),
    trials,
    criterion: `size curve is fitted regression; bounded overlays growth×${GROWTH_TILT_COEFFICIENT}, age×${AGE_DECAY_COEFFICIENT}, chains×${CHAIN_REACH_COEFFICIENT}, ethereum×${ETHEREUM_PRESENCE_COEFFICIENT}, and curvature×${SIZE_CURVATURE_COEFFICIENT} are kept only when their combination improves guarded leave-one-out medAE`,
  };
}

function seededShuffle(indices: number[], seed: number): number[] {
  const out = indices.slice();
  let state = seed >>> 0;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function repeatedFiveFold(examples: TrainingExample[], asOf: string, terms: CandidateTerm[], method: RegressionMethod): { model: ValidationMetrics; baseline: ValidationMetrics; repetitions: number; folds: number; seeds: number[] } {
  const model: ValidationPair[] = [];
  const baseline: ValidationPair[] = [];
  const all = examples.map((_, index) => index);
  for (const seed of REPEATED_CV_SEEDS) {
    const shuffled = seededShuffle(all, seed);
    for (let fold = 0; fold < 5; fold++) {
      const testIndexes = new Set(shuffled.filter((_, position) => position % 5 === fold));
      const train = examples.filter((_, index) => !testIndexes.has(index));
      const test = examples.filter((_, index) => testIndexes.has(index));
      const pairs = evaluateSplit(train, test, asOf, terms, method);
      model.push(...pairs.model);
      baseline.push(...pairs.baseline);
    }
  }
  return { model: validationMetrics(model), baseline: validationMetrics(baseline), repetitions: REPEATED_CV_SEEDS.length, folds: 5, seeds: REPEATED_CV_SEEDS.slice() };
}

function walkForwardValidation(examples: TrainingExample[], asOf: string, terms: CandidateTerm[], method: RegressionMethod): { model: ValidationMetrics; baseline: ValidationMetrics; windows: number; datedCount: number; omittedNoDate: number } {
  const dated = examples.filter((example) => example.protocol.listed_at !== null)
    .sort((a, b) => (a.protocol.listed_at! < b.protocol.listed_at! ? -1 : a.protocol.listed_at! > b.protocol.listed_at! ? 1 : a.protocol.slug.localeCompare(b.protocol.slug)));
  const omittedNoDate = examples.length - dated.length;
  const model: ValidationPair[] = [];
  const baseline: ValidationPair[] = [];
  let windows = 0;
  const initial = Math.max(24, Math.floor(dated.length * 0.35));
  const remaining = dated.length - initial;
  const blocks = Math.min(5, remaining);
  const blockSize = Math.floor(remaining / Math.max(1, blocks));
  for (let block = 0; block < blocks; block++) {
    const start = initial + block * blockSize;
    const end = block === blocks - 1 ? dated.length : start + blockSize;
    if (start >= end) continue;
    const train = dated.slice(0, start);
    const test = dated.slice(start, end);
    const pairs = evaluateSplit(train, test, asOf, terms, method);
    model.push(...pairs.model);
    baseline.push(...pairs.baseline);
    windows++;
  }
  return { model: validationMetrics(model), baseline: validationMetrics(baseline), windows, datedCount: dated.length, omittedNoDate };
}

function compactUsd(value: number): string {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(0)}M`;
  return `$${(value / 1e3).toFixed(0)}K`;
}

function validationLimits(pairs: ValidationPair[]): ValidationLimits {
  const usable = pairs.filter((pair) => pair.tvlUsd !== undefined && pair.tvlUsd > 0 && pair.actual > 0 && pair.predicted > 0)
    .sort((a, b) => a.tvlUsd! - b.tvlUsd! || a.slug!.localeCompare(b.slug!));
  const decileCount = Math.min(10, Math.max(1, Math.floor(usable.length / 8)));
  const buckets: ValidationPair[][] = Array.from({ length: decileCount }, () => []);
  usable.forEach((pair, index) => {
    const bucket = Math.min(decileCount - 1, Math.floor(index * decileCount / usable.length));
    buckets[bucket]!.push(pair);
  });
  const deciles = buckets.map((bucket, index) => {
    const factors = bucket.map(factorOf);
    const meanLog = factors.reduce((sum, factor) => sum + Math.log(factor), 0) / Math.max(1, factors.length);
    const minTvlUsd = Math.min(...bucket.map((pair) => pair.tvlUsd!));
    const maxTvlUsd = Math.max(...bucket.map((pair) => pair.tvlUsd!));
    return {
      decile: index + 1,
      count: bucket.length,
      minTvlUsd,
      maxTvlUsd,
      factorMiss: Math.exp(meanLog),
      label: `${compactUsd(minTvlUsd)}–${compactUsd(maxTvlUsd)} TVL`,
    };
  }).filter((decile) => decile.count > 0);
  const worstDecile = deciles.slice().sort((a, b) => b.factorMiss - a.factorMiss || a.decile - b.decile)[0] ?? {
    decile: 0,
    count: 0,
    minTvlUsd: 0,
    maxTvlUsd: 0,
    factorMiss: 1,
    label: 'no priced validation rows',
  };
  const worstMisses = usable.map((pair) => {
    const factorMiss = factorOf(pair);
    return {
      slug: pair.slug!,
      name: pair.name!,
      category: pair.category ?? 'Uncategorized',
      actualUsd: pair.actual,
      predictedUsd: pair.predicted,
      factorMiss,
      direction: pair.predicted >= pair.actual ? 'over' as const : 'under' as const,
    };
  }).sort((a, b) => b.factorMiss - a.factorMiss || a.slug.localeCompare(b.slug)).slice(0, 5);
  return { deciles, worstDecile, worstMisses };
}

export function validateValuationModel(comparables: SnapshotProtocol[], asOf: string, terms: CandidateTerm[], method: RegressionMethod): ValidationSuite {
  const examples = trainingExamples(comparables);
  const looPairs = leaveOneOutPairs(examples, asOf, terms, method);
  const repeated = repeatedFiveFold(examples, asOf, terms, method);
  const walk = walkForwardValidation(examples, asOf, terms, method);
  // A flat baseline has no cross-sectional ranking skill inside any evaluation fold.
  // Pooling the tiny changes in each fold's median would manufacture spurious positive or
  // negative rank correlation, so its Spearman score is reported as the no-skill value zero.
  const noRankSkill = (metrics: ValidationMetrics): ValidationMetrics => ({ ...metrics, spearman: 0 });
  return {
    loo: { model: validationMetrics(looPairs.model), baseline: noRankSkill(validationMetrics(looPairs.baseline)) },
    repeated5fold: { ...repeated, baseline: noRankSkill(repeated.baseline) },
    walkForward: { ...walk, baseline: noRankSkill(walk.baseline) },
    limits: validationLimits(looPairs.model),
    baseline: 'flat median market cap of each training fold; baseline Spearman is fixed at zero because a constant-per-fold predictor has no within-fold ranking skill',
    units: 'medAE and RMSE are reported both in dollars and in log10 market-cap error (dex); factor miss is the geometric mean of max(predicted/actual, actual/predicted); Spearman is the tie-aware rank correlation; within-2x and within-5x are held-out ratio hit rates',
  };
}

export function fitValuationCurve(comparables: SnapshotProtocol[], asOf: string): FittedCurve {
  const examples = trainingExamples(comparables);
  const selection = selectTermsByLeaveOneOut(examples, asOf);
  const pipeline = fitPipeline(examples, asOf, selection.terms, selection.method);
  const heldOut = leaveOneOutPairs(examples, asOf, selection.terms, selection.method).model;
  const residuals = heldOut.map((pair) => Math.log(pair.actual) - Math.log(pair.predicted));
  const center = median(residuals);
  const centered = residuals.map((r) => r - center);
  const p25 = quantile(centered, 0.25);
  const p75 = quantile(centered, 0.75);
  const comparablesPoints = examples.map((example) => {
    const predicted = predictLogMcap(pipeline, example.protocol, asOf);
    return {
      slug: example.protocol.slug,
      name: example.protocol.name,
      category: example.category,
      tvl_usd: example.protocol.tvl_usd,
      mcap_usd: example.actualUsd,
      logTvl: Math.log10(example.protocol.tvl_usd),
      logMcap: Math.log10(example.actualUsd),
      residual: example.y - predicted.logMcap,
    };
  });
  return {
    ...pipeline,
    intercept: pipeline.coefficients[0]!,
    sizeCoefficient: pipeline.coefficients[1]!,
    growthCoefficient: selection.terms.includes('growth') ? GROWTH_TILT_COEFFICIENT : 0,
    ageCoefficient: selection.terms.includes('age') ? AGE_DECAY_COEFFICIENT : 0,
    chainsCoefficient: selection.terms.includes('chains') ? CHAIN_REACH_COEFFICIENT : 0,
    ethereumCoefficient: selection.terms.includes('ethereum') ? ETHEREUM_PRESENCE_COEFFICIENT : 0,
    curvatureCoefficient: selection.terms.includes('curvature') ? SIZE_CURVATURE_COEFFICIENT : 0,
    comparablesCount: examples.length,
    selection,
    residualBand: { p25, p75, median: center },
    outOfFoldResiduals: residuals,
    categoryOffsetList: [...pipeline.categoryOffsets.values()].sort((a, b) => a.category.localeCompare(b.category)),
    comparables: comparablesPoints,
  };
}

function bandForAge(age: number | null, bands: LaunchOddsBand[], pooledShare: number): number {
  if (age === null) return pooledShare;
  const band = bands.find((b) => age >= b.minDays && (b.maxDays === null || age < b.maxDays));
  return band ? band.smoothedShare : pooledShare;
}

export function estimateLaunchOdds(snapshot: Snapshot): LaunchOddsModel {
  const definitions = [
    { label: '<6m', minDays: 0, maxDays: 180 },
    { label: '6-12m', minDays: 180, maxDays: 365 },
    { label: '1-2y', minDays: 365, maxDays: 730 },
    { label: '2-4y', minDays: 730, maxDays: 1460 },
    { label: '4y+', minDays: 1460, maxDays: null },
  ];
  const universeRows = snapshot.protocols.filter((p) => {
    if (rankingExclusionReasons(p).length > 0) return false;
    return ageDays(snapshot.as_of, p.listed_at) !== null;
  });
  let liveTotal = 0;
  const bands = definitions.map((definition) => {
    const rows = universeRows.filter((p) => {
      const age = ageDays(snapshot.as_of, p.listed_at)!;
      return age >= definition.minDays && (definition.maxDays === null || age < definition.maxDays);
    });
    const live = rows.filter(isLiveToken).length;
    liveTotal += live;
    return {
      ...definition,
      total: rows.length,
      live,
      share: rows.length ? live / rows.length : 0,
      smoothedShare: 0,
    };
  });
  const pooledShare = universeRows.length ? liveTotal / universeRows.length : 0.3;
  for (const band of bands) {
    band.smoothedShare = band.total ? (band.live + ODDS_PRIOR_STRENGTH * pooledShare) / (band.total + ODDS_PRIOR_STRENGTH) : pooledShare;
  }
  return {
    bands,
    pooledShare,
    universe: snapshot.protocols.filter((p) => rankingExclusionReasons(p).length === 0).length,
    datedUniverse: universeRows.length,
    caveat: `Cross-sectional recorded-token share by listing-age band, shrunk toward the pooled rate with ${ODDS_PRIOR_STRENGTH} prior observations. It is a probability proxy for economics, not a launch forecast, and never enters implied value.`,
  };
}

function categoryPeersFor(fit: FittedCurve, p: SnapshotProtocol): ComparablePoint[] {
  const category = p.category ?? 'Uncategorized';
  const same = fit.comparables.filter((point) => point.category === category);
  if (same.length > 0) {
    return same.sort((a, b) => Math.abs(Math.log10(p.tvl_usd) - a.logTvl) - Math.abs(Math.log10(p.tvl_usd) - b.logTvl)).slice(0, 6);
  }
  return fit.comparables.slice().sort((a, b) => Math.abs(Math.log10(p.tvl_usd) - a.logTvl) - Math.abs(Math.log10(p.tvl_usd) - b.logTvl)).slice(0, 6);
}

export function scorePreTokenProtocol(p: SnapshotProtocol, asOf: string, fit: FittedCurve, launchOdds: LaunchOddsModel, watchlist: Set<string>): ScoredRadarRow {
  const prediction = predictLogMcap(fit, p, asOf);
  const uncapped = Math.exp(prediction.logMcap);
  const cappedValue = Math.max(1, Math.round(Math.min(fit.capUsd, uncapped)));
  const age = ageDays(asOf, p.listed_at);
  const share = bandForAge(age, launchOdds.bands, launchOdds.pooledShare);
  const p25 = Math.max(1, Math.round(Math.min(fit.capUsd, uncapped * Math.exp(fit.residualBand.p25))));
  const p75 = Math.max(1, Math.round(Math.min(fit.capUsd, uncapped * Math.exp(fit.residualBand.p75))));
  return {
    rank: 0,
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    listed_at: p.listed_at,
    age_days: age,
    status: watchlist.has(p.slug) ? 'watchlist' : 'early',
    implied_value_usd: cappedValue,
    value_p25_usd: Math.min(p25, p75),
    value_p75_usd: Math.max(p25, p75),
    token_record_share: share,
    odds: share,
    probability_weighted_ev_usd: Math.max(1, Math.round(cappedValue * share)),
    rank_p05: 0,
    rank_p95: 0,
    valuation: {
      intercept: fit.intercept,
      sizeCoefficient: fit.sizeCoefficient,
      growthCoefficient: fit.growthCoefficient,
      ageCoefficient: fit.ageCoefficient,
      chainsCoefficient: fit.chainsCoefficient,
      ethereumCoefficient: fit.ethereumCoefficient,
      curvatureCoefficient: fit.curvatureCoefficient,
      categoryOffset: prediction.categoryOffset,
      categoryPeerCount: prediction.categoryPeerCount,
      logTvl: Math.log(Math.max(1, p.tvl_usd)),
      growthInput: growthInput(p),
      ageInput: ageInput(p, asOf, fit.medianAgeDays),
      chainsInput: chainCountInput(p),
      ethereumInput: ethereumInput(p),
      curvatureInput: curvatureInput(p, fit.medianLogTvl, fit.scaleLogTvl),
      predictedLogMcap: prediction.logMcap,
      uncappedValueUsd: uncapped,
      capUsd: fit.capUsd,
      capped: uncapped > fit.capUsd,
    },
    categoryPeers: categoryPeersFor(fit, p),
  };
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function assignBootstrapRankIntervals(rows: ScoredRadarRow[], residuals: number[], capUsd: number): void {
  if (!rows.length || !residuals.length) return;
  const center = median(residuals);
  const centered = residuals.map((residual) => residual - center).filter((residual) => Number.isFinite(residual));
  if (!centered.length) return;
  const random = mulberry32(RANK_BOOTSTRAP_SEED);
  const draws = rows.map(() => [] as number[]);
  for (let draw = 0; draw < RANK_BOOTSTRAP_DRAWS; draw++) {
    const values = rows.map((row, index) => {
      const residual = centered[Math.floor(random() * centered.length)]!;
      const value = Math.min(capUsd, Math.exp(row.valuation.predictedLogMcap + residual));
      return { index, value, slug: row.slug };
    }).sort((a, b) => b.value - a.value || a.slug.localeCompare(b.slug));
    values.forEach((entry, position) => draws[entry.index]!.push(position + 1));
  }
  rows.forEach((row, index) => {
    const ordered = draws[index]!.slice().sort((a, b) => a - b);
    const lo = Math.max(1, Math.round(quantile(ordered, 0.05)));
    const hi = Math.min(rows.length, Math.round(quantile(ordered, 0.95)));
    row.rank_p05 = Math.min(lo, hi);
    row.rank_p95 = Math.max(lo, hi);
  });
}

function liveTokenRows(snapshot: Snapshot): LiveTokenRow[] {
  return snapshot.protocols.filter(isLiveToken).map((p) => ({
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    gecko_id: p.gecko_id,
    symbol: p.symbol,
    priced: isPricedComparable(p),
  })).sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || a.slug.localeCompare(b.slug));
}

export function buildRadar(snapshot: Snapshot): RadarResult {
  const ledger = classifySnapshotProtocols(snapshot);
  const fit = fitValuationCurve(ledger.pricedComparables, snapshot.as_of);
  const validation = validateValuationModel(ledger.pricedComparables, snapshot.as_of, fit.terms, fit.method);
  const launchOdds = estimateLaunchOdds(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const rows = ledger.rankable.map((p) => scorePreTokenProtocol(p, snapshot.as_of, fit, launchOdds, watchlist))
    .sort((a, b) => b.implied_value_usd - a.implied_value_usd || a.slug.localeCompare(b.slug));
  rows.forEach((row, index) => { row.rank = index + 1; });
  assignBootstrapRankIntervals(rows, fit.outOfFoldResiduals, fit.capUsd);
  return {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    rows,
    liveRows: liveTokenRows(snapshot),
    fit,
    validation,
    ledger,
    launchOdds,
    watchlist: snapshot.watchlist.slice(),
  };
}

export function boardIssue(board: Array<{ slug: string; rank: number; implied_value_usd: number; farm_steps: string[] }>, snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((row) => row.slug));
  const missing = snapshot.watchlist.filter((slug) => !slugs.has(slug));
  if (missing.length) return `missing watchlist slugs: ${missing.join(',')}`;
  if (board.length < 100 || board.length > 4000) return `invalid row count ${board.length}`;
  for (let i = 0; i < board.length; i++) {
    const row = board[i]!;
    if (row.rank !== i + 1) return `bad rank at index ${i}`;
    if (i && row.implied_value_usd > board[i - 1]!.implied_value_usd) return `value rises at rank ${row.rank}`;
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) return `bad value for ${row.slug}`;
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) return `bad farm step count for ${row.slug}`;
    for (const step of row.farm_steps) if (step.trim().length < 20 || step.trim().length > 600) return `bad farm step length for ${row.slug}`;
  }
  if (board.length > 1 && board.every((row) => row.implied_value_usd === board[0]!.implied_value_usd)) return 'all implied values equal';
  return null;
}
