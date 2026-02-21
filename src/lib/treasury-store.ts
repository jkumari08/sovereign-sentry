/**
 * Treasury data store.
 *
 * Uses globalThis to survive Next.js hot reloading in dev mode.
 * In production (Vercel), each serverless invocation is isolated,
 * so this acts as a per-invocation cache.
 */

export interface TreasuryTx {
  id: string;
  timestamp: number;
  direction: "in" | "out";
  amount: string;
  token: string;
  network: string;
  counterparty: string;
  memo: string;
  txHash?: string;
}

export interface TreasuryState {
  transactions: TreasuryTx[];
  balances: {
    adiBalance: number;
    usdcBalance: number;
    ethBalance: number;
  };
  stats: {
    totalAudits: number;
    totalRevenue: number;
    totalSpend: number;
    netPnL: number;
  };
}

const globalStore = globalThis as unknown as {
  __treasuryStore?: TreasuryState;
};

if (!globalStore.__treasuryStore) {
  globalStore.__treasuryStore = {
    transactions: [],
    balances: {
      adiBalance: 0,
      usdcBalance: 1.0,
      ethBalance: 0.005,
    },
    stats: {
      totalAudits: 0,
      totalRevenue: 0,
      totalSpend: 0,
      netPnL: 0,
    },
  };
}

const store = globalStore.__treasuryStore;

const ADI_USD_RATE = 0.42;

export function recordIncome(
  amount: number,
  token: string,
  counterparty: string,
  txHash?: string
): TreasuryTx {
  const tx: TreasuryTx = {
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    direction: "in",
    amount: `+${amount.toFixed(2)}`,
    token,
    network: token === "ADI" ? "ADI Testnet" : "Base",
    counterparty,
    memo: "Audit fee",
    txHash,
  };

  store.transactions.unshift(tx);

  if (token === "ADI") {
    store.balances.adiBalance += amount;
    store.stats.totalRevenue += amount * ADI_USD_RATE;
  } else if (token === "USDC") {
    store.balances.usdcBalance += amount;
    store.stats.totalRevenue += amount;
  }

  store.stats.totalAudits += 1;
  store.stats.netPnL = store.stats.totalRevenue - store.stats.totalSpend;

  return tx;
}

export function recordExpense(
  amount: number,
  token: string,
  counterparty: string,
  memo: string,
  txHash?: string
): TreasuryTx {
  const tx: TreasuryTx = {
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    direction: "out",
    amount: `-${amount.toFixed(4)}`,
    token,
    network: token === "USDC" ? "Base" : "ADI Testnet",
    counterparty,
    memo,
    txHash,
  };

  store.transactions.unshift(tx);

  if (token === "USDC") {
    store.balances.usdcBalance -= amount;
    store.stats.totalSpend += amount;
  }

  store.stats.netPnL = store.stats.totalRevenue - store.stats.totalSpend;

  return tx;
}

export function getTreasuryState(): TreasuryState {
  return {
    transactions: [...store.transactions],
    balances: { ...store.balances },
    stats: { ...store.stats },
  };
}
