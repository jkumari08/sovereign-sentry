/**
 * ADI Foundation — Testnet chain definition + payment helpers.
 *
 * Chain ID:  99999
 * RPC:       https://rpc.ab.testnet.adifoundation.ai/
 * Native:    $ADI
 *
 * Users pay 1 $ADI to trigger an audit. This module defines the chain
 * for Viem and exposes helpers to build + verify payment transactions.
 */

import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  parseEther,
  formatEther,
  type Hex,
  type TransactionReceipt,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

// ── Chain definition ─────────────────────────────────────────────────────

export const adiTestnet = defineChain({
  id: 99999,
  name: "ADI Testnet",
  nativeCurrency: {
    name: "ADI",
    symbol: "ADI",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: ["https://rpc.ab.testnet.adifoundation.ai/"],
    },
  },
  blockExplorers: {
    default: {
      name: "ADI Explorer",
      url:
        process.env.NEXT_PUBLIC_ADI_EXPLORER_URL ??
        "https://explorer.testnet.adifoundation.ai",
    },
  },
  testnet: true,
});

// ── Clients ──────────────────────────────────────────────────────────────

const rpcUrl =
  process.env.NEXT_PUBLIC_ADI_RPC_URL ??
  "https://rpc.ab.testnet.adifoundation.ai/";

export function getADIPublicClient() {
  return createPublicClient({
    chain: adiTestnet,
    transport: http(rpcUrl),
  });
}

export function getADIWalletClient() {
  const pk = process.env.AGENT_PRIVATE_KEY as Hex | undefined;
  if (!pk) throw new Error("AGENT_PRIVATE_KEY not set");
  const account = privateKeyToAccount(pk);
  return createWalletClient({
    account,
    chain: adiTestnet,
    transport: http(rpcUrl),
  });
}

// ── Constants ────────────────────────────────────────────────────────────

export const AUDIT_PRICE_ADI = "1"; // 1 $ADI per audit
export const ADI_EXPLORER =
  process.env.NEXT_PUBLIC_ADI_EXPLORER_URL ??
  "https://explorer.testnet.adifoundation.ai";

// ── Payment helpers ──────────────────────────────────────────────────────

export interface ADIPaymentRequest {
  to: Hex;
  amount: string;
  memo?: string;
}

export interface ADIPaymentResult {
  txHash: Hex;
  receipt: TransactionReceipt;
  explorerUrl: string;
  amountADI: string;
}

/**
 * Verify an ADI payment was sent to the expected recipient with
 * at least the required value.
 */
export async function verifyADIPayment(
  txHash: Hex,
  expectedTo: Hex,
  minimumADI: string = AUDIT_PRICE_ADI
): Promise<{ valid: boolean; reason?: string }> {
  const client = getADIPublicClient();

  try {
    const [tx, receipt] = await Promise.all([
      client.getTransaction({ hash: txHash }),
      client.getTransactionReceipt({ hash: txHash }),
    ]);

    if (receipt.status !== "success") {
      return { valid: false, reason: "Transaction reverted" };
    }

    if (tx.to?.toLowerCase() !== expectedTo.toLowerCase()) {
      return { valid: false, reason: "Wrong recipient" };
    }

    const sent = parseFloat(formatEther(tx.value));
    const required = parseFloat(minimumADI);
    if (sent < required) {
      return {
        valid: false,
        reason: `Insufficient: sent ${sent} ADI, required ${required} ADI`,
      };
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: "Transaction not found on ADI Testnet" };
  }
}

/**
 * Verify an ADI payment on-chain. Used by the audit route.
 * Attempts real RPC verification, falls back gracefully if ADI testnet is down.
 */
export async function verifyADIPaymentOnChain(
  txHash: string
): Promise<{ valid: boolean; reason?: string; blockNumber?: string }> {
  try {
    const client = getADIPublicClient();

    const receiptPromise = client.getTransactionReceipt({
      hash: txHash as Hex,
    });

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("ADI RPC timeout (5s)")), 5000)
    );

    const receipt = await Promise.race([receiptPromise, timeout]);

    if (receipt.status === "success") {
      return {
        valid: true,
        blockNumber: receipt.blockNumber.toString(),
      };
    }

    return { valid: false, reason: "Transaction reverted on ADI Testnet" };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    if (msg.includes("could not be found") || msg.includes("not found")) {
      return { valid: false, reason: "Transaction pending or not yet indexed" };
    }
    return {
      valid: false,
      reason: `ADI verification skipped: ${msg.slice(0, 50)}`,
    };
  }
}

/**
 * Build the explorer URL for a given tx hash.
 */
export function adiExplorerTxUrl(txHash: string): string {
  return `${ADI_EXPLORER}/tx/${txHash}`;
}
