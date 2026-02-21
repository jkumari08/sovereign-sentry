# Vigil — The Sovereign Sentry

**Self-sustaining AI agent that audits smart contracts on Base.** Users pay in $ADI, the agent autonomously pays for compute via x402 (Kite AI on Base), and every transaction is tagged with ERC-8021 builder codes.

Built for **ETHDenver 2026 BUIDLathon**.

---

## Bounties

| Bounty | Track | What We Built |
|--------|-------|---------------|
| **ADI Foundation** ($3k) | Merchant Payments | Full payment widget with fiat↔ADI conversion, QR codes, wallet connect, address fallback, merchant config, and ERC-20 support |
| **Kite AI** ($10k) | Agent-Native Payments | x402 protocol on Base Sepolia (eip155:84532), EIP-712 signing, verifiable agent identity, rate limiting, and autonomous execution |
| **Base** ($10k) | Self-Sustaining Agents | Agent transacts on Base mainnet with ERC-8021 builder codes on every tx, treasury P/L dashboard, and compute-cost tracking |
| **0G Labs** ($7k) | Best DeFAI App | AI forensic analysis routed through 0G's decentralized compute network (TEE-verified inference), with OpenAI fallback, pre-execution simulation, risk explanations, and user safety confirmations |

---

## Architecture

```
User                    ADI Testnet (99999)              Base Mainnet
  │                          │                               │
  ├─ 1. Submit tx hash ──────┤                               │
  ├─ 2. Pre-audit simulation  │                               │
  ├─ 3. Safety confirmation   │                               │
  ├─ 4. Pay 1 ADI ──────────►│ (on-chain payment)            │
  │                          │                               │
  │    Agent (Vigil)         │                               │
  │    ├─ Verify identity    │                               │
  │    ├─ Check rate limits  │                               │
  │    ├─ Call 0G Node ──────┼── HTTP 402 ──────────────────►│
  │    ├─ Sign USDC (EIP-712)│                               │
  │    ├─ Pay 0.01 USDC ────┼───────────────────────────────►│ (x402 payment + ERC-8021)
  │    ├─ Retry with X-Payment header                        │
  │    └─ Return report      │                               │
  │                          │                               │
  └─ 5. View audit results   │                               │
```

### Key Components

- **`/api/audit`** — Main orchestrator: identity → rate limit → ADI verify → x402 handshake → forensic audit
- **`/api/agent`** — Agent identity endpoint (wallet-based credentials)
- **`/api/price`** — Fiat↔token price conversion (USD, AED)
- **`/api/treasury`** — Real-time treasury state (income, expenses, balances)
- **`/api/x402-tool`** — x402-gated compute endpoint (returns HTTP 402, requires payment)
- **`lib/x402-client.ts`** — Full x402 flow: detect 402, sign EIP-712, pay USDC on Base, retry
- **`lib/agent-identity.ts`** — Wallet-derived agent credentials with session tracking
- **`lib/rate-limiter.ts`** — Per-session rate limits, budget caps, action scoping
- **`lib/builder-codes.ts`** — ERC-8021 suffix appender for all Base transactions
- **`lib/zero-g.ts`** — Forensic analysis via 0G Compute Network (TEE-verified) → OpenAI fallback → local heuristics
- **`/api/zero-g-status`** — 0G Compute Network health check and provider info
- **`lib/price-feed.ts`** — Fiat↔ADI conversion with real-time rates

### Pages

| Route | Purpose |
|-------|---------|
| `/` | Terminal — Submit audit, view results, system logs |
| `/merchant` | Merchant config — Set receiving address, settlement token, pricing currency |
| `/treasury` | Treasury — P/L dashboard, balances, transaction ledger |

---

## Quick Start

```bash
# 1. Clone and install
git clone https://github.com/jkumari08/sovereign-sentry.git
cd sovereign-sentry
npm install

# 2. Configure environment
cp .env.local.example .env.local
# Edit .env.local with your keys (see below)

# 3. Run
npm run dev
# Open http://localhost:3000
```

### Environment Setup

| Variable | Required | Description |
|----------|----------|-------------|
| `AGENT_PRIVATE_KEY` | For live mode | Agent wallet private key (signs x402 payments on Base) |
| `NEXT_PUBLIC_X402_RECIPIENT` | For live mode | Address that receives x402 USDC payments |
| `NEXT_PUBLIC_BASE_RPC_URL` | Recommended | Base RPC (default: public endpoint, rate-limited) |
| `ZG_PROVIDER_URL` | For 0G compute | 0G provider service URL (from `0g-compute-cli inference list-providers`) |
| `ZG_API_SECRET` | For 0G compute | 0G API secret `app-sk-*` (from `0g-compute-cli inference get-secret`) |
| `ZG_MODEL` | Optional | 0G model name (default: `qwen-2.5-7b-instruct`) |
| `OPENAI_API_KEY` | Optional | Fallback AI analysis if 0G unavailable |

### 0G Compute Setup

The agent routes AI inference through 0G's decentralized compute network for TEE-verified analysis:

```bash
# 1. Get 0G testnet tokens
# Visit https://faucet.0g.ai

# 2. Install 0G CLI
pnpm add @0glabs/0g-serving-broker -g

# 3. Configure
0g-compute-cli setup-network          # choose testnet
0g-compute-cli login                   # enter wallet private key
0g-compute-cli deposit --amount 10     # fund your account

# 4. Connect to a provider
0g-compute-cli inference list-providers
0g-compute-cli inference acknowledge-provider --provider <PROVIDER_ADDRESS>
0g-compute-cli inference get-secret --provider <PROVIDER_ADDRESS>

# 5. Add to .env.local
# ZG_PROVIDER_URL=<provider url from list-providers>
# ZG_API_SECRET=app-sk-<secret from get-secret>
```

**Inference priority**: 0G (decentralized, TEE-verified) → OpenAI (centralized fallback) → Local heuristics

### Demo Mode

Without `AGENT_PRIVATE_KEY`, the app runs in **demo mode**:
- x402 payments are simulated (realistic mock data)
- ADI payments work with any wallet on testnet
- All UI features are functional
- Treasury tracks simulated transactions

### Live Mode

With `AGENT_PRIVATE_KEY` set:
- Agent autonomously signs real USDC transfers on Base
- All transactions include ERC-8021 builder code suffix
- Treasury reflects real on-chain activity
- Rate limits and budget caps enforce safety

---

## Testing

1. **Get ADI testnet tokens** — Request from ADI Foundation faucet/Discord
2. **Fund agent wallet** — Send ~$0.50 USDC + ~$0.10 ETH on Base
3. **Paste any Base tx hash** — Try: any transaction from [basescan.org](https://basescan.org)
4. **Complete the audit flow** — Simulation → Confirm → Pay ADI → View results

### Test Transaction Hashes

Any Base mainnet transaction hash will work. Browse [basescan.org](https://basescan.org) and copy any recent tx hash.

---

## Deployment (Vercel)

```bash
npm run build
npx vercel --prod
```

**Set these in Vercel → Settings → Environment Variables** (same as `.env.local`):

| Variable | Required for |
|----------|--------------|
| `AGENT_PRIVATE_KEY` | Live x402 payments |
| `NEXT_PUBLIC_X402_RECIPIENT` | Receiving address |
| `NEXT_PUBLIC_BASE_RPC_URL` | Base Sepolia RPC |
| `NEXT_PUBLIC_USDC_BASE` | USDC contract |
| `NEXT_PUBLIC_ADI_RPC_URL` | ADI payment verification |
| `OPENAI_API_KEY` | AI analysis fallback |
| `ZG_PROVIDER_URL` + `ZG_API_SECRET` | 0G inference (optional) |

**Notes:**
- No Edge middleware is used (all API routes run in Node.js), so no crypto/Node compatibility issues on Vercel.
- Treasury and rate limits are in-memory; they reset on cold starts. For a single-session demo this is fine.
- `vercel.json` sets `maxDuration: 30` for the audit route so long RPC/OpenAI calls don’t time out (Pro plan; Hobby has a 10s limit).

---

## Tech Stack

- **Next.js 14** — App Router, API routes
- **Tailwind CSS** — Utility-first styling
- **Viem** — Ethereum interactions (Base + ADI chains)
- **TypeScript** — Full type safety
- **0G Compute Network** — Decentralized TEE-verified AI inference (primary)
- **OpenAI** (optional) — Centralized AI fallback

---

## License

MIT
