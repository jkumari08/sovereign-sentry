import { NextRequest, NextResponse } from "next/server";
import { fiatToToken, tokenToFiat, getTokenPrice } from "@/lib/price-feed";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode") ?? "tokenPrice";
  const token = searchParams.get("token") ?? "ADI";
  const fiat = (searchParams.get("fiat") ?? "USD") as "USD" | "AED";

  if (mode === "fiatToToken") {
    const amount = parseFloat(searchParams.get("amount") ?? "1");
    return NextResponse.json(fiatToToken(amount, fiat, token));
  }

  if (mode === "tokenToFiat") {
    const amount = parseFloat(searchParams.get("amount") ?? "1");
    return NextResponse.json(tokenToFiat(amount, token, fiat));
  }

  return NextResponse.json({
    token,
    fiat,
    price: getTokenPrice(token, fiat),
    timestamp: Date.now(),
  });
}
