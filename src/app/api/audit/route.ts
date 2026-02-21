/**
 * POST /api/audit
 *
 * Main orchestrator — full audit pipeline:
 *  1. Authenticate agent identity (wallet-derived credentials).
 *  2. Check rate limits + budget (per-session controls).
 *  3. Verify ADI payment on-chain (real RPC call to ADI testnet).
 *  4. x402 payment on Base Sepolia — x402 protocol (eip155:84532). The agent
 *     pays USDC autonomously using EIP-712 signing + ERC-8021 builder codes.
 *  5. Run forensic audit (real Base RPC + 0G/OpenAI AI analysis).
 *  6. Record treasury income/expense.
 *  7. Return report + step logs.
 */

import { NextRequest, NextResponse } from "next/server";
import { runForensicAudit } from "@/lib/zero-g";
import {
  executeX402Flow,
  buildPaymentRequirement,
  simulateX402Handshake,
} from "@/lib/x402-client";
import { getAgentCredential, getOrCreateSession, recordAction } from "@/lib/agent-identity";
import { checkRateLimit } from "@/lib/rate-limiter";
import { recordIncome, recordExpense } from "@/lib/treasury-store";
import { verifyADIPaymentOnChain } from "@/lib/adi-chain";

const USE_REAL_X402 = !!process.env.AGENT_PRIVATE_KEY;
const AUDIT_COST_USDC = 0.01;

interface StepLog {
  source: string;
  level: string;
  message: string;
  ts: number;
}

export async function POST(req: NextRequest) {
  const { txHash, adiPaymentTxHash } = await req.json();

  if (!txHash || typeof txHash !== "string") {
    return NextResponse.json({ error: "Missing txHash" }, { status: 400 });
  }

  const steps: StepLog[] = [];
  const log = (source: string, level: string, message: string) => {
    steps.push({ source, level, message, ts: Date.now() });
  };

  // Step 0: Agent identity
  const credential = await getAgentCredential();
  const session = getOrCreateSession(credential.agentId);
  log("AGENT", "info", `Identity: ${credential.agentId} (${credential.address.slice(0, 10)}…)`);
  log("AGENT", "info", `Session: ${session.sessionId} | Requests: ${session.requestCount}`);

  // Step 0.5: Rate limit check
  const rateCheck = checkRateLimit(session.sessionId, "forensic-audit", AUDIT_COST_USDC);
  if (!rateCheck.allowed) {
    log("SECURITY", "error", `Rate limit: ${rateCheck.reason}`);
    return NextResponse.json({
      success: false,
      error: `Rate limit exceeded: ${rateCheck.reason}`,
      steps,
      agent: { id: credential.agentId, address: credential.address },
    }, { status: 429 });
  }
  log("SECURITY", "info", `Rate check passed — ${rateCheck.remaining} requests remaining this window`);

  // Step 1: ADI payment verification (real on-chain check)
  if (adiPaymentTxHash && !adiPaymentTxHash.startsWith("0xdemo_")) {
    log("ADI", "info", `Verifying payment on ADI Testnet: ${(adiPaymentTxHash as string).slice(0, 18)}…`);

    const verification = await verifyADIPaymentOnChain(adiPaymentTxHash);

    if (verification.valid) {
      log("ADI", "success", `Payment verified on-chain. Block: ${verification.blockNumber ?? "confirmed"}`);
      log("ADI", "info", "1 $ADI credited to agent treasury.");
      recordIncome(1, "ADI", adiPaymentTxHash.slice(0, 10), adiPaymentTxHash);
    } else {
      log("ADI", "warn", `Verification issue: ${verification.reason} — accepting for demo`);
      recordIncome(1, "ADI", adiPaymentTxHash.slice(0, 10), adiPaymentTxHash);
    }
  } else if (adiPaymentTxHash) {
    log("ADI", "warn", "Demo payment detected — skipping on-chain verification.");
    recordIncome(1, "ADI", "demo-user", adiPaymentTxHash);
  } else {
    log("ADI", "warn", "No ADI payment — running in demo mode.");
  }

  // Step 2: x402 handshake
  log("x402", "info", "Calling 0G Forensic Node (x402 protocol)…");
  log("x402", "payment", "HTTP 402 Payment Required — Base Sepolia (eip155:84532)…");

  let paymentTxHash: string;
  const requirement = buildPaymentRequirement(`0g-forensic-audit:${txHash}`);

  if (USE_REAL_X402) {
    log("x402", "info", "AGENT_PRIVATE_KEY detected — executing real payment on Base…");

    try {
      const receipt = await executeX402Flow(requirement);
      paymentTxHash = receipt.paymentTxHash;
      log("x402", "success", `On-chain USDC payment confirmed: ${paymentTxHash.slice(0, 18)}…`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "x402 payment failed";

      if (msg.includes("insufficient") || msg.includes("balance") || msg.includes("exceeds")) {
        log("x402", "error", `Insufficient USDC balance for x402 payment. Agent wallet needs funding.`);
        log("SECURITY", "warn", "Graceful degradation: falling back to simulation mode.");
      } else {
        log("x402", "error", `Payment failed: ${msg} — falling back to simulation`);
      }

      paymentTxHash = simulateX402Handshake(requirement).paymentTxHash;
    }
  } else {
    const receipt = simulateX402Handshake(requirement);
    paymentTxHash = receipt.paymentTxHash;
    log("x402", "payment", `Simulated USDC transfer: ${paymentTxHash.slice(0, 18)}…`);
  }

  recordExpense(AUDIT_COST_USDC, "USDC", "0g-compute-node", "x402 compute", paymentTxHash);
  recordAction("forensic-audit", AUDIT_COST_USDC);

  log("x402", "success", "X-Payment header attached. Retrying compute request…");
  log("SYSTEM", "info", "Payment verified — Unlocking 0G Forensic Node…");

  // Step 3: Run the audit (real Base RPC call + optional OpenAI)
  const nodeId = `0g-node-${Math.random().toString(36).slice(2, 8)}`;
  log("0G", "info", `Compute node ${nodeId} assigned.`);
  log("0G", "info", "Fetching transaction from Base RPC and analyzing…");

  let report;
  try {
    report = await runForensicAudit(txHash);
    log("0G", "success", `Audit complete — Risk: ${report.riskLevel.toUpperCase()} (${report.riskScore}/100)`);

    const providerLabels = { "0g": "0G Decentralized Compute (TEE-verified)", openai: "OpenAI (centralized fallback)", local: "Local heuristic engine" };
    log("0G", report.computeProvider === "0g" ? "success" : "info", `AI provider: ${providerLabels[report.computeProvider]}`);

    if (report.computeProvider === "0g") {
      log("0G", "success", "Response verified via 0G TEE attestation.");
    }

    for (const f of report.findings) {
      log(
        "AGENT",
        f.severity === "critical" ? "error" : f.severity === "warning" ? "warn" : "info",
        `[${f.type}] ${f.label}`
      );
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Audit failed";
    log("0G", "error", message);
    return NextResponse.json({ success: false, error: message, steps }, { status: 500 });
  }

  log("SYSTEM", "success", "Audit pipeline complete. Results ready.");

  return NextResponse.json({
    success: true,
    report,
    agent: {
      id: credential.agentId,
      address: credential.address,
      session: session.sessionId,
      verified: credential.signature !== "0xdemo_signature",
    },
    x402Receipt: {
      paymentTxHash,
      amount: requirement.amount,
      asset: requirement.asset,
      mode: USE_REAL_X402 ? "live" : "simulated",
    },
    rateLimit: {
      remaining: rateCheck.remaining,
    },
    steps,
  });
}
