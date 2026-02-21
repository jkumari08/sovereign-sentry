"use client";

import { useState } from "react";
import GlobalTicker from "@/components/GlobalTicker";
import Header from "@/components/Header";

interface MerchantConfig {
  name: string;
  receivingAddress: string;
  settlementToken: "ADI" | "USDC";
  pricingCurrency: "USD" | "AED";
  webhookUrl: string;
}

const DEFAULT_CONFIG: MerchantConfig = {
  name: "",
  receivingAddress: "",
  settlementToken: "ADI",
  pricingCurrency: "USD",
  webhookUrl: "",
};

export default function MerchantPage() {
  const [config, setConfig] = useState<MerchantConfig>(DEFAULT_CONFIG);
  const [saved, setSaved] = useState(false);
  const [showEmbed, setShowEmbed] = useState(false);
  const [testAmount, setTestAmount] = useState("10.00");
  const [testResult, setTestResult] = useState<string | null>(null);

  const isValid =
    config.name.length > 0 &&
    /^0x[a-fA-F0-9]{40}$/.test(config.receivingAddress);

  const update = (key: keyof MerchantConfig, value: string) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const save = () => {
    if (!isValid) return;
    localStorage.setItem("merchant_config", JSON.stringify(config));
    setSaved(true);
  };

  const embedCode = `<script src="https://your-domain.vercel.app/embed/adi-pay.js"></script>
<div
  id="adi-payment"
  data-recipient="${config.receivingAddress || "0x..."}"
  data-amount="1"
  data-token="${config.settlementToken}"
  data-currency="${config.pricingCurrency}"
  data-callback="/api/payment-callback"
></div>`;

  const fetchPrice = async () => {
    try {
      const res = await fetch(
        `/api/price?mode=fiatToToken&fiat=${config.pricingCurrency}&token=${config.settlementToken}&amount=${testAmount}`
      );
      const data = await res.json();
      setTestResult(
        `${testAmount} ${config.pricingCurrency} = ${data.tokenAmount} ${data.tokenSymbol} (rate: ${data.rate.toFixed(4)})`
      );
    } catch {
      setTestResult("Error fetching price");
    }
  };

  return (
    <div className="h-screen flex flex-col bg-surface-0 overflow-hidden">
      <GlobalTicker agentStatus="online" />
      <Header />

      <div className="flex-1 overflow-y-auto bg-surface-0/50">
        <div className="max-w-5xl mx-auto px-8 py-10 space-y-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-label-1">Merchant Setup</h1>
            <p className="text-sm text-label-3 mt-1 font-medium">
              Configure your payment acceptance on ADI Chain. Accept payments in AED or USD, settle in $ADI or ERC-20 tokens.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-5">
            {/* Configuration */}
            <div className="space-y-6">
              <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden relative group">
                <div className="absolute inset-0 bg-card-glow opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
                <div className="px-6 h-16 flex items-center border-b border-stroke bg-surface-2/30">
                  <span className="text-base font-bold tracking-tight text-label-1">Configuration</span>
                </div>
                <div className="p-6 space-y-6">
                  <Field label="Business Name" required>
                    <input
                      type="text"
                      value={config.name}
                      onChange={(e) => update("name", e.target.value)}
                      placeholder="Your business name"
                      className="w-full h-12 px-4 bg-surface-0 border border-stroke hover:border-stroke-hover focus:border-white/30 rounded-2xl text-[15px] font-medium text-label-1 placeholder:text-label-4 focus:outline-none transition-colors"
                    />
                  </Field>

                  <Field label="Receiving Address" required>
                    <input
                      type="text"
                      value={config.receivingAddress}
                      onChange={(e) => update("receivingAddress", e.target.value)}
                      placeholder="0x..."
                      spellCheck={false}
                      className="w-full h-12 px-4 bg-surface-0 border border-stroke hover:border-stroke-hover focus:border-white/30 rounded-2xl text-[15px] text-label-1 font-mono placeholder:text-label-4 focus:outline-none transition-colors"
                    />
                    {config.receivingAddress &&
                      !/^0x[a-fA-F0-9]{40}$/.test(config.receivingAddress) && (
                        <p className="text-xs font-medium text-red mt-2 pl-1">Invalid Ethereum address</p>
                      )}
                  </Field>

                  <Field label="Settlement Token">
                    <div className="flex gap-3">
                      <TokenOption
                        label="ADI (Native)"
                        active={config.settlementToken === "ADI"}
                        onClick={() => update("settlementToken", "ADI")}
                      />
                      <TokenOption
                        label="USDC (ERC-20)"
                        active={config.settlementToken === "USDC"}
                        onClick={() => update("settlementToken", "USDC")}
                      />
                    </div>
                  </Field>

                  <Field label="Pricing Currency">
                    <div className="flex gap-3">
                      <TokenOption
                        label="USD"
                        active={config.pricingCurrency === "USD"}
                        onClick={() => update("pricingCurrency", "USD")}
                      />
                      <TokenOption
                        label="AED"
                        active={config.pricingCurrency === "AED"}
                        onClick={() => update("pricingCurrency", "AED")}
                      />
                    </div>
                  </Field>

                  <Field label="Webhook URL (optional)">
                    <input
                      type="url"
                      value={config.webhookUrl}
                      onChange={(e) => update("webhookUrl", e.target.value)}
                      placeholder="https://your-api.com/payment-webhook"
                      className="w-full h-12 px-4 bg-surface-0 border border-stroke hover:border-stroke-hover focus:border-white/30 rounded-2xl text-[15px] font-medium text-label-1 placeholder:text-label-4 focus:outline-none transition-colors"
                    />
                  </Field>

                  <button
                    onClick={save}
                    disabled={!isValid}
                    className={`w-full h-14 text-[15px] font-bold rounded-full transition-all duration-300 ${saved
                      ? "bg-green/10 text-green border border-green"
                      : isValid
                        ? "bg-white text-black hover:bg-gray-200 active:scale-[0.98] shadow-[0_0_20px_rgba(255,255,255,0.1)]"
                        : "bg-white/5 text-label-4 cursor-not-allowed border border-stroke"
                      }`}
                  >
                    {saved ? "Configuration Saved ✓" : "Save Configuration"}
                  </button>
                </div>
              </div>

              {/* Price conversion test */}
              <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden">
                <div className="px-6 h-16 flex items-center border-b border-stroke bg-surface-2/30">
                  <span className="text-base font-bold tracking-tight text-label-1">Price Conversion Test</span>
                </div>
                <div className="p-6 space-y-4">
                  <div className="flex gap-3">
                    <input
                      type="number"
                      value={testAmount}
                      onChange={(e) => setTestAmount(e.target.value)}
                      className="flex-1 h-12 px-4 bg-surface-0 border border-stroke rounded-2xl text-[15px] text-label-1 font-mono focus:outline-none focus:border-white/30"
                    />
                    <span className="h-12 px-5 flex items-center font-bold bg-white/5 border border-stroke rounded-2xl text-[15px] text-label-2">
                      {config.pricingCurrency}
                    </span>
                    <button
                      onClick={fetchPrice}
                      className="h-12 px-6 font-bold bg-white text-black hover:bg-gray-200 border border-stroke rounded-full text-[15px] transition-all"
                    >
                      Convert
                    </button>
                  </div>
                  {testResult && (
                    <div className="px-4 py-3 bg-white/5 border border-stroke rounded-2xl">
                      <p className="text-[13px] text-green font-mono font-medium">{testResult}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Embed code + preview */}
            <div className="space-y-6">
              <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden relative group">
                <div className="px-6 h-16 flex items-center justify-between border-b border-stroke bg-surface-2/30">
                  <span className="text-base font-bold tracking-tight text-label-1">Embed Code</span>
                  <button
                    onClick={() => setShowEmbed(!showEmbed)}
                    className="text-xs font-semibold text-label-2 hover:text-white transition-colors"
                  >
                    {showEmbed ? "Hide" : "Show"}
                  </button>
                </div>
                {showEmbed && (
                  <div className="p-6">
                    <pre className="bg-surface-0 border border-stroke rounded-2xl p-4 text-xs font-mono text-label-2 overflow-x-auto whitespace-pre-wrap">
                      {embedCode}
                    </pre>
                    <button
                      onClick={() => navigator.clipboard.writeText(embedCode)}
                      className="mt-3 text-xs font-semibold text-label-2 hover:text-white transition-colors"
                    >
                      Copy to clipboard
                    </button>
                  </div>
                )}
              </div>

              {/* Integration checklist */}
              <div className="rounded-[32px] border border-stroke bg-surface-1 overflow-hidden">
                <div className="px-6 h-16 flex items-center border-b border-stroke bg-surface-2/30">
                  <span className="text-base font-bold tracking-tight text-label-1">Integration Checklist</span>
                </div>
                <div className="divide-y divide-stroke">
                  <CheckItem done={config.name.length > 0} label="Business name configured" />
                  <CheckItem done={/^0x[a-fA-F0-9]{40}$/.test(config.receivingAddress)} label="Receiving address set" />
                  <CheckItem done={true} label="Settlement token selected" />
                  <CheckItem done={true} label="Pricing currency selected" />
                  <CheckItem done={saved} label="Configuration saved" />
                  <CheckItem done={false} label="Webhook configured (optional)" />
                  <CheckItem done={false} label="Embed code integrated" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs text-label-2 font-medium mb-2 block">
        {label}
        {required && <span className="text-red ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

function TokenOption({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      type="button"
      className={`flex-1 h-12 text-[15px] font-bold rounded-full border transition-all ${active
        ? "bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.1)]"
        : "bg-white/5 border-stroke text-label-3 hover:text-white"
        }`}
    >
      {label}
    </button>
  );
}

function ApiEndpoint({
  method,
  path,
  desc,
}: {
  method: string;
  path: string;
  desc: string;
}) {
  return (
    <div className="bg-surface-0 border border-stroke rounded p-2.5">
      <div className="flex items-center gap-2 mb-1">
        <span
          className={`px-1.5 py-[1px] text-2xs font-bold rounded ${method === "GET"
            ? "bg-green-dim text-green"
            : "bg-blue-dim text-blue"
            }`}
        >
          {method}
        </span>
        <code className="text-2xs text-label-2 font-mono truncate">{path}</code>
      </div>
      <p className="text-2xs text-label-3">{desc}</p>
    </div>
  );
}

function CheckItem({ done, label }: { done: boolean; label: string }) {
  return (
    <div className="flex items-center gap-3 px-6 py-4">
      <div
        className={`w-5 h-5 rounded-full border flex items-center justify-center text-[10px] ${done
          ? "bg-green/10 border-green text-green shadow-[0_0_8px_rgba(16,185,129,0.5)]"
          : "bg-transparent border-stroke text-transparent"
          }`}
      >
        {done ? "✓" : ""}
      </div>
      <span className={`text-[15px] font-medium ${done ? "text-label-1" : "text-label-3"}`}>
        {label}
      </span>
    </div>
  );
}
