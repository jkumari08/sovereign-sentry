"use client";

import { useState, useCallback, useEffect } from "react";

type Status = "idle" | "confirming" | "pending" | "done" | "error";
type PaymentMethod = "wallet" | "qr" | "address";

interface Props {
  recipientAddress: string;
  amount?: string;
  token?: "ADI" | "USDC";
  fiatCurrency?: "USD" | "AED";
  onPaymentSuccess: (txHash: string) => void;
  onPaymentError?: (error: string) => void;
  onStatusChange?: (status: Status) => void;
  disabled?: boolean;
}

const ADI_CHAIN_ID = 99999;
const ADI_RPC = "https://rpc.ab.testnet.adifoundation.ai/";
const ADI_EXPLORER =
  process.env.NEXT_PUBLIC_ADI_EXPLORER_URL ??
  "https://explorer.testnet.adifoundation.ai";

// Mock ERC-20 contract addresses on ADI Testnet
const TOKEN_CONTRACTS: Record<string, string> = {
  USDC: "0x0000000000000000000000000000000000000001",
};

export default function ADIPaymentWidget({
  recipientAddress,
  amount = "1",
  token = "ADI",
  fiatCurrency = "USD",
  onPaymentSuccess,
  onPaymentError,
  onStatusChange,
  disabled = false,
}: Props) {
  const [status, setStatus] = useState<Status>("idle");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hasWallet, setHasWallet] = useState<boolean | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("wallet");
  const [fiatValue, setFiatValue] = useState<string>("—");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    setHasWallet(!!w.ethereum);
    if (!w.ethereum) setMethod("address");
  }, []);

  useEffect(() => {
    fetch(`/api/price?mode=tokenToFiat&token=${token}&fiat=${fiatCurrency}&amount=${amount}`)
      .then((r) => r.json())
      .then((d) => setFiatValue(`${d.fiatAmount?.toFixed(2) ?? "—"} ${fiatCurrency}`))
      .catch(() => setFiatValue("—"));
  }, [amount, token, fiatCurrency]);

  const updateStatus = useCallback(
    (s: Status) => {
      setStatus(s);
      onStatusChange?.(s);
    },
    [onStatusChange]
  );

  const pay = useCallback(async () => {
    updateStatus("confirming");
    setErr(null);
    try {
      const ethereum = (
        window as unknown as Record<string, unknown>
      ).ethereum as {
        request: (a: {
          method: string;
          params?: unknown[];
        }) => Promise<unknown>;
      } | undefined;
      if (!ethereum) throw new Error("No wallet detected. Use QR or address fallback.");

      const accounts = (await ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      if (!accounts.length) throw new Error("No account connected");

      const chainHex = (await ethereum.request({
        method: "eth_chainId",
      })) as string;
      if (parseInt(chainHex, 16) !== ADI_CHAIN_ID) {
        try {
          await ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: `0x${ADI_CHAIN_ID.toString(16)}` }],
          });
        } catch {
          await ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: `0x${ADI_CHAIN_ID.toString(16)}`,
                chainName: "ADI Testnet",
                rpcUrls: [ADI_RPC],
                nativeCurrency: { name: "ADI", symbol: "ADI", decimals: 18 },
                blockExplorerUrls: [ADI_EXPLORER],
              },
            ],
          });
        }
      }

      updateStatus("pending");

      let hash: string;

      if (token === "ADI") {
        const wei = BigInt(Math.floor(parseFloat(amount) * 1e18));
        hash = (await ethereum.request({
          method: "eth_sendTransaction",
          params: [
            {
              from: accounts[0],
              to: recipientAddress,
              value: `0x${wei.toString(16)}`,
              data: "0x",
            },
          ],
        })) as string;
      } else {
        const contractAddr = TOKEN_CONTRACTS[token];
        if (!contractAddr) throw new Error(`Unsupported token: ${token}`);

        const decimals = 6;
        const rawAmount = BigInt(Math.floor(parseFloat(amount) * 10 ** decimals));
        const transferSelector = "0xa9059cbb";
        const paddedTo = recipientAddress.slice(2).padStart(64, "0");
        const paddedAmount = rawAmount.toString(16).padStart(64, "0");
        const data = `${transferSelector}${paddedTo}${paddedAmount}`;

        hash = (await ethereum.request({
          method: "eth_sendTransaction",
          params: [
            {
              from: accounts[0],
              to: contractAddr,
              data,
            },
          ],
        })) as string;
      }

      setTxHash(hash);
      updateStatus("done");
      onPaymentSuccess(hash);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Payment failed";
      setErr(msg);
      updateStatus("error");
      onPaymentError?.(msg);
    }
  }, [recipientAddress, amount, token, onPaymentSuccess, onPaymentError, updateStatus]);

  const copyAddress = () => {
    navigator.clipboard.writeText(recipientAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const busy = status === "confirming" || status === "pending";

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
    `ethereum:${recipientAddress}@${ADI_CHAIN_ID}?value=${BigInt(Math.floor(parseFloat(amount) * 1e18)).toString()}`
  )}&bgcolor=0c0d12&color=e4e4ed`;

  return (
    <div className="space-y-3">
      {/* Fiat equivalent display */}
      <div className="flex items-center justify-between px-2 mb-2">
        <span className="text-[13px] font-semibold text-label-3 uppercase tracking-widest">
          Amount: <span className="text-label-1 font-bold">{amount} {token}</span>
        </span>
        <span className="text-[13px] font-semibold text-label-3 uppercase tracking-widest">
          ≈ <span className="text-label-1 font-bold">{fiatValue}</span>
        </span>
      </div>

      {/* Payment method tabs */}
      {hasWallet !== null && (
        <div className="flex gap-2 bg-surface-0/50 p-1.5 rounded-full border border-stroke">
          <MethodTab
            label="Wallet"
            active={method === "wallet"}
            onClick={() => setMethod("wallet")}
            disabled={!hasWallet}
          />
          <MethodTab
            label="QR Code"
            active={method === "qr"}
            onClick={() => setMethod("qr")}
          />
          <MethodTab
            label="Address"
            active={method === "address"}
            onClick={() => setMethod("address")}
          />
        </div>
      )}

      {/* Wallet method */}
      {method === "wallet" && (
        <button
          onClick={pay}
          disabled={disabled || busy}
          className={`w-full h-14 mt-4 text-[15px] font-bold rounded-full transition-all duration-300 ${status === "done"
              ? "bg-green/10 text-green border border-green/30"
              : status === "error"
                ? "bg-red/10 text-red border border-red/30 hover:bg-red/15"
                : disabled || busy
                  ? "bg-white/5 text-label-4 border border-stroke cursor-not-allowed"
                  : "bg-white text-black hover:bg-gray-200 active:scale-[0.98] shadow-[0_0_20px_rgba(255,255,255,0.1)]"
            }`}
        >
          {status === "idle" && (
            <span className="flex items-center justify-center gap-2">
              <TokenBadge symbol={token} />
              Pay {amount} {token}
            </span>
          )}
          {status === "confirming" && "Confirm in Wallet…"}
          {status === "pending" && (
            <span className="flex items-center justify-center gap-2">
              <Spinner /> Broadcasting…
            </span>
          )}
          {status === "done" && "Payment Confirmed ✓"}
          {status === "error" && "Retry Payment"}
        </button>
      )}

      {/* QR Code method */}
      {method === "qr" && (
        <div className="flex flex-col items-center gap-4 py-4 mt-2">
          <div className="bg-white p-3 rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt="Payment QR" width={180} height={180} />
          </div>
          <div className="text-center">
            <p className="text-[11px] font-bold tracking-widest uppercase text-label-3">Scan with mobile wallet</p>
            <p className="text-[13px] font-medium text-label-2 mt-1">
              Send {amount} {token} on ADI Testnet (Chain {ADI_CHAIN_ID})
            </p>
          </div>
          <button
            onClick={() => {
              const txh = prompt("Paste your transaction hash after sending:");
              if (txh && /^0x[a-fA-F0-9]{64}$/.test(txh)) {
                setTxHash(txh);
                updateStatus("done");
                onPaymentSuccess(txh);
              }
            }}
            className="text-[11px] font-bold tracking-widest uppercase text-label-2 hover:text-white transition-colors mt-2"
          >
            I&apos;ve sent the payment — enter tx hash
          </button>
        </div>
      )}

      {/* Address fallback */}
      {method === "address" && (
        <div className="space-y-4 mt-4">
          <div className="bg-surface-0 border border-stroke rounded-2xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-widest text-label-3 mb-2">Send to this address:</p>
            <div className="flex items-center gap-4">
              <code className="text-[13px] text-label-1 font-mono break-all flex-1 bg-white/5 p-3 rounded-xl border border-white/5">
                {recipientAddress}
              </code>
              <button
                onClick={copyAddress}
                className="shrink-0 px-4 py-3 bg-white/5 hover:bg-white/10 border border-stroke rounded-xl text-[13px] font-bold text-label-1 transition-colors"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="mt-4 flex items-center justify-between text-[13px] font-medium text-label-3 bg-surface-1 p-3 rounded-xl border border-stroke">
              <span>Network: <span className="text-label-1 font-bold">ADI Testnet</span></span>
              <span>Amount: <span className="text-label-1 font-bold">{amount} {token}</span></span>
            </div>
          </div>
          <button
            onClick={() => {
              const txh = prompt("Paste your transaction hash after sending:");
              if (txh && /^0x[a-fA-F0-9]{64}$/.test(txh)) {
                setTxHash(txh);
                updateStatus("done");
                onPaymentSuccess(txh);
              }
            }}
            className="w-full h-14 bg-white/5 hover:bg-white/10 text-[15px] text-label-1 font-bold rounded-full border border-stroke transition-colors mt-2"
          >
            Verify Payment
          </button>
        </div>
      )}

      {/* Transaction result */}
      {txHash && (
        <div className="flex items-center justify-between px-4 py-3 bg-green/10 rounded-2xl border border-green/20 mt-4">
          <span className="text-[11px] font-mono font-bold text-green truncate max-w-[220px]">
            {txHash}
          </span>
          <a
            href={`${ADI_EXPLORER}/tx/${txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold uppercase tracking-widest text-green hover:text-white transition-colors shrink-0 ml-4"
          >
            Explorer ↗
          </a>
        </div>
      )}
      {err && <p className="text-[13px] font-medium text-red px-2 mt-2">{err}</p>}
    </div>
  );
}

function TokenBadge({ symbol }: { symbol: string }) {
  const colors: Record<string, string> = {
    ADI: "bg-yellow/20 border-yellow/30 text-yellow",
    USDC: "bg-blue/20 border-blue/30 text-blue",
  };
  const c = colors[symbol] ?? colors.ADI;
  return (
    <div className={`w-[18px] h-[18px] rounded-full border flex items-center justify-center ${c}`}>
      <span className="text-[8px] font-bold">{symbol[0]}</span>
    </div>
  );
}

function MethodTab({
  label, active, onClick, disabled,
}: {
  label: string; active: boolean; onClick: () => void; disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex-1 py-2 rounded-full text-[11px] font-bold uppercase tracking-widest transition-colors ${active
          ? "bg-white text-surface-0 shadow-[0_0_15px_rgba(255,255,255,0.1)]"
          : disabled
            ? "text-label-4 cursor-not-allowed"
            : "text-label-3 hover:text-label-1 hover:bg-white/5"
        }`}
    >
      {label}
    </button>
  );
}

function Spinner() {
  return (
    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
  );
}
