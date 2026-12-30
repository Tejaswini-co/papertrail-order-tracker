import { NextResponse } from "next/server";
import { listOrderHistory } from "@/lib/database";

export async function GET() {
  return NextResponse.json(listOrderHistory());
}
