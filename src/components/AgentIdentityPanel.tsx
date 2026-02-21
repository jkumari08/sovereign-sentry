"use client";

import { useState, useEffect } from "react";

interface AgentInfo {
  credential: {
    agentId: string;
    address: string;
    name: string;
    version: string;
    capabilities: string[];
    verified: boolean;
  };
  session: {
    sessionId: string;
    requestCount: number;
    totalSpent: string;
    lastAction: string;
  };
  limits: {
    maxRequestsPerMinute: number;
    maxSpendPerSession: string;
    maxSpendPerRequest: string;
    allowedActions: string[];
  };
  mode: "live" | "demo";
}

export default function AgentIdentityPanel({ refreshTrigger = 0 }: { refreshTrigger?: number }) {
  const [info, setInfo] = useState<AgentInfo | null>(null);

  useEffect(() => {
    fetch("/api/agent")
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => { });
  }, [refreshTrigger]);

  if (!info) return null;

  return (
    <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden relative group">
      <div className="absolute inset-0 bg-card-glow opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
      <div className="px-6 h-16 flex items-center justify-between border-b border-stroke bg-surface-2/30">
        <span className="text-base font-bold tracking-tight text-label-1">Agent Identity</span>
        <span
          className={`px-3 py-1 text-xs font-bold rounded-full border ${info.credential.verified
            ? "bg-green/10 text-green border-green/20"
            : "bg-yellow/10 text-yellow border-yellow/20"
            }`}
        >
          {info.credential.verified ? "VERIFIED" : "DEMO"}
        </span>
      </div>
      <div className="divide-y divide-stroke text-[13px] p-2">
        <Row label="Agent ID" value={info.credential.agentId} mono />
        <Row
          label="Wallet"
          value={`${info.credential.address.slice(0, 6)}…${info.credential.address.slice(-4)}`}
          mono
        />
        <Row label="Version" value={info.credential.version} />
        <Row label="Session" value={info.session.sessionId} mono />
        <Row
          label="Requests"
          value={String(info.session.requestCount)}
        />
        <Row
          label="Spent"
          value={`${info.session.totalSpent} USDC`}
          color="text-red"
        />

        {/* Capabilities */}
        <div className="px-4 py-4">
          <span className="text-label-3 font-medium">Capabilities</span>
          <div className="flex flex-wrap gap-2 mt-2">
            {info.credential.capabilities.map((c) => (
              <span
                key={c}
                className="px-2.5 py-1 bg-white/5 border border-white/10 text-label-1 text-xs font-medium rounded-full"
              >
                {c}
              </span>
            ))}
          </div>
        </div>

        {/* Security limits */}
        <div className="px-4 py-4">
          <span className="text-label-3 font-medium">Security Limits</span>
          <div className="mt-2 space-y-1.5 text-xs font-mono">
            <p className="text-label-2">
              Rate: {info.limits.maxRequestsPerMinute} req/min
            </p>
            <p className="text-label-2">
              Budget: {info.limits.maxSpendPerSession}/session
            </p>
            <p className="text-label-2">
              Per-req: {info.limits.maxSpendPerRequest}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  mono,
  color = "text-label-1",
}: {
  label: string;
  value: string;
  mono?: boolean;
  color?: string;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="text-label-3 font-medium">{label}</span>
      <span className={`${mono ? "font-mono" : "font-medium"} ${color} text-[13px]`}>
        {value}
      </span>
    </div>
  );
}
