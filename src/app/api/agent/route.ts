import { NextResponse } from "next/server";
import { getAgentCredential, getOrCreateSession } from "@/lib/agent-identity";
import { getSessionStats, RATE_LIMIT_DEFAULTS } from "@/lib/rate-limiter";

export async function GET() {
  const credential = await getAgentCredential();
  const session = getOrCreateSession(credential.agentId);
  const stats = getSessionStats(session.sessionId);

  return NextResponse.json({
    credential: {
      agentId: credential.agentId,
      address: credential.address,
      name: credential.name,
      version: credential.version,
      capabilities: credential.capabilities,
      issuedAt: credential.issuedAt,
      verified: credential.signature !== "0xdemo_signature",
    },
    session: {
      ...session,
      stats,
    },
    limits: {
      maxRequestsPerMinute: RATE_LIMIT_DEFAULTS.maxRequestsPerMinute,
      maxSpendPerSession: `$${RATE_LIMIT_DEFAULTS.maxSpendPerSessionUSDC}`,
      maxSpendPerRequest: `$${RATE_LIMIT_DEFAULTS.maxSpendPerRequestUSDC}`,
      allowedActions: RATE_LIMIT_DEFAULTS.allowedActions,
    },
    mode: process.env.AGENT_PRIVATE_KEY ? "live" : "demo",
  });
}
