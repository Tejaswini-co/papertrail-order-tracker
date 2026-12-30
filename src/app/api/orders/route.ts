import { NextRequest, NextResponse } from "next/server";
import { listOrders } from "@/lib/database";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  return NextResponse.json(
    listOrders(searchParams.get("stage") || "ALL", searchParams.get("status") || "ALL"),
  );
}
