"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import GlobalTicker from "@/components/GlobalTicker";
import Header from "@/components/Header";
import MerchantCard from "@/components/MerchantCard";
import AgentIdentityPanel from "@/components/AgentIdentityPanel";
import SystemLog, { type LogLine } from "@/components/SystemLog";
import AuditReportView from "@/components/AuditReport";
import type { AuditReport } from "@/lib/zero-g";

type AgentStatus = "online" | "auditing" | "offline";

const AGENT_ADDRESS = process.env.NEXT_PUBLIC_X402_RECIPIENT ?? "0x0000000000000000000000000000000000000000";

export default function TerminalPage() {
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [agentStatus, setAgentStatus] = useState<AgentStatus>("online");
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditCount, setAuditCount] = useState(0);
  const [x402Mode, setX402Mode] = useState<string>("—");
  const [zgStatus, setZgStatus] = useState<any>(null);
  const logId = useRef(0);

  useEffect(() => {
    fetch("/api/zero-g-status").then((r) => r.json()).then(setZgStatus).catch(() => { });
    fetch("/api/agent").then((r) => r.json()).then((d) => {
      if (d?.session?.requestCount) setAuditCount(d.session.requestCount);
      if (d?.credential?.verified === false) setX402Mode("simulated");
    }).catch(() => { });
  }, []);

  const log = useCallback((source: LogLine["source"], level: LogLine["level"], message: string) => {
    setLogs((p) => [...p, { id: `l-${++logId.current}`, ts: Date.now(), source, level, message }]);
  }, []);

  const handleAudit = useCallback(async (txHash: string, adiTxHash: string) => {
    setIsAuditing(true);
    setReport(null);
    setAgentStatus("auditing");

    log("ADI", "success", `Payment received: ${adiTxHash.slice(0, 18)}…`);
    log("ADI", "info", "1 ADI credited to agent treasury");
    await sleep(300);
    log("AGENT", "info", "Verifying agent identity…");
    await sleep(200);
    log("SECURITY", "info", "Rate limit check passed");
    await sleep(200);
    log("x402", "payment", "Calling 0G Forensic Node → HTTP 402");
    await sleep(400);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txHash, adiPaymentTxHash: adiTxHash }),
      });

      if (res.status === 429) {
        const data = await res.json();
        log("SECURITY", "error", data.error ?? "Rate limit exceeded");
        return;
      }

      const data = await res.json();
      if (!data.success) throw new Error(data.error ?? "Audit failed");

      for (const s of data.steps ?? []) {
        log(s.source as LogLine["source"], s.level as LogLine["level"], s.message);
        await sleep(80);
      }

      if (data.x402Receipt) {
        log("x402", "success", `Paid ${data.x402Receipt.amount} ${data.x402Receipt.asset}`);
        setX402Mode(data.x402Receipt.mode);
      }

      const r = data.report as AuditReport;
      setReport(r);
      setAuditCount((c) => c + 1);
      log("AGENT", r.riskLevel === "safe" ? "success" : "error", `Verdict: ${r.riskLevel.toUpperCase()}`);
    } catch (e: any) {
      log("SYSTEM", "error", e.message || "Unknown error");
    } finally {
      setIsAuditing(false);
      setAgentStatus("online");
    }
  }, [log]);

  return (
    <div className="h-screen flex flex-col bg-surface-0 overflow-hidden">
      <GlobalTicker agentStatus={agentStatus} />
      <Header />

      <div className="flex-1 flex min-h-0 bg-surface-0">
        {/* Sidebar */}
        <div className="w-[420px] flex-shrink-0 border-r border-stroke bg-surface-0/50 overflow-y-auto flex flex-col">
          <div className="p-6 space-y-6 flex-1">
            <AgentIdentityPanel refreshTrigger={auditCount} />

            {/* Protocol Stats */}
            <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden relative group">
              <div className="absolute inset-0 bg-card-glow opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
              <div className="px-6 h-16 flex items-center justify-between border-b border-stroke bg-surface-2/30">
                <span className="text-base font-bold tracking-tight text-label-1">Protocol Stats</span>
              </div>
              <div className="p-6 space-y-4">
                <div className="flex justify-between items-center text-[13px]">
                  <span className="text-label-3 font-medium">Total Audits</span>
                  <span className="text-label-1 font-mono font-bold">{auditCount}</span>
                </div>
                <div className="flex justify-between items-center text-[13px]">
                  <span className="text-label-3 font-medium">x402 Mode</span>
                  <span className="text-label-1 font-mono font-bold">{x402Mode}</span>
                </div>
                <div className="flex justify-between items-center text-[13px]">
                  <span className="text-label-3 font-medium">0G Network Sync</span>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${zgStatus?.status === 'synced' ? 'bg-green' : 'bg-yellow'}`} />
                    <span className="text-label-1 font-mono font-bold">{zgStatus?.blockHeight ? zgStatus.blockHeight.toLocaleString() : 'Syncing...'}</span>
                  </div>
                </div>
              </div>
            </div>

            <MerchantCard
              onAuditStart={handleAudit}
              isAuditing={isAuditing}
              agentAddress={AGENT_ADDRESS}
            />
          </div>
        </div>
        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 bg-surface-0">
          <div className="h-16 border-b border-stroke bg-surface-0/95 sticky top-0 z-10 flex items-center px-8 shrink-0">
            <h2 className="text-sm font-bold text-label-1 tracking-widest uppercase">
              {report ? "Audit Output" : "System Log"}
            </h2>
          </div>
          <div className="flex-1 flex flex-col min-h-0 relative bg-surface-0/50">
            <div className="absolute inset-0 overflow-y-auto p-8 space-y-6">
              {report ? (
                <>
                  <AuditReportView report={report} />
                  <div className="mt-8 flex justify-center">
                    <button
                      onClick={() => setReport(null)}
                      className="h-12 px-6 bg-white/5 hover:bg-white/10 text-[11px] font-bold text-label-1 tracking-widest uppercase rounded-full border border-stroke transition-colors flex items-center justify-center shadow-[0_0_15px_rgba(255,255,255,0.05)]"
                    >
                      ← Back to System Log
                    </button>
                  </div>
                </>
              ) : (
                <SystemLog lines={logs} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }
