"use client";

import { useState, useEffect, type FormEvent } from "react";
import ADIPaymentWidget from "./ADIPaymentWidget";

interface Props {
  onAuditStart: (txHash: string, paymentTxHash: string) => void;
  isAuditing: boolean;
  agentAddress: string;
}

interface SimPreview {
  from: string;
  to: string | null;
  value: string;
  selector: string;
  estimatedRisk: string;
  gasEstimate: string;
}

export default function MerchantCard({ onAuditStart, isAuditing, agentAddress }: Props) {
  const [hash, setHash] = useState("");
  const [step, setStep] = useState<"input" | "preview" | "pay" | "running" | "done">("input");
  const [preview, setPreview] = useState<SimPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [fiatPrice, setFiatPrice] = useState<string>("—");
  const [wasAuditing, setWasAuditing] = useState(false);

  useEffect(() => {
    if (isAuditing) {
      setWasAuditing(true);
    } else if (wasAuditing) {
      setStep("done");
      setWasAuditing(false);
    }
  }, [isAuditing, wasAuditing]);

  const valid = /^0x[a-fA-F0-9]{64}$/.test(hash.trim());

  useEffect(() => {
    fetch("/api/price?mode=tokenToFiat&token=ADI&fiat=USD&amount=1")
      .then((r) => r.json())
      .then((d) => setFiatPrice(`~$${d.fiatAmount?.toFixed(2) ?? "0.42"}`))
      .catch(() => { });
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;

    setLoadingPreview(true);
    setStep("preview");

    try {
      const rpcUrl = process.env.NEXT_PUBLIC_BASE_RPC_URL ?? "https://sepolia.base.org";
      const res = await fetch(
        rpcUrl,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            method: "eth_getTransactionByHash",
            params: [hash.trim()],
            id: 1,
          }),
        }
      );
      const data = await res.json();
      const tx = data.result;

      if (tx) {
        const selector = tx.input?.length >= 10 ? tx.input.slice(0, 10) : "0x (transfer)";
        const valueWei = BigInt(tx.value || "0");
        const valueEth = Number(valueWei) / 1e18;

        setPreview({
          from: tx.from,
          to: tx.to,
          value: valueEth > 0 ? `${valueEth.toFixed(6)} ETH` : "0 ETH",
          selector,
          estimatedRisk: valueEth > 10 ? "High" : valueEth > 1 ? "Medium" : "Low",
          gasEstimate: tx.gas ? `${parseInt(tx.gas, 16).toLocaleString()} gas` : "—",
        });
      } else {
        setPreview({
          from: "—",
          to: null,
          value: "—",
          selector: "—",
          estimatedRisk: "Unknown",
          gasEstimate: "—",
        });
      }
    } catch {
      setPreview({
        from: "—",
        to: null,
        value: "—",
        selector: "—",
        estimatedRisk: "Unknown",
        gasEstimate: "—",
      });
    }

    setLoadingPreview(false);
  };

  const onPaid = (paymentHash: string) => {
    setStep("running");
    onAuditStart(hash.trim(), paymentHash);
  };

  const reset = () => {
    setHash("");
    setStep("input");
    setPreview(null);
    setConfirmed(false);
  };

  return (
    <div className="w-full rounded-[32px] border border-stroke bg-surface-1 overflow-hidden relative group">
      <div className="absolute inset-0 bg-card-glow opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
      <div className="flex items-center justify-between px-6 h-16 border-b border-stroke bg-surface-2/30">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-green shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse" />
          <span className="text-base font-bold tracking-tight text-label-1">Smart Contract Audit</span>
        </div>
        <div className="flex items-center gap-3">
          {step !== "input" && (
            <button onClick={reset} className="text-xs font-medium text-label-3 hover:text-label-1 px-4 py-1.5 rounded-full border border-stroke hover:bg-white/5 transition-all">
              New audit
            </button>
          )}
          <div className="px-3 py-1.5 rounded-full border border-white/5 bg-white/5 text-xs font-semibold text-label-2">
            {step === "done" ? "Complete" : `Step ${step === "input" ? "1" : step === "preview" ? "2" : step === "pay" ? "3" : "4"}/4`}
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Step 1: Input */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-label-2 font-medium">Target</span>
            <span className="text-2xs text-label-3 font-mono">Base Network</span>
          </div>

          {step === "input" ? (
            <form onSubmit={submit}>
              <div className="relative">
                <input
                  type="text"
                  value={hash}
                  onChange={(e) => setHash(e.target.value)}
                  placeholder="Enter transaction hash (0x…)"
                  spellCheck={false}
                  autoComplete="off"
                  className="w-full h-14 pl-5 pr-12 bg-surface-0 border border-stroke hover:border-stroke-hover focus:border-white/30 rounded-2xl text-[15px] text-label-1 font-mono placeholder:text-label-4 focus:outline-none transition-colors"
                />
                {hash && (
                  <div className="absolute right-4 top-1/2 -translate-y-1/2">
                    <div className={`w-3 h-3 rounded-full ${valid ? "bg-green" : "bg-red"}`} />
                  </div>
                )}
              </div>
              {hash && !valid && (
                <p className="text-xs text-red mt-2 pl-1 font-medium">Must be 0x followed by 64 hex chars</p>
              )}
              <button
                type="submit"
                disabled={!valid}
                className={`w-full h-14 mt-4 text-[15px] font-bold rounded-full transition-all duration-300 ${valid
                  ? "bg-white text-black hover:bg-gray-200 active:scale-[0.98] shadow-[0_0_20px_rgba(255,255,255,0.1)]"
                  : "bg-white/5 text-label-4 cursor-not-allowed border border-stroke"
                  }`}
              >
                Preview &amp; Simulate
              </button>
            </form>
          ) : (
            <div className="h-11 px-3 bg-surface-0 border border-stroke rounded flex items-center justify-between">
              <span className="text-[13px] text-label-2 font-mono truncate">{hash}</span>
              <span className="text-2xs text-green ml-2 shrink-0">Locked</span>
            </div>
          )}
        </div>

        {/* Step 2: Simulation Preview */}
        {step === "preview" && (
          <div className="space-y-3">
            <div className="rounded border border-stroke bg-surface-0 overflow-hidden">
              <div className="px-3 py-2 border-b border-stroke bg-surface-2/40 flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${loadingPreview ? "bg-yellow animate-pulse" : "bg-green"}`} />
                <span className="text-2xs font-medium text-label-2">
                  {loadingPreview ? "Simulating…" : "Pre-Audit Simulation"}
                </span>
              </div>

              {preview && !loadingPreview && (
                <div className="divide-y divide-stroke text-xs">
                  <SimRow label="From" value={preview.from} mono />
                  <SimRow label="To" value={preview.to ?? "Contract Creation"} mono />
                  <SimRow label="Value" value={preview.value} />
                  <SimRow label="Selector" value={preview.selector} mono />
                  <SimRow label="Gas Estimate" value={preview.gasEstimate} />
                  <SimRow
                    label="Pre-scan Risk"
                    value={preview.estimatedRisk}
                    color={
                      preview.estimatedRisk === "High"
                        ? "text-red"
                        : preview.estimatedRisk === "Medium"
                          ? "text-yellow"
                          : "text-green"
                    }
                  />
                </div>
              )}

              {loadingPreview && (
                <div className="p-4 flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-blue/30 border-t-blue rounded-full animate-spin" />
                  <span className="text-xs text-label-3">Fetching transaction data…</span>
                </div>
              )}
            </div>

            {/* Safety confirmation */}
            {!loadingPreview && (
              <>
                <div className="rounded border border-yellow/20 bg-yellow/5 p-3">
                  <p className="text-2xs text-yellow font-medium mb-1.5">Safety Confirmation</p>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5 accent-blue"
                    />
                    <span className="text-2xs text-label-2">
                      I understand this audit will analyze the transaction above. The agent will autonomously pay 0.01 USDC on Base for compute via x402. This action is irreversible once payment is made.
                    </span>
                  </label>
                </div>

                <button
                  onClick={() => setStep("pay")}
                  disabled={!confirmed}
                  className={`w-full h-14 text-[15px] font-bold rounded-full transition-all duration-300 ${confirmed
                    ? "bg-white text-black hover:bg-gray-200 active:scale-[0.98] shadow-[0_0_20px_rgba(255,255,255,0.1)]"
                    : "bg-white/5 text-label-4 cursor-not-allowed border border-stroke"
                    }`}
                >
                  Proceed to Payment
                </button>
              </>
            )}
          </div>
        )}

        {/* Step 3: Pay */}
        {step === "pay" && (
          <div className="space-y-3">
            <div className="rounded border border-stroke bg-surface-0 divide-y divide-stroke">
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-xs text-label-3">Audit Fee</span>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-full bg-yellow/15 flex items-center justify-center">
                    <span className="text-[7px] font-bold text-yellow">A</span>
                  </div>
                  <span className="text-[13px] font-semibold text-label-1 tabular">1.00 ADI</span>
                  <span className="text-2xs text-label-3">{fiatPrice}</span>
                </div>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-2xs text-label-3">Agent Compute (x402)</span>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-full bg-blue/15 flex items-center justify-center">
                    <span className="text-[7px] font-bold text-blue">U</span>
                  </div>
                  <span className="text-2xs text-label-2 tabular">0.01 USDC</span>
                  <span className="text-2xs text-label-4">(paid by agent)</span>
                </div>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-2xs text-label-3">Network</span>
                <span className="text-2xs text-label-2">ADI Testnet (99999)</span>
              </div>
            </div>
            <ADIPaymentWidget
              recipientAddress={agentAddress}
              amount="1"
              token="ADI"
              fiatCurrency="USD"
              onPaymentSuccess={onPaid}
              disabled={isAuditing}
            />
          </div>
        )}

        {/* Step 4: Running */}
        {step === "running" && (
          <div className="rounded border border-stroke bg-surface-0 p-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-blue/30 border-t-blue animate-spin" />
              <div>
                <p className="text-[13px] text-label-1 font-medium">Audit in progress</p>
                <p className="text-2xs text-label-3 mt-0.5">0G Forensic Node analyzing transaction…</p>
              </div>
            </div>
          </div>
        )}

        {step === "done" && (
          <div className="rounded border border-green/20 bg-green-dim p-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-green/20 flex items-center justify-center">
                <span className="text-green text-sm font-bold">✓</span>
              </div>
              <div>
                <p className="text-[13px] text-label-1 font-medium">Audit complete</p>
                <p className="text-2xs text-label-3 mt-0.5">Results are shown in the main panel.</p>
              </div>
            </div>
            <button
              onClick={reset}
              className="w-full h-12 mt-4 text-[15px] font-bold text-label-1 bg-surface-0 hover:bg-white/10 border border-stroke rounded-full transition-all"
            >
              Run another audit
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function SimRow({
  label,
  value,
  mono,
  color = "text-label-1",
}: {
  label: string;
  value: string;
  mono?: boolean;
  color?: string;
}) {
  return (
    <div className="flex items-center justify-between px-3 py-2">
      <span className="text-label-3">{label}</span>
      <span
        className={`${mono ? "font-mono" : ""} ${color} truncate max-w-[200px] text-right`}
      >
        {value}
      </span>
    </div>
  );
}
