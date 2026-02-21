/**
 * POST /api/adi-verify
 *
 * Verify an ADI testnet payment on-chain via RPC.
 * Falls back gracefully if ADI testnet is unreachable.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyADIPaymentOnChain, adiExplorerTxUrl } from "@/lib/adi-chain";

export async function POST(req: NextRequest) {
  const { txHash } = await req.json();

  if (!txHash) {
    return NextResponse.json({ error: "Missing txHash" }, { status: 400 });
  }

  const result = await verifyADIPaymentOnChain(txHash);

  return NextResponse.json({
    ...result,
    txHash,
    explorerUrl: adiExplorerTxUrl(txHash),
  });
}
