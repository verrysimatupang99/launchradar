import type { FittedCurve, ScoredRadarRow } from './model.ts';

export type FarmVerdict = 'farm' | 'farm small' | 'marginal' | 'skip';

export interface FarmPlan {
  mechanism: string;
  capitalUsd: number;
  holdDays: number;
  setupCostUsd: number;
  gasCostUsd: number;
  opportunityCostUsd: number;
  totalCostUsd: number;
  expectedSliceUsd: number;
  probabilityWeightedSliceUsd: number;
  valueIfLaunchedSliceUsd: number;
  conditionalUpsideNetUsd: number;
  pureProRataUsd: number;
  pureProRataNetUsd: number;
  netUsd: number;
  netPerHourUsd: number;
  breakEvenShare: number;
  modeledHours: number;
  scenario: string;
  gasScheduleUsd: {
    setup: number;
    initialAndExit: number;
    weekly: number;
    total: number;
  };
  timing: {
    setupMinutes: number;
    weeklyMinutes: number;
    weeklySessions: number;
    unwindMinutes: number;
    modeledMinutes: number;
  };
  verdict: FarmVerdict;
  assumptions: {
    airdropShare: number;
    farmedTvlShare: number;
    qualifyingWindowDays: number;
    opportunityApy: number;
    tokenRecordShare: number | null;
    depositShare: number;
    activityWeight: number;
    contestedTvlUsd: number;
    timeShare: number;
  };
  steps: string[];
}

interface ChainCost {
  label: string;
  gasUsd: number;
}

function chainCost(chain: string | undefined): ChainCost {
  const c = (chain ?? '').toLowerCase();
  if (!c) return { label: 'the primary chain', gasUsd: 1.5 };
  if (c === 'ethereum') return { label: chain!, gasUsd: 6 };
  if (c === 'bitcoin') return { label: chain!, gasUsd: 3 };
  if (c === 'solana' || c === 'algorand' || c === 'sui' || c === 'aptos' || c === 'stellar' || c === 'ripple') return { label: chain!, gasUsd: 0.05 };
  if (['base', 'arbitrum', 'optimism', 'linea', 'scroll', 'zksync', 'polygon', 'ink', 'unichain', 'katana', 'arc', 'monad', 'plasma'].some((x) => c.includes(x))) return { label: chain!, gasUsd: 0.25 };
  if (['binance', 'bnb', 'avalanche', 'tron', 'flare', 'pharos', 'plume'].some((x) => c.includes(x))) return { label: chain!, gasUsd: 0.5 };
  return { label: chain!, gasUsd: 1.5 };
}

function capitalFor(row: ScoredRadarRow): number {
  if (row.tvl_usd >= 2_000_000_000) return 2500;
  if (row.tvl_usd >= 500_000_000) return 1000;
  if (row.tvl_usd >= 100_000_000) return 500;
  return 250;
}

function holdDaysFor(row: ScoredRadarRow): number {
  if (row.age_days === null) return 70;
  if (row.age_days < 180) return 84;
  if (row.age_days < 730) return 63;
  return 49;
}

function money(n: number): string {
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(n);
  return `${sign}$${a >= 1000 ? Math.round(a).toLocaleString('en-US') : a >= 100 ? a.toFixed(0) : a.toFixed(2)}`;
}

function mechanismFor(category: string | null): string {
  const c = (category ?? '').toLowerCase();
  if (c.includes('lend')) return 'lending-loop';
  if (c.includes('cdp')) return 'cdp-position';
  if (c.includes('dex')) return 'dex-liquidity';
  if (c.includes('derivative') || c.includes('perp')) return 'perps-volume';
  if (c.includes('bridge')) return 'bridge-crossing';
  if (c.includes('restak') || c.includes('staking')) return 'staking-deposit';
  if (c.includes('curator') || c.includes('allocator') || c.includes('cedefi')) return 'curator-vault';
  if (c.includes('yield') || c.includes('basis') || c.includes('farm')) return 'yield-vault';
  if (c.includes('rwa')) return 'rwa-deposit';
  if (c.includes('insurance')) return 'cover-position';
  return 'core-deposit';
}

function coreSteps(row: ScoredRadarRow, mechanism: string, chain: string, capital: number): [string, string] {
  const n = row.name;
  if (mechanism === 'lending-loop') return [
    `Supply ${money(capital)} of USDC or the major asset to ${n} on ${chain}; borrow no more than 25% against it or simply keep the supply open. Cost: capital plus about two transactions. Time: 20 minutes.`,
    `Check the health factor once a week and top up or reduce the borrow before it approaches liquidation; never loop so tightly that gas or a price move forces a sale. Cost: one small transaction when adjusted. Time: 10 minutes weekly.`,
  ];
  if (mechanism === 'cdp-position') return [
    `Deposit ${money(capital)} of collateral in ${n} on ${chain} and mint a conservative amount of the protocol debt asset, keeping collateralization comfortably high. Cost: capital plus mint transaction gas. Time: 20 minutes.`,
    `Use a small part of the minted asset in the protocol's own stability or liquidity module, then monitor collateralization weekly. Cost: one transaction plus possible pool impermanent loss. Time: 10 minutes weekly.`,
  ];
  if (mechanism === 'dex-liquidity') return [
    `Add ${money(capital)} to the deepest active pair on ${n} on ${chain}, using the fee tier or range the interface marks as active. Cost: capital, two approval/deposit transactions, and possible price impact. Time: 25 minutes.`,
    `Keep the position in range; if it leaves range, rebalance once rather than chasing every move. Cost: about one transaction per rebalance plus impermanent loss. Time: 10 minutes weekly.`,
  ];
  if (mechanism === 'perps-volume') return [
    `Deposit ${money(capital)} of margin on ${n} on ${chain}, open a small position near minimum size, then close or hedge it after the fill is recorded. Cost: capital, spread, funding, and two transactions. Time: 20 minutes.`,
    `Make one small opening and closing round each week without leverage beyond 2x; volume matters only if it survives fees. Cost: spread/funding plus about two transactions weekly. Time: 15 minutes weekly.`,
  ];
  if (mechanism === 'bridge-crossing') return [
    `Bridge ${money(capital)} through ${n} to ${chain}, wait for finality, then deploy the funds in the destination app rather than leaving them idle. Cost: capital, bridge fee, and gas on both sides. Time: 30-60 minutes.`,
    `After the holding period, bridge a small amount back through the same route so both sides of the flow are visible. Cost: bridge fee plus gas. Time: 30-60 minutes.`,
  ];
  if (mechanism === 'staking-deposit') return [
    `Deposit ${money(capital)} of the supported staking or restaking asset into ${n} on ${chain} and keep the receipt position untouched. Cost: capital plus deposit gas. Time: 20 minutes.`,
    `Check rewards and validator or operator exposure weekly; avoid rotating operators unless the interface requires it. Cost: usually no transaction. Time: 5 minutes weekly.`,
  ];
  if (mechanism === 'curator-vault') return [
    `Deposit ${money(capital)} into one liquid ${n} vault on ${chain}, preferring the deepest vault rather than a short-lived incentive pool. Cost: capital plus deposit gas and any vault entry spread. Time: 20 minutes.`,
    `Read the vault report each week and stay through at least one rebalance or fee crystallization event. Cost: no extra trade unless risk parameters change. Time: 10 minutes weekly.`,
  ];
  if (mechanism === 'yield-vault') return [
    `Deposit ${money(capital)} into the primary ${n} vault or strategy on ${chain}; use the plain pool rather than leverage. Cost: capital plus deposit gas and any entry spread. Time: 20 minutes.`,
    `Compound or reinvest once a week when the interface supports it; skip compounding when gas exceeds the reward. Cost: zero to one small transaction weekly. Time: 10 minutes weekly.`,
  ];
  if (mechanism === 'rwa-deposit') return [
    `Complete any required access checks, then mint or deposit ${money(capital)} of the supported asset into ${n} on ${chain} and hold the receipt. Cost: capital plus gas; access checks can take longer. Time: 30 minutes to 2 days.`,
    `Keep the position through one interest or NAV update and download the transaction evidence weekly. Cost: usually no additional transaction. Time: 10 minutes weekly.`,
  ];
  if (mechanism === 'cover-position') return [
    `Buy or underwrite a small ${money(capital)} cover position through ${n} on ${chain}, sizing it as a qualifying interaction rather than insurance speculation. Cost: premium or capital plus gas. Time: 20 minutes.`,
    `Keep the cover active through its term and record the policy or pool share; renew only if the cost is small. Cost: renewal premium if chosen. Time: 10 minutes weekly.`,
  ];
  return [
    `Deposit ${money(capital)} into the primary ${n} position on ${chain} and keep it open; choose the deepest, longest-lived pool or product. Cost: capital plus deposit gas. Time: 20 minutes.`,
    `Use the protocol once each week with a small deposit, withdrawal, vote, or claim so activity is spread across time. Cost: about one transaction weekly. Time: 10 minutes weekly.`,
  ];
}

function timeProfileFor(mechanism: string): { initialMinutes: number; weeklyMinutes: number; unwindMinutes: number } {
  if (mechanism === 'bridge-crossing') return { initialMinutes: 45, weeklyMinutes: 10, unwindMinutes: 45 };
  if (mechanism === 'dex-liquidity') return { initialMinutes: 25, weeklyMinutes: 10, unwindMinutes: 20 };
  if (mechanism === 'perps-volume') return { initialMinutes: 20, weeklyMinutes: 15, unwindMinutes: 20 };
  if (mechanism === 'staking-deposit') return { initialMinutes: 20, weeklyMinutes: 5, unwindMinutes: 20 };
  if (mechanism === 'rwa-deposit') return { initialMinutes: 30, weeklyMinutes: 10, unwindMinutes: 20 };
  return { initialMinutes: 20, weeklyMinutes: 10, unwindMinutes: 20 };
}

function verdictFor(expected: number, cost: number): FarmVerdict {
  const net = expected - cost;
  if (net > 0 && expected >= cost * 3) return 'farm';
  if (net > 0 && expected >= cost * 1.25) return 'farm small';
  if (expected >= cost * 0.25) return 'marginal';
  return 'skip';
}

function clipStep(step: string): string {
  if (step.length <= 600) return step;
  return `${step.slice(0, 596)}...`;
}

export function buildFarmPlan(row: ScoredRadarRow, _rows: ScoredRadarRow[] = [], _fit: FittedCurve | null = null): FarmPlan {
  const chain = row.chains[0];
  const cost = chainCost(chain);
  const capital = capitalFor(row);
  const holdDays = holdDaysFor(row);
  const mechanism = mechanismFor(row.category);
  const airdropShare = 0.06;
  const farmedTvlShare = 0.12;
  const contestedTvlCapUsd = 50_000_000;
  const activityWeight = 1.5;
  const qualifyingWindowDays = 90;
  const opportunityApy = 0.04;
  const weeks = Math.ceil(holdDays / 7);
  const setupCost = 5 + cost.gasUsd;
  const actionCost = cost.gasUsd * 2;
  const weeklyGas = cost.gasUsd * weeks;
  const gasCost = actionCost + weeklyGas;
  const opportunityCost = capital * opportunityApy * holdDays / 365;
  const totalCost = setupCost + gasCost + opportunityCost;
  const timeShare = Math.min(1, holdDays / qualifyingWindowDays);
  const contestedTvl = Math.min(row.tvl_usd * farmedTvlShare, contestedTvlCapUsd);
  const weightedCapital = capital * activityWeight;
  const depositShare = weightedCapital / Math.max(weightedCapital, contestedTvl + weightedCapital);
  const valueIfLaunched = row.value_if_launched_usd ?? row.implied_value_usd;
  const probability = row.launch_odds ?? row.token_record_share ?? 0.35;
  const conditionalSlice = valueIfLaunched * airdropShare * depositShare * timeShare;
  // implied_value_usd is already probability-weighted EV, so multiplying it by the same reward-pool
  // share gives the central expected slice without applying launch odds twice.
  const expectedSlice = row.implied_value_usd * airdropShare * depositShare * timeShare;
  const probabilityWeightedSlice = expectedSlice;
  const pureProRata = row.implied_value_usd * airdropShare * (capital / Math.max(capital, row.tvl_usd + capital)) * timeShare;
  const pureProRataNet = pureProRata - totalCost;
  const net = expectedSlice - totalCost;
  const conditionalUpsideNet = conditionalSlice - totalCost;
  const timeProfile = timeProfileFor(mechanism);
  const setupMinutes = 5 + 20 + timeProfile.initialMinutes;
  const modeledMinutes = setupMinutes + timeProfile.unwindMinutes + timeProfile.weeklyMinutes * weeks;
  const modeledHours = modeledMinutes / 60;
  const netPerHour = net / modeledHours;
  const breakEvenShare = totalCost / Math.max(1e-9, expectedSlice);
  const scenario = 'base scenario: 6% of value-if-launched to early users, EV-weighted; farmers contest the smaller of 12% of TVL and $50M, with 1.5x weekly-completion weight';
  const verdict = verdictFor(expectedSlice, totalCost);
  const [firstAction, secondAction] = coreSteps(row, mechanism, cost.label, capital);
  const weeklyCost = cost.gasUsd < 0.1 ? 'under $1' : cost.gasUsd < 1 ? `about ${money(cost.gasUsd)}` : `about ${money(cost.gasUsd)} per transaction`;
  const steps = [
    `Create a fresh wallet used only for ${row.name}; write the seed on paper offline and never reuse a main vault. Cost: under $3 gas. Time: 5 minutes.`,
    `Fund the wallet with ${money(capital)} of USDC or the chain-native asset on ${cost.label}, keeping ${money(Math.max(5, cost.gasUsd * 4))} aside for gas. Cost: capital plus bridge or withdrawal fees. Time: 20 minutes.`,
    firstAction,
    secondAction,
    `Make one qualifying action every week for ${weeks} weeks: a small deposit, withdrawal, vote, claim, rebalance, or volume round. Cost: ${weeklyCost} weekly gas on ${cost.label}. Time: 10 minutes weekly.`,
    `Keep the core position open for ${holdDays} days so activity spans multiple weekly snapshots; do not split wallets or imitate sybil behavior. Cost: capital remains locked or at risk. Time: ${holdDays} days.`,
    `Before withdrawing, verify points or eligibility only from ${row.name}'s own app or documentation, record transaction hashes, then unwind in one transaction batch. Cost: about ${money(cost.gasUsd * 2)} gas. Time: 20 minutes.`,
    clipStep(`ECONOMIC VERDICT: ${verdict.toUpperCase()}. Assumptions/scenario: 6% conditional user pool, farmers contest the smaller of 12% of TVL and $50M, weekly completion weighted ${activityWeight}x, ${holdDays}/${qualifyingWindowDays} days counted. EV-weighted slice ${money(expectedSlice)} at ${(probability * 100).toFixed(0)}% recorded-token odds; conditional if-launched upside ${money(conditionalSlice)} (net ${money(conditionalUpsideNet)}). Costs: setup+gas ${money(setupCost + gasCost)} plus ${money(opportunityCost)} opportunity = ${money(totalCost)} all-in; labor ${modeledHours.toFixed(1)}h. Net ${money(net)}, net/h ${money(netPerHour)}; break-even share ${(breakEvenShare * 100).toFixed(0)}%; harsh pure-pro-rata slice ${money(pureProRata)} (net ${money(pureProRataNet)}).`),
  ];
  return {
    mechanism,
    capitalUsd: capital,
    holdDays,
    setupCostUsd: setupCost,
    gasCostUsd: gasCost,
    opportunityCostUsd: opportunityCost,
    totalCostUsd: totalCost,
    expectedSliceUsd: expectedSlice,
    probabilityWeightedSliceUsd: probabilityWeightedSlice,
    valueIfLaunchedSliceUsd: conditionalSlice,
    conditionalUpsideNetUsd: conditionalUpsideNet,
    pureProRataUsd: pureProRata,
    pureProRataNetUsd: pureProRataNet,
    netUsd: net,
    netPerHourUsd: netPerHour,
    breakEvenShare,
    modeledHours,
    scenario,
    gasScheduleUsd: {
      setup: setupCost,
      initialAndExit: actionCost,
      weekly: weeklyGas,
      total: setupCost + gasCost,
    },
    timing: {
      setupMinutes,
      weeklyMinutes: timeProfile.weeklyMinutes,
      weeklySessions: weeks,
      unwindMinutes: timeProfile.unwindMinutes,
      modeledMinutes,
    },
    verdict,
    assumptions: { airdropShare, farmedTvlShare, qualifyingWindowDays, opportunityApy, tokenRecordShare: row.launch_odds ?? row.token_record_share, depositShare, activityWeight, contestedTvlUsd: contestedTvl, timeShare },
    steps,
  };
}
