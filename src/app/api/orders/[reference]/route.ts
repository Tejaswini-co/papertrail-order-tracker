import { NextRequest, NextResponse } from "next/server";
import { db, getOrderHistory } from "@/lib/database";
import { getNextStage, TODAY, type Stage } from "@/lib/domain";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ reference: string }> },
) {
  const { reference } = await params;
  const order = db.prepare("SELECT * FROM orders WHERE reference = ?").get(reference);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json({ order, history: getOrderHistory(reference) });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ reference: string }> },
) {
  const { reference } = await params;
  const body = await request.json();
  const action = body.action as "next" | "hold" | "resume";
  const actor = typeof body.actor === "string" ? body.actor.trim() : "";

  if (!actor) return NextResponse.json({ error: "Actor name is required" }, { status: 400 });

  const order = db.prepare("SELECT * FROM orders WHERE reference = ?").get(reference) as
    | { stage: Stage; heldFrom: Stage | null; holdReason: string | null }
    | undefined;
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  let details = "";
  let nextStage: Stage;

  if (action === "next") {
    if (order.stage === "ON_HOLD") {
      return NextResponse.json({ error: "Take the order off hold before moving it" }, { status: 400 });
    }
    const next = getNextStage(order.stage);
    if (!next) return NextResponse.json({ error: "Delivered orders cannot move" }, { status: 400 });
    nextStage = next;
    details = `Stage changed from ${order.stage} to ${nextStage}`;
  } else if (action === "hold") {
    if (order.stage === "DELIVERED") {
      return NextResponse.json({ error: "Delivered orders cannot be put on hold" }, { status: 400 });
    }
    if (order.stage === "ON_HOLD") {
      return NextResponse.json({ error: "Order is already on hold" }, { status: 400 });
    }
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!reason) return NextResponse.json({ error: "A hold reason is required" }, { status: 400 });
    nextStage = "ON_HOLD";
    details = `Put on hold from ${order.stage}: ${reason}`;
  } else if (action === "resume") {
    if (order.stage !== "ON_HOLD") {
      return NextResponse.json({ error: "Order is not on hold" }, { status: 400 });
    }
    if (!order.heldFrom) {
      return NextResponse.json({ error: "Held stage is missing" }, { status: 400 });
    }
    nextStage = order.heldFrom;
    details = `Taken off hold; returned to ${nextStage}`;
  } else {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const transaction = db.transaction(() => {
    if (action === "hold") {
      db.prepare(`
        UPDATE orders SET stage = ?, stageSince = ?, heldFrom = ?, holdReason = ? WHERE reference = ?
      `).run(nextStage, TODAY, order.stage, body.reason.trim(), reference);
    } else if (action === "resume") {
      db.prepare(`
        UPDATE orders SET stage = ?, stageSince = ?, heldFrom = NULL, holdReason = NULL WHERE reference = ?
      `).run(nextStage, TODAY, reference);
    } else {
      db.prepare("UPDATE orders SET stage = ?, stageSince = ? WHERE reference = ?")
        .run(nextStage, TODAY, reference);
    }
    db.prepare(`
      INSERT INTO history (reference, action, details, actor, createdAt)
      VALUES (?, ?, ?, ?, ?)
    `).run(reference, action, details, actor, new Date().toISOString());
  });
  transaction();

  return NextResponse.json({ ok: true });
}
