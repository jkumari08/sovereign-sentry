"use client";

import { useEffect, useState } from "react";

interface Props {
  agentStatus?: "online" | "auditing" | "offline";
}

export default function GlobalTicker({ agentStatus = "online" }: Props) {
  const [gas, setGas] = useState("0.0012");
  const [block, setBlock] = useState("22,841,093");

  useEffect(() => {
    const i = setInterval(() => {
      setGas((0.0008 + Math.random() * 0.006).toFixed(4));
      setBlock((22_841_000 + Math.floor(Math.random() * 200)).toLocaleString());
    }, 10000);
    return () => clearInterval(i);
  }, []);

  const statusDot =
    agentStatus === "online" ? "bg-green" : agentStatus === "auditing" ? "bg-yellow" : "bg-red";

  return (
    <div className="h-10 bg-surface-1 border-b border-stroke flex items-center justify-between px-6 select-none shadow-[0_4px_30px_rgba(0,0,0,0.5)]">
      <div className="flex items-center gap-6">
        <Metric label="Base Gas" value={`${gas} gwei`} />
        <Sep />
        <Metric label="$ADI" value="$0.42" change="+2.4%" positive />
        <Sep />
        <Metric label="Block" value={block} />
        <Sep />
        <Metric label="USDC/ETH" value="$3,241.88" />
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${statusDot} shadow-[0_0_8px_var(--tw-shadow-color)] ${agentStatus === "online" ? "shadow-green" : agentStatus === "auditing" ? "shadow-yellow" : "shadow-red"}`} />
          <span className="text-[11px] uppercase tracking-widest text-label-2 font-bold">
            Agent {agentStatus === "auditing" ? "Working" : agentStatus}
          </span>
        </div>
        <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-blue/10 border border-blue/20">
          <span className="text-[11px] uppercase tracking-widest text-blue font-bold">x402</span>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, change, positive }: {
  label: string; value: string; change?: string; positive?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 text-[11px] font-medium tracking-wide">
      <span className="text-label-3 uppercase">{label}</span>
      <span className="text-label-1 font-mono font-bold tabular">{value}</span>
      {change && (
        <span className={`font-mono font-bold ${positive ? "text-green" : "text-red"}`}>{change}</span>
      )}
    </div>
  );
}

function Sep() {
  return <div className="w-px h-3 bg-stroke" />;
}
