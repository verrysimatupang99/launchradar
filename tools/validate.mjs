import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { buildDossier } from '../vendor/makefun-board.ts';

const output = resolve(process.argv[2] || 'out');
const inputFile = process.argv[3] || process.env.SNAPSHOT || `${process.env.HOME}/bounties/token-radar-01/token-radar-01-kit/input/snapshot.json`;
const snapshot = JSON.parse(readFileSync(inputFile, 'utf8'));
const failures = [];
const warnings = [];
const notes = [];
function fail(message) { failures.push(message); }
function warn(message) { warnings.push(message); }
function note(message) { notes.push(message); }
function walk(dir, base = dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const st = statSync(path);
    if (st.isDirectory()) out.push(...walk(path, base));
    else if (st.isFile()) out.push({ path, rel: relative(base, path).replaceAll('\\', '/'), size: st.size });
  }
  return out.sort((a, b) => a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0);
}
function imageSize(file) {
  const b = readFileSync(file);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return { type: 'png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let at = 2;
    while (at + 9 < b.length) {
      if (b[at] !== 0xff) { at++; continue; }
      const marker = b[at + 1];
      const len = b.readUInt16BE(at + 2);
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
        return { type: 'jpeg', width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) };
      }
      at += 2 + len;
    }
  }
  return { type: 'unknown', width: 0, height: 0 };
}

const dashDir = join(output, 'dashboard');
const dash = walk(dashDir);
if (!existsSync(join(dashDir, 'index.html'))) fail('dashboard/index.html missing');
if (!dash.some((f) => f.rel.endsWith('.css'))) fail('dashboard has no CSS file');
if (!dash.some((f) => f.rel.endsWith('.js'))) fail('dashboard has no JS file');
if (dash.length > 400) fail(`dashboard has ${dash.length} files`);
const dashBytes = dash.reduce((n, f) => n + f.size, 0);
if (dashBytes > 4 * 1024 * 1024) fail(`dashboard bytes ${dashBytes}`);
if (dashBytes > 64_000) warn(`dashboard source ${dashBytes} bytes is close to/over the 65,536 dossier text budget`);
else note(`dashboard source ${dashBytes} bytes`);
for (const f of dash) {
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(f.rel.split('/').pop())) fail(`bad dashboard filename ${f.rel}`);
  const text = readFileSync(f.path, 'utf8');
  if (/https?:\/\//i.test(text)) fail(`network URL string appears in dashboard/${f.rel}`);
}

let board;
try {
  const raw = JSON.parse(readFileSync(join(output, 'board.json'), 'utf8'));
  board = Array.isArray(raw) ? raw : raw.rows;
} catch (err) { fail(`board.json unreadable: ${err.message}`); }
if (Array.isArray(board)) {
  if (board.length < 100 || board.length > 4000) fail(`board row count ${board.length}`);
  const protocolSlugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set();
  let previous = Infinity;
  let equal = true;
  for (let i = 0; i < board.length; i++) {
    const row = board[i];
    if (!protocolSlugs.has(row.slug)) fail(`unknown slug ${row.slug}`);
    if (seen.has(row.slug)) fail(`duplicate slug ${row.slug}`);
    seen.add(row.slug);
    if (!row.name) fail(`empty name ${row.slug}`);
    if (row.rank !== i + 1) fail(`rank ${i + 1} is ${row.rank}`);
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) fail(`bad implied value ${row.slug}`);
    if (row.implied_value_usd > previous) fail(`value rises at rank ${row.rank}`);
    if (i && row.implied_value_usd !== board[0].implied_value_usd) equal = false;
    previous = row.implied_value_usd;
    if (!Array.isArray(row.farm_steps) || row.farm_steps.length < 3 || row.farm_steps.length > 12) fail(`bad farm count ${row.slug}`);
    else for (const step of row.farm_steps) {
      const len = String(step).trim().length;
      if (len < 20 || len > 600) fail(`farm step length ${len} at ${row.slug}`);
    }
  }
  if (board.length > 1 && equal) fail('all implied values equal');
  const missing = snapshot.watchlist.filter((slug) => !seen.has(slug));
  if (missing.length) fail(`missing watchlist ${missing.join(',')}`);
  else note(`watchlist coverage ${snapshot.watchlist.length}/${snapshot.watchlist.length}; rows ${board.length}`);
}

const shotDir = join(output, 'screenshots');
const shots = existsSync(shotDir) ? readdirSync(shotDir).filter((n) => !n.startsWith('.')).sort() : [];
if (shots.length < 3 || shots.length > 4) fail(`screenshot count ${shots.length}`);
for (const name of shots) {
  const path = join(shotDir, name);
  const size = statSync(path).size;
  const dim = imageSize(path);
  if (dim.type !== 'jpeg' && dim.type !== 'png') fail(`${name} is not PNG/JPEG`);
  if (size > 512 * 1024) fail(`${name} is ${size} bytes`);
  if (Math.max(dim.width, dim.height) > 1440 || Math.min(dim.width, dim.height) < 800) fail(`${name} dimensions ${dim.width}x${dim.height}`);
  if (size < 300 * 1024 || size > 350 * 1024) warn(`${name} is ${(size / 1024).toFixed(1)} KiB, outside the 300-350 KiB target`);
  note(`${name}: ${dim.width}x${dim.height}, ${(size / 1024).toFixed(1)} KiB`);
}

try {
  const expected = Buffer.from(buildDossier(output, { text_max_bytes: 65_536, screenshots: { max: 4, max_bytes: 524_288 }, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));
  const actual = readFileSync(join(output, 'dossier.json'));
  if (!actual.equals(expected)) fail(`dossier mismatch actual ${actual.length} expected ${expected.length}`);
  else note(`dossier byte-identical, ${actual.length} bytes`);
  if (actual.length > 1.5 * 1024 * 1024) fail(`dossier over 1.5 MiB: ${actual.length}`);
} catch (err) { fail(`dossier build failed: ${err.message}`); }

for (const line of notes) console.log(`note: ${line}`);
for (const line of warnings) console.log(`warning: ${line}`);
if (failures.length) {
  for (const line of failures) console.error(`FAIL: ${line}`);
  process.exit(1);
}
console.log(`validation passed (${warnings.length} warning${warnings.length === 1 ? '' : 's'})`);
