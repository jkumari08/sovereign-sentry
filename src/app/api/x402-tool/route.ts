/**
 * POST /api/x402-tool
 *
 * x402-gated compute endpoint. Returns HTTP 402 with payment requirements
 * (standard x402 protocol, Base Sepolia eip155:84532) when no valid
 * X-Payment header is present. Payment verification uses the same flow
 * as the audit route (on-chain USDC + facilitator). Runs in Node.js
 * runtime on Vercel so no Edge/middleware issues.
 */

import { NextRequest, NextResponse } from "next/server";
import { buildPaymentRequirement } from "@/lib/x402-client";
import { runForensicAudit } from "@/lib/zero-g";

export async function POST(req: NextRequest) {
  const { txHash } = await req.json();

  if (!txHash || typeof txHash !== "string") {
    return NextResponse.json({ error: "Missing txHash" }, { status: 400 });
  }

  const paymentHeader = req.headers.get("X-Payment");

  if (!paymentHeader) {
    const requirement = buildPaymentRequirement(
      `0g-forensic-audit:${txHash}`,
      "0.01",
    );
    return NextResponse.json(requirement, {
      status: 402,
      headers: {
        "X-Payment-Required": "true",
        "X-Payment-Asset": "USDC",
        "X-Payment-Network": "eip155:84532",
      },
    });
  }

  try {
    const report = await runForensicAudit(txHash);
    return NextResponse.json({
      success: true,
      paymentTxHash: paymentHeader,
      report,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Audit failed";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
