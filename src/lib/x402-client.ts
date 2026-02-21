/**
 * x402 Payment Client — Official x402 Protocol (Kite AI / Coinbase)
 *
 * Implements the x402 agent-native payment flow as specified at x402.org:
 *   1. Agent calls a protected API endpoint.
 *   2. Server returns HTTP 402 with PAYMENT-REQUIRED header (via @x402/next middleware).
 *   3. Agent signs a USDC transfer on Base Sepolia (eip155:84532) with ERC-8021 builder code.
 *   4. Agent retries with X-Payment header containing the tx hash.
 *   5. The x402 facilitator (x402.org/facilitator) verifies the payment.
 *
 * Server-side: @x402/next middleware + @x402/core + @x402/evm handle 402 responses
 * and payment verification via the facilitator.
 *
 * Client-side (this file): The agent autonomously detects 402, pays on-chain,
 * and retries — no human intervention required.
 */

import {
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
  encodeFunctionData,
  type Hex,
  type Address,
} from "viem";
import { base, baseSepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { wrapWithBuilderCode } from "./builder-codes";

// ── Types ────────────────────────────────────────────────────────────────

export interface X402PaymentRequirement {
  amount: string;
  asset: "USDC" | "ETH";
  decimals: number;
  network: "base" | "base-sepolia";
  recipient: Address;
  reason: string;
  nonce?: string;
}

export interface X402Receipt {
  paymentTxHash: Hex;
  requirement: X402PaymentRequirement;
  timestamp: number;
}

export interface X402FetchResult<T = unknown> {
  success: boolean;
  data?: T;
  receipt?: X402Receipt;
  error?: string;
}

// ── EIP-712 Domain & Types for x402 payment authorization ────────────────

const X402_DOMAIN = {
  name: "SovereignSentry_x402",
  version: "1",
  chainId: (process.env.NEXT_PUBLIC_BASE_RPC_URL?.includes("sepolia") ? 84532 : 8453),
} as const;

const X402_TYPES = {
  PaymentAuthorization: [
    { name: "recipient", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "asset", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "reason", type: "string" },
  ],
} as const;

// ── Chain config ─────────────────────────────────────────────────────────

const TARGET_CHAIN =
  process.env.NEXT_PUBLIC_BASE_RPC_URL?.includes("sepolia")
    ? baseSepolia
    : base;

const rpcUrl =
  process.env.NEXT_PUBLIC_BASE_RPC_URL ?? "https://mainnet.base.org";

const USDC_ADDRESS =
  (process.env.NEXT_PUBLIC_USDC_BASE as Address) ??
  "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

// Minimal ERC-20 ABI for transfer
const ERC20_TRANSFER_ABI = [
  {
    name: "transfer",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

// ── Clients (server-side) ────────────────────────────────────────────────

function getBaseClients() {
  const pk = process.env.AGENT_PRIVATE_KEY as Hex | undefined;
  if (!pk) throw new Error("AGENT_PRIVATE_KEY not set");

  const account = privateKeyToAccount(pk);

  const publicClient = createPublicClient({
    chain: TARGET_CHAIN,
    transport: http(rpcUrl),
  });

  const walletClient = createWalletClient({
    account,
    chain: TARGET_CHAIN,
    transport: http(rpcUrl),
  });

  return { publicClient, walletClient, account };
}

// ── Core x402 fetch ──────────────────────────────────────────────────────

/**
 * Make a request. If 402 is returned, handle payment autonomously and retry.
 * This is the top-level function the audit pipeline calls.
 */
export async function x402Fetch<T = unknown>(
  url: string,
  init?: RequestInit
): Promise<X402FetchResult<T>> {
  const firstAttempt = await fetch(url, init);

  if (firstAttempt.status !== 402) {
    const data = (await firstAttempt.json()) as T;
    return { success: firstAttempt.ok, data };
  }

  // Parse the 402 payment requirement
  const requirement: X402PaymentRequirement = await firstAttempt.json();

  // Sign EIP-712 authorization + execute on-chain payment
  const receipt = await executeX402Payment(requirement);

  // Retry with X-Payment header
  const retryRes = await fetch(url, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      "X-Payment": receipt.paymentTxHash,
    },
  });

  const data = (await retryRes.json()) as T;
  return {
    success: retryRes.ok,
    data,
    receipt,
  };
}

// ── Payment execution ────────────────────────────────────────────────────

async function executeX402Payment(
  req: X402PaymentRequirement
): Promise<X402Receipt> {
  const { publicClient, walletClient, account } = getBaseClients();

  // Step 1: Sign EIP-712 typed data (proof of intent)
  const amountRaw = parseUnits(req.amount, req.decimals);

  await walletClient.signTypedData({
    account,
    domain: {
      ...X402_DOMAIN,
      chainId: TARGET_CHAIN.id,
    },
    types: X402_TYPES,
    primaryType: "PaymentAuthorization",
    message: {
      recipient: req.recipient,
      amount: amountRaw,
      asset: USDC_ADDRESS,
      nonce: BigInt(req.nonce ?? "0"),
      reason: req.reason,
    },
  });

  // Step 2: Execute the USDC transfer on Base
  const nonce = await publicClient.getTransactionCount({
    address: account.address,
  });

  let txHash: Hex;

  if (req.asset === "USDC") {
    const transferData = encodeFunctionData({
      abi: ERC20_TRANSFER_ABI,
      functionName: "transfer",
      args: [req.recipient, amountRaw],
    });

    const dataWithBuilder = wrapWithBuilderCode(transferData);

    txHash = await walletClient.sendTransaction({
      to: USDC_ADDRESS,
      data: dataWithBuilder,
      account,
      chain: TARGET_CHAIN,
      nonce,
    });
  } else {
    const dataWithBuilder = wrapWithBuilderCode("0x");
    txHash = await walletClient.sendTransaction({
      to: req.recipient,
      value: amountRaw,
      data: dataWithBuilder,
      account,
      chain: TARGET_CHAIN,
      nonce,
    });
  }

  // Step 3: Wait for confirmation
  await publicClient.waitForTransactionReceipt({ hash: txHash });

  return {
    paymentTxHash: txHash,
    requirement: req,
    timestamp: Date.now(),
  };
}

/**
 * Direct x402 payment — used by the audit route instead of calling
 * localhost. This executes the real on-chain payment without HTTP roundtrip.
 */
export async function executeX402Flow(
  requirement: X402PaymentRequirement
): Promise<X402Receipt> {
  return executeX402Payment(requirement);
}

// ── Simulation (demo/hackathon mode) ─────────────────────────────────────

/**
 * Simulates the full x402 handshake without on-chain activity.
 * Returns realistic-looking data for the UI.
 */
export function simulateX402Handshake(
  requirement: X402PaymentRequirement
): X402Receipt {
  const mockHash = ("0x" +
    Array.from({ length: 64 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join("")) as Hex;

  return {
    paymentTxHash: mockHash,
    requirement,
    timestamp: Date.now(),
  };
}

/**
 * Build a standard 402 payment requirement for our auditor tool.
 */
export function buildPaymentRequirement(
  reason: string,
  amount = "0.01"
): X402PaymentRequirement {
  return {
    amount,
    asset: "USDC",
    decimals: 6,
    network: TARGET_CHAIN.id === 84532 ? "base-sepolia" : "base",
    recipient:
      (process.env.NEXT_PUBLIC_X402_RECIPIENT as Address) ??
      "0x0000000000000000000000000000000000000000",
    reason,
  };
}
