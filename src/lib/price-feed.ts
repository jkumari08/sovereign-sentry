/**
 * Fiat ↔ ADI price conversion.
 *
 * For hackathon: uses hardcoded rates with realistic jitter.
 * In production, replace with CoinGecko / Chainlink oracle.
 */

export interface PriceQuote {
  fiatAmount: number;
  fiatCurrency: "USD" | "AED";
  tokenAmount: number;
  tokenSymbol: string;
  rate: number;
  expiresAt: number;
}

const BASE_RATES: Record<string, Record<string, number>> = {
  ADI: { USD: 0.42, AED: 1.54 },
  USDC: { USD: 1.0, AED: 3.67 },
};

const AED_USD = 3.6725;

function jitter(base: number, pct = 0.02): number {
  return base * (1 + (Math.random() - 0.5) * pct);
}

export function getTokenPrice(
  token: string,
  fiatCurrency: "USD" | "AED" = "USD"
): number {
  const rates = BASE_RATES[token.toUpperCase()];
  if (!rates) return 0;
  return jitter(rates[fiatCurrency] ?? rates.USD * AED_USD);
}

export function fiatToToken(
  fiatAmount: number,
  fiatCurrency: "USD" | "AED",
  token: string
): PriceQuote {
  const rate = getTokenPrice(token, fiatCurrency);
  const tokenAmount = rate > 0 ? fiatAmount / rate : 0;

  return {
    fiatAmount,
    fiatCurrency,
    tokenAmount: Math.round(tokenAmount * 1e6) / 1e6,
    tokenSymbol: token.toUpperCase(),
    rate,
    expiresAt: Date.now() + 30_000,
  };
}

export function tokenToFiat(
  tokenAmount: number,
  token: string,
  fiatCurrency: "USD" | "AED" = "USD"
): { fiatAmount: number; fiatCurrency: string; rate: number } {
  const rate = getTokenPrice(token, fiatCurrency);
  return {
    fiatAmount: Math.round(tokenAmount * rate * 100) / 100,
    fiatCurrency,
    rate,
  };
}

export const SUPPORTED_FIATS = ["USD", "AED"] as const;
export const SUPPORTED_TOKENS = ["ADI", "USDC"] as const;
