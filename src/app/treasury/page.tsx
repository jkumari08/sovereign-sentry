"use client";

import { useState, useEffect, useCallback } from "react";
import GlobalTicker from "@/components/GlobalTicker";
import Header from "@/components/Header";

interface TreasuryTx {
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

interface TreasuryData {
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

const ADI_USD = 0.42;

export default function TreasuryPage() {
  const [data, setData] = useState<TreasuryData | null>(null);
  const [agentAddr, setAgentAddr] = useState<string>("—");

  const refresh = useCallback(() => {
    fetch("/api/treasury").then((r) => r.json()).then(setData).catch(() => { });
    fetch("/api/agent").then((r) => r.json()).then((a) => {
      setAgentAddr(a?.credential?.address ?? "—");
    }).catch(() => { });
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [refresh]);

  const b = data?.balances ?? { adiBalance: 0, usdcBalance: 1, ethBalance: 0.005 };
  const s = data?.stats ?? { totalAudits: 0, totalRevenue: 0, totalSpend: 0, netPnL: 0 };
  const txs = data?.transactions ?? [];

  const totalUSD = b.adiBalance * ADI_USD + b.usdcBalance + b.ethBalance * 3200;

  return (
    <div className="h-screen flex flex-col bg-surface-0 overflow-hidden">
      <GlobalTicker agentStatus="online" />
      <Header />

      <div className="flex-1 overflow-y-auto bg-surface-0/50">
        <div className="max-w-6xl mx-auto px-8 py-10 space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-label-1">Treasury</h1>
              <p className="text-[15px] font-medium text-label-3 mt-1">
                Agent revenue and infrastructure spend across ADI Testnet and Base
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-widest text-label-3 mb-1">Agent Wallet</p>
              <p className="text-[13px] font-bold text-label-2 font-mono px-3 py-1 bg-white/5 border border-stroke rounded-full">{agentAddr.slice(0, 10)}…{agentAddr.slice(-6)}</p>
            </div>
          </div>

          {/* Top metrics */}
          <div className="grid grid-cols-6 rounded-[32px] border border-stroke bg-surface-1 overflow-hidden divide-x divide-stroke">
            <Metric label="Revenue" value={s.totalRevenue.toFixed(2)} unit="USD" color="text-green" />
            <Metric label="Infra Cost" value={s.totalSpend.toFixed(4)} unit="USDC" color="text-red" />
            <Metric
              label="Net P/L"
              value={`${s.netPnL >= 0 ? "+" : ""}$${s.netPnL.toFixed(2)}`}
              color={s.netPnL >= 0 ? "text-green" : "text-red"}
              large
            />
            <Metric label="Audits" value={String(s.totalAudits)} />
            <Metric label="ADI Balance" value={b.adiBalance.toFixed(2)} unit="ADI" />
            <Metric label="USDC Balance" value={b.usdcBalance.toFixed(4)} unit="USDC" />
          </div>

          <div className="grid grid-cols-3 gap-6">
            {/* Per-audit economics */}
            <div className="col-span-2 rounded-[32px] border border-stroke bg-surface-1 overflow-hidden">
              <div className="px-6 h-16 flex items-center border-b border-stroke bg-surface-2/30">
                <span className="text-base font-bold tracking-tight text-label-1">Per-Audit Economics</span>
              </div>
              <div className="p-8 space-y-6">
                <Bar label="Revenue (1 ADI)" value={`$${ADI_USD.toFixed(2)}`} pct={100} color="bg-green" />
                <Bar label="x402 Compute" value="$0.01" pct={(0.01 / ADI_USD) * 100} color="bg-red" />
                <Bar label="Gas (est.)" value="$0.002" pct={(0.002 / ADI_USD) * 100} color="bg-yellow" />
                <div className="flex items-center justify-between pt-4 border-t border-stroke">
                  <span className="text-[13px] text-label-2 font-bold">Net Margin</span>
                  <span className="text-sm text-green font-semibold font-mono tabular">
                    ${(ADI_USD - 0.012).toFixed(3)} ({(((ADI_USD - 0.012) / ADI_USD) * 100).toFixed(1)}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Token balances */}
            <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden">
              <div className="px-6 h-16 flex items-center border-b border-stroke bg-surface-2/30">
                <span className="text-base font-bold tracking-tight text-label-1">Balances</span>
              </div>
              <div className="divide-y divide-stroke">
                <TokenRow symbol="ADI" name="ADI Token" balance={b.adiBalance.toFixed(2)} usd={`$${(b.adiBalance * ADI_USD).toFixed(2)}`} color="bg-yellow" />
                <TokenRow symbol="USDC" name="USD Coin" balance={b.usdcBalance.toFixed(4)} usd={`$${b.usdcBalance.toFixed(4)}`} color="bg-blue" />
                <TokenRow symbol="ETH" name="Ether" balance={b.ethBalance.toFixed(4)} usd={`$${(b.ethBalance * 3200).toFixed(2)}`} color="bg-purple" />
              </div>
              <div className="flex items-center justify-between px-6 py-4 bg-surface-2/40">
                <span className="text-[13px] font-bold text-label-3">Total</span>
                <span className="text-base text-label-1 font-bold font-mono tabular">${totalUSD.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Builder code info */}
          <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden">
            <div className="px-6 h-16 flex items-center border-b border-stroke bg-surface-2/30">
              <span className="text-base font-bold tracking-tight text-label-1">ERC-8021 Builder Code</span>
            </div>
            <div className="p-6 grid grid-cols-4 gap-6 text-[13px]">
              <div>
                <p className="text-label-3 font-medium mb-1">App Code</p>
                <p className="text-label-1 font-mono font-bold">bc_1a931pel</p>
              </div>
              <div>
                <p className="text-label-3 font-medium mb-1">Schema ID</p>
                <p className="text-label-1 font-mono font-bold">0x00</p>
              </div>
              <div>
                <p className="text-label-3 font-medium mb-1">Marker</p>
                <p className="text-label-1 font-mono font-bold text-[13px] truncate">0x8021…8021</p>
              </div>
              <div>
                <p className="text-label-3 font-medium mb-1.5">Status</p>
                <span className="px-2.5 py-1 bg-green/10 text-green border border-green/20 text-[11px] font-bold tracking-widest rounded-full">ACTIVE</span>
              </div>
            </div>
          </div>

          {/* Transaction ledger */}
          <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden">
            <div className="px-6 h-16 flex items-center justify-between border-b border-stroke bg-surface-2/30">
              <span className="text-base font-bold tracking-tight text-label-1">Transaction Ledger</span>
              <span className="text-[13px] font-semibold text-label-3">{txs.length} transactions</span>
            </div>

            {txs.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-[13px] font-medium text-label-3">No transactions yet. Run an audit to see them here.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-stroke bg-surface-2/10 text-xs text-label-3 font-semibold uppercase tracking-widest">
                      <th className="text-left px-6 py-4">Time</th>
                      <th className="text-left px-6 py-4">Type</th>
                      <th className="text-right px-6 py-4">Amount</th>
                      <th className="text-left px-6 py-4">Token</th>
                      <th className="text-left px-6 py-4">Network</th>
                      <th className="text-left px-6 py-4">Counterparty</th>
                      <th className="text-left px-6 py-4">Memo</th>
                    </tr>
                  </thead>
                  <tbody className="text-[13px] font-mono">
                    {txs.map((tx) => (
                      <tr key={tx.id} className="border-b border-stroke/50 hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 text-label-3 tabular font-medium">
                          {new Date(tx.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-[11px] border tracking-widest font-bold ${tx.direction === "in" ? "bg-green/10 text-green border-green/20" : "bg-red/10 text-red border-red/20"
                            }`}>
                            {tx.direction === "in" ? "IN" : "OUT"}
                          </span>
                        </td>
                        <td className={`px-6 py-4 text-right font-bold tabular ${tx.direction === "in" ? "text-green" : "text-red"}`}>
                          {tx.amount}
                        </td>
                        <td className="px-6 py-4 text-label-1 font-bold">{tx.token}</td>
                        <td className="px-6 py-4 text-label-3">{tx.network}</td>
                        <td className="px-6 py-4 text-label-3 truncate max-w-[200px]" title={tx.counterparty}>{tx.counterparty}</td>
                        <td className="px-6 py-4 text-label-3 min-w-[200px]">{tx.memo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 text-2xs text-label-4 pb-4">
            <span>ERC-8021 Builder Code: <code className="text-label-3 font-mono">bc_1a931pel</code></span>
            <span>·</span>
            <span>ADI Testnet (99999)</span>
            <span>·</span>
            <span>Base Sepolia</span>
            <span>·</span>
            <span>Data refreshes every 5s</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, unit, color = "text-label-1", large }: {
  label: string; value: string; unit?: string; color?: string; large?: boolean;
}) {
  return (
    <div className="px-6 py-6">
      <p className="text-[13px] font-semibold text-label-3 mb-2">{label}</p>
      <div className="flex items-baseline gap-2">
        <span className={`${large ? "text-2xl" : "text-lg"} font-bold font-mono tabular ${color}`}>{value}</span>
        {unit && <span className="text-[13px] text-label-3 font-semibold">{unit}</span>}
      </div>
    </div>
  );
}

function Bar({ label, value, pct, color }: { label: string; value: string; pct: number; color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[13px] font-medium text-label-3">{label}</span>
        <span className="text-[13px] font-bold text-label-1 font-mono tabular">{value}</span>
      </div>
      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, 0.5)}%` }} />
      </div>
    </div>
  );
}

function TokenRow({ symbol, name, balance, usd, color }: {
  symbol: string; name: string; balance: string; usd: string; color: string;
}) {
  return (
    <div className="flex items-center justify-between px-6 py-4">
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-full ${color}/20 flex items-center justify-center`}>
          <span className={`text-[11px] font-bold ${color.replace("bg-", "text-")}`}>{symbol[0]}</span>
        </div>
        <div>
          <p className="text-[13px] font-bold text-label-1">{symbol}</p>
          <p className="text-[11px] font-medium text-label-3">{name}</p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-[13px] font-bold text-label-1 font-mono tabular">{balance}</p>
        <p className="text-[11px] font-medium text-label-3 font-mono tabular mt-0.5">{usd}</p>
      </div>
    </div>
  );
}
