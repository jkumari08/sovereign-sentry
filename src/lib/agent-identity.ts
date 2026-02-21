/**
 * Verifiable Agent Identity — wallet-based credential system.
 *
 * Each agent instance has a deterministic identity derived from its
 * private key. This module generates and verifies agent credentials
 * without exposing the key.
 */

import { type Hex, type Address, keccak256, toHex, toBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";

export interface AgentCredential {
  agentId: string;
  address: Address;
  publicKey: string;
  name: string;
  version: string;
  capabilities: string[];
  issuedAt: number;
  signature: Hex;
}

export interface AgentSession {
  sessionId: string;
  agentId: string;
  startedAt: number;
  requestCount: number;
  totalSpent: string;
  lastAction: string;
}

const AGENT_NAME = "Vigil Sovereign Sentry";
const AGENT_VERSION = "1.0.0";
const CAPABILITIES = [
  "tx-forensics",
  "risk-scoring",
  "x402-payment",
  "erc8021-tagging",
];

const g = globalThis as unknown as {
  __agentCredential?: AgentCredential | null;
  __agentSession?: AgentSession | null;
};
let _credential: AgentCredential | null = g.__agentCredential ?? null;

export async function getAgentCredential(): Promise<AgentCredential> {
  if (_credential) return _credential;

  const pk = process.env.AGENT_PRIVATE_KEY as Hex | undefined;
  if (!pk) {
    return getDemoCredential();
  }

  const account = privateKeyToAccount(pk);
  const agentId = keccak256(toHex(toBytes(account.address))).slice(0, 18);

  const message = JSON.stringify({
    agentId,
    name: AGENT_NAME,
    version: AGENT_VERSION,
    capabilities: CAPABILITIES,
  });

  const signature = await account.signMessage({ message });

  _credential = {
    agentId,
    address: account.address,
    publicKey: account.publicKey,
    name: AGENT_NAME,
    version: AGENT_VERSION,
    capabilities: CAPABILITIES,
    issuedAt: Date.now(),
    signature,
  };
  g.__agentCredential = _credential;

  return _credential;
}

function getDemoCredential(): AgentCredential {
  const demoAddr = "0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18" as Address;
  const agentId = keccak256(toHex(toBytes(demoAddr))).slice(0, 18);

  return {
    agentId,
    address: demoAddr,
    publicKey: "0x04demo...public_key",
    name: AGENT_NAME,
    version: AGENT_VERSION,
    capabilities: CAPABILITIES,
    issuedAt: Date.now(),
    signature: "0xdemo_signature" as Hex,
  };
}

let _session: AgentSession | null = g.__agentSession ?? null;

export function getOrCreateSession(agentId: string): AgentSession {
  if (!_session || _session.agentId !== agentId) {
    _session = {
      sessionId: `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      agentId,
      startedAt: Date.now(),
      requestCount: 0,
      totalSpent: "0.00",
      lastAction: "initialized",
    };
    g.__agentSession = _session;
  }
  return _session;
}

export function recordAction(
  action: string,
  costUSDC: number = 0
): AgentSession {
  if (!_session) throw new Error("No active session");
  _session.requestCount += 1;
  _session.totalSpent = (
    parseFloat(_session.totalSpent) + costUSDC
  ).toFixed(4);
  _session.lastAction = action;
  return _session;
}

export function getAgentIdShort(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
