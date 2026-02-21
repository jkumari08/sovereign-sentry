"use client";

import { useEffect, useRef } from "react";

export interface LogLine {
  id: string;
  ts: number;
  source: "AGENT" | "SYSTEM" | "x402" | "ADI" | "0G" | "BASE" | "SECURITY";
  level: "info" | "warn" | "error" | "success" | "payment";
  message: string;
}

interface Props {
  lines: LogLine[];
  className?: string;
}

const SRC: Record<LogLine["source"], string> = {
  AGENT: "text-green",
  SYSTEM: "text-label-2",
  x402: "text-blue",
  ADI: "text-yellow",
  "0G": "text-purple",
  BASE: "text-blue",
  SECURITY: "text-red",
};

const LVL: Record<LogLine["level"], string> = {
  info: "text-label-2",
  warn: "text-yellow",
  error: "text-red",
  success: "text-green",
  payment: "text-blue",
};

export default function SystemLog({ lines, className = "" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current && (ref.current.scrollTop = ref.current.scrollHeight); }, [lines]);

  const t = (ts: number) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}:${d.getSeconds().toString().padStart(2, "0")}.${d.getMilliseconds().toString().padStart(3, "0")}`;
  };

  return (
    <div className={`flex flex-col bg-surface-1 border border-stroke rounded-[32px] overflow-hidden ${className}`}>
      <div className="flex items-center justify-between h-16 px-6 border-b border-stroke bg-surface-2/30">
        <div className="flex items-center gap-3">
          <span className="text-base font-bold tracking-tight text-label-1">Event Log</span>
          <span className="text-[13px] text-label-3 font-mono">x402 handshake / agent activity</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-green shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse" />
          <span className="text-[13px] font-semibold text-label-2 tabular">{lines.length} events</span>
        </div>
      </div>

      <div ref={ref} className="flex-1 overflow-y-auto p-6 font-mono text-[13px] leading-[24px]">
        {lines.length === 0 && (
          <div className="text-label-4 py-4">
            <p className="font-medium">Agent initialized. Submit a transaction hash to begin.</p>
          </div>
        )}
        {lines.map((l) => (
          <div key={l.id} className="flex gap-[6px] hover:bg-white/5 p-2 -mx-2 rounded-xl transition-colors">
            <span className="text-label-4 w-[100px] shrink-0 tabular">{t(l.ts)}</span>
            <span className={`w-[80px] shrink-0 font-bold tracking-widest uppercase text-[11px] mt-0.5 ${SRC[l.source]}`}>{l.source}</span>
            <span className={`font-medium ${LVL[l.level]}`}>{l.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
