import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildBoardSelfCheck, buildRadar, parseSnapshot, type BoardSelfCheck, type ScoredRadarRow } from './lib/model.ts';
import { buildFarmPlan, type FarmPlan, type FarmVerdict } from './lib/farm.ts';
import { methodologyText } from './lib/methodology.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

export type BoardRow = ScoredRadarRow & {
  farm_steps: string[];
  farm_verdict: FarmVerdict;
  farm_net_usd: number;
  farm_expected_slice_usd: number;
  farm_cost_usd: number;
  farm_plan: FarmPlan;
};

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const eq = process.argv.find((part) => part.startsWith(`--${name}=`));
  return eq ? eq.slice(name.length + 3) : fallback;
}

function copyTree(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  let count = 0;
  for (const entry of readdirSync(from)) {
    if (entry.startsWith('.')) continue;
    const src = join(from, entry);
    const dst = join(to, entry);
    if (statSync(src).isDirectory()) count += copyTree(src, dst);
    else if (statSync(src).isFile()) {
      copyFileSync(src, dst);
      count++;
    }
  }
  return count;
}

function pageData(radar: ReturnType<typeof buildRadar>, rows: BoardRow[], selfCheck: BoardSelfCheck): string {
  const fit = radar.fit;
  const serializableFit = {
    method: fit.method,
    terms: fit.terms,
    intercept: fit.intercept,
    sizeCoefficient: fit.sizeCoefficient,
    growthCoefficient: fit.growthCoefficient,
    ageCoefficient: fit.ageCoefficient,
    chainsCoefficient: fit.chainsCoefficient,
    ethereumCoefficient: fit.ethereumCoefficient,
    curvatureCoefficient: fit.curvatureCoefficient,
    medianAgeDays: fit.medianAgeDays,
    medianLogTvl: fit.medianLogTvl,
    scaleLogTvl: fit.scaleLogTvl,
    capUsd: fit.capUsd,
    comparablesCount: fit.comparablesCount,
    selection: fit.selection,
    residualBand: fit.residualBand,
    categoryOffsetList: fit.categoryOffsetList,
    comparables: fit.comparables,
  };
  return `window.RADAR=${JSON.stringify({
    meta: {
      asOf: radar.as_of,
      source: radar.source,
      floorUsd: radar.floor_usd,
      protocolCount: radar.ledger.entries.length,
      watchlistSize: radar.watchlist.length,
      rowCount: rows.length,
      liveCount: radar.liveRows.length,
      impliedValueSumUsd: selfCheck.impliedValueSumUsd,
      checksum: selfCheck.checksum,
    },
    rows,
    liveRows: radar.liveRows,
    fit: serializableFit,
    validation: radar.validation,
    ledger: { counts: radar.ledger.counts },
    launchOdds: radar.launchOdds,
    watchlist: radar.watchlist,
    selfCheck,
  })};\n`;
}

const inputArg = arg('input', '/input');
let inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile) && inputArg === '/input' && existsSync(join(here, 'input', 'snapshot.json'))) {
  inputFile = join(here, 'input', 'snapshot.json');
}
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}\n`);
  process.exit(2);
}
const output = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const radar = buildRadar(snapshot);
const board: BoardRow[] = radar.rows.map((row) => {
  const plan = buildFarmPlan(row, radar.rows, radar.fit);
  return {
    ...row,
    farm_steps: plan.steps,
    farm_verdict: plan.verdict,
    farm_net_usd: Math.round(plan.netUsd),
    farm_expected_slice_usd: Math.round(plan.expectedSliceUsd),
    farm_cost_usd: Math.round(plan.totalCostUsd),
    farm_plan: plan,
  };
});
const selfCheck = buildBoardSelfCheck(board, snapshot, radar.ledger);
const issue = boardIssue(board, snapshot);
if (issue) {
  process.stderr.write(`token radar: board invalid: ${issue}\n`);
  process.exit(1);
}

mkdirSync(output, { recursive: true });
for (const sub of ['dashboard', 'screenshots']) rmSync(join(output, sub), { recursive: true, force: true });
for (const stale of ['board.json', 'data.js', 'dossier.json']) rmSync(join(output, stale), { force: true });
writeFileSync(join(output, 'board.json'), `${JSON.stringify({ rows: board, selfCheck })}\n`);
writeFileSync(join(output, 'data.js'), pageData(radar, board, selfCheck));
const dashboardFiles = copyTree(join(here, 'dashboard'), join(output, 'dashboard'));
writeFileSync(join(output, 'dashboard', 'methodology.md'), methodologyText(radar));
const screenshotFiles = copyTree(join(here, 'screenshots'), join(output, 'screenshots'));
if (screenshotFiles < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${screenshotFiles} images, expected at least 3\n`);
  process.exit(1);
}
writeFileSync(join(output, 'dossier.json'), buildDossier(output, {
  text_max_bytes: 65_536,
  screenshots: { max: 4, max_bytes: 524_288 },
  dashboard: { max_files: 400, max_bytes: 4_194_304 },
}));
process.stdout.write(`token radar: ${board.length} rows, ${radar.ledger.counts['priced-comparable']} priced comparables, ${radar.watchlist.length}/${radar.watchlist.length} watchlist, ${dashboardFiles + 1} dashboard files, ${screenshotFiles} screenshots\n`);
