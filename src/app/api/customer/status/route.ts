import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/database";
import { STAGE_LABELS, type Service, type Stage } from "@/lib/domain";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const reference = (searchParams.get("reference") || "").trim().toUpperCase();
  const email = (searchParams.get("email") || "").trim().toLowerCase();

  if (!reference || !email) {
    return NextResponse.json({ error: "Reference and email are required" }, { status: 400 });
  }

  const order = db.prepare("SELECT * FROM orders WHERE reference = ?").get(reference) as
    | {
        reference: string;
        email: string;
        service: Service;
        receivedOn: string;
        stage: Stage;
      }
    | undefined;

  if (!order || order.email.trim().toLowerCase() !== email) {
    return NextResponse.json({ error: "No matching order was found" }, { status: 404 });
  }

  const stageText: Record<Stage, string> = {
    RECEIVED: "We have received your order.",
    DOCS_CHECKED: "Your documents have been checked.",
    SUBMITTED: "Your application has been submitted.",
    ISSUED: "Your document has been issued.",
    DELIVERED: "Your document has been delivered.",
    ON_HOLD: "Your order is currently waiting for information or a review.",
  };

  return NextResponse.json({
    reference: order.reference,
    status: stageText[order.stage],
    stage: STAGE_LABELS[order.stage],
  });
}
