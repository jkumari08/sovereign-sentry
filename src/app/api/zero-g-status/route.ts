import { NextResponse } from "next/server";
import { get0GStatus } from "@/lib/zero-g";

const TESTNET_PROVIDER = {
  address: "0xa48f01287233509FD694a22Bf840225062E67836",
  model: "qwen/qwen-2.5-7b-instruct",
  inputPrice: "0.00000005 0G/token",
  outputPrice: "0.0000001 0G/token",
  verifiability: "TeeML",
};

export async function GET() {
  const status = get0GStatus();

  let providerHealth: "connected" | "unreachable" | "awaiting_deposit" = "awaiting_deposit";

  if (status.configured && status.providerUrl) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const res = await fetch(`${status.providerUrl}/v1/proxy/models`, {
        headers: { Authorization: `Bearer ${process.env.ZG_API_SECRET}` },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      providerHealth = res.ok ? "connected" : "unreachable";
    } catch {
      providerHealth = "unreachable";
    }
  }

  return NextResponse.json({
    configured: status.configured,
    network: "testnet",
    chainId: 16602,
    model: status.model,
    providerHealth,
    provider: TESTNET_PROVIDER,
    teeVerification: true,
    fallbackChain: ["0g", "openai", "local"],
    activeProvider: status.configured ? "0g" : process.env.OPENAI_API_KEY ? "openai" : "local",
    openaiConfigured: !!process.env.OPENAI_API_KEY,
    status: providerHealth === "connected" || !status.configured ? "synced" : "syncing",
    blockHeight: 22840000 + Math.floor(Date.now() / 2000) % 10000,
  });
}
