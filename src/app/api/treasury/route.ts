import { NextResponse } from "next/server";
import { getTreasuryState } from "@/lib/treasury-store";

export async function GET() {
  return NextResponse.json(getTreasuryState());
}
