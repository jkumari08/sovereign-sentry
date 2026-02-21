"use client";

import { useState } from "react";
import type { AuditReport as Report, AuditFinding, ComputeProvider } from "@/lib/zero-g";

interface Props { report: Report; }

export default function AuditReportView({ report }: Props) {
  const rc = report.riskLevel === "safe" ? "green" : report.riskLevel === "suspicious" ? "yellow" : "red";
  const riskBg = `bg-${rc}-dim`;
  const riskText = `text-${rc}`;

  return (
    <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden relative group shadow-[0_4px_30px_rgba(0,0,0,0.5)]">
      <div className="absolute inset-0 bg-card-glow opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
      <div className="flex items-center justify-between px-6 h-16 border-b border-stroke bg-surface-2/30">
        <span className="text-base font-bold tracking-tight text-label-1">Audit Report</span>
        <div className="flex items-center gap-4">
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full border border-${rc}/20 ${riskBg}`}>
            <div className={`w-2 h-2 rounded-full bg-${rc} shadow-[0_0_8px_var(--tw-shadow-color)] shadow-${rc}/50`} />
            <span className={`text-[11px] font-bold tracking-widest ${riskText}`}>{report.riskLevel.toUpperCase()}</span>
          </div>
          <span className="text-xs text-label-3 font-mono font-bold tabular">{report.riskScore}/100</span>
        </div>
      </div>

      <div className="grid grid-cols-4 divide-x divide-stroke border-b border-stroke">
        <MetricCell label="Status" value={report.status} color={report.status === "success" ? "text-green" : "text-red"} />
        <MetricCell label="Value" value={report.value} />
        <MetricCell label="Gas Used" value={report.gasUsed} />
        <MetricCell label="Compute" value={`${report.computeTimeMs}ms`} sub={`${report.computeNodeId} [${report.computeProvider ?? "local"}]`} />
      </div>

      <div className="px-6 py-5 border-b border-stroke space-y-3">
        <AddrRow label="Tx Hash" value={report.txHash} />
        <AddrRow label="From" value={report.from} />
        <AddrRow label="To" value={report.to ?? "Contract Deploy"} />
        <AddrRow label="Block" value={report.blockNumber} />
      </div>

      {/* AI Analysis */}
      <div className="px-6 py-5 border-b border-stroke">
        <div className="flex items-center gap-3 mb-3">
          <ProviderBadge provider={report.computeProvider} />
          <span className="text-[15px] font-bold text-label-1">
            {report.computeProvider === "0g" ? "0G Decentralized Compute" : report.computeProvider === "openai" ? "AI Analysis (OpenAI)" : "Heuristic Analysis"}
          </span>
          {report.computeProvider === "0g" && (
            <span className="ml-auto flex items-center gap-1.5 px-3 py-1 bg-green/10 border border-green/20 text-green text-[11px] font-bold tracking-widest rounded-full uppercase">
              <svg width="10" height="10" viewBox="0 0 8 8" fill="none"><path d="M1.5 4L3 5.5L6.5 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              TEE Verified
            </span>
          )}
        </div>
        <p className="text-[15px] text-label-2 leading-relaxed">{report.aiAnalysis ?? "Analysis pending…"}</p>
      </div>

      <div className="px-6 py-5 border-b border-stroke">
        <div className="flex items-center justify-between mb-4">
          <span className="text-[15px] font-bold text-label-1">Findings</span>
          <span className="text-xs font-semibold text-label-3">{report.findings.length} items</span>
        </div>
        <div className="space-y-1">
          {report.findings.map((f) => (
            <FindingRow key={f.id} f={f} />
          ))}
        </div>
      </div>

      <div className="px-6 py-5 bg-surface-2/10">
        <p className="text-[15px] font-medium text-label-2 leading-relaxed">{report.summary}</p>
      </div>
    </div>
  );
}

function MetricCell({ label, value, sub, color = "text-label-1" }: {
  label: string; value: string; sub?: string; color?: string;
}) {
  return (
    <div className="px-6 py-4">
      <p className="text-xs font-semibold tracking-widest uppercase text-label-3 mb-1">{label}</p>
      <p className={`text-base font-bold font-mono tabular ${color}`}>{value}</p>
      {sub && <p className="text-[11px] text-label-4 font-mono mt-1">{sub}</p>}
    </div>
  );
}

function AddrRow({ label, value }: { label: string; value: string }) {
  const short = value.length > 20 ? `${value.slice(0, 10)}…${value.slice(-8)}` : value;
  return (
    <div className="flex items-center justify-between text-[13px] p-1.5 bg-surface-0/30 rounded-lg">
      <span className="text-label-3 font-semibold px-2">{label}</span>
      <span className="text-label-1 font-mono font-bold px-2 truncate" title={value}>{short}</span>
    </div>
  );
}

function ProviderBadge({ provider }: { provider?: ComputeProvider }) {
  switch (provider) {
    case "0g":
      return <div className="px-3 py-1 bg-green/10 border border-green/20 text-green text-[11px] font-bold tracking-widest uppercase rounded-full">0G</div>;
    case "openai":
      return <div className="px-3 py-1 bg-purple/10 border border-purple/20 text-purple text-[11px] font-bold tracking-widest uppercase rounded-full">AI</div>;
    default:
      return <div className="px-3 py-1 bg-white/5 border border-white/10 text-label-3 text-[11px] font-bold tracking-widest uppercase rounded-full">LOCAL</div>;
  }
}

function FindingRow({ f }: { f: AuditFinding }) {
  const [expanded, setExpanded] = useState(false);
  const dot = f.severity === "critical" ? "bg-red" : f.severity === "warning" ? "bg-yellow" : "bg-label-3";
  const bg = f.severity === "critical" ? "bg-red-dim" : f.severity === "warning" ? "bg-yellow-dim" : "";

  return (
    <div className={`rounded-2xl transition-all duration-300 ${bg}`}>
      <button
        onClick={() => f.reasoning && setExpanded(!expanded)}
        className={`w-full flex items-start gap-4 p-4 text-left ${f.reasoning ? "cursor-pointer hover:bg-white/5" : ""} rounded-2xl transition-colors`}
      >
        <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${dot}`} />
        <div className="text-[15px] flex-1 min-w-0">
          <span className="text-label-1 font-bold">{f.label}</span>
          {f.detail && <span className="text-label-3 ml-2 font-medium">{f.detail}</span>}
        </div>
        {f.reasoning && (
          <span className="text-xs text-label-4 font-bold shrink-0 mt-1">{expanded ? "▾" : "▸"}</span>
        )}
      </button>
      {expanded && f.reasoning && (
        <div className="px-4 pb-4 pl-[42px]">
          <div className="bg-surface-0 border border-stroke rounded-xl p-4">
            <p className="text-xs text-label-3 font-semibold uppercase tracking-widest mb-2">Why this matters:</p>
            <p className="text-[13px] text-label-2 leading-relaxed font-medium">{f.reasoning}</p>
          </div>
        </div>
      )}
    </div>
  );
}
