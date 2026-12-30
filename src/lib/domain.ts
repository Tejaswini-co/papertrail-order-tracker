export type Service = "POLICE_CERT" | "APOSTILLE" | "FINGERPRINT";
export type Stage =
  | "RECEIVED"
  | "DOCS_CHECKED"
  | "SUBMITTED"
  | "ISSUED"
  | "DELIVERED"
  | "ON_HOLD";

export type OrderStatus = "late" | "at-risk" | "on-track";
export type PriorityOrder = {
  reference: string;
  stage: Stage;
  dueDate: string;
  neededBy: string | null;
  status: OrderStatus;
};

export const TODAY = "2027-01-11";

export const SERVICE_TARGET_DAYS: Record<Service, number> = {
  POLICE_CERT: 10,
  APOSTILLE: 7,
  FINGERPRINT: 3,
};

export const STAGES: Exclude<Stage, "ON_HOLD">[] = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
];

export const STAGE_LABELS: Record<Stage, string> = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};

export function parseDate(value: string): Date {
  return new Date(`${value}T12:00:00`);
}

export function formatDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addWorkingDays(start: string, count: number): string {
  const date = parseDate(start);
  let remaining = count;
  while (remaining > 0) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) remaining -= 1;
  }
  return formatDate(date);
}

export function getDueDate(receivedOn: string, service: Service): string {
  return addWorkingDays(receivedOn, SERVICE_TARGET_DAYS[service]);
}

export function getOrderStatus(
  stage: Stage,
  dueDate: string,
  today = TODAY,
): OrderStatus {
  if (stage === "DELIVERED") return "on-track";
  if (dueDate < today) return "late";

  const riskEnd = addWorkingDays(today, 2);
  if (dueDate <= riskEnd) return "at-risk";
  return "on-track";
}

export function getPriorityOrders<T extends PriorityOrder>(
  orders: readonly T[],
  limit = 10,
): T[] {
  const urgencyRank: Record<OrderStatus, number> = {
    late: 0,
    "at-risk": 1,
    "on-track": 2,
  };

  return [...orders]
    .filter((order) => order.stage !== "DELIVERED" && order.stage !== "ON_HOLD")
    .sort((a, b) =>
      urgencyRank[a.status] - urgencyRank[b.status] ||
      a.dueDate.localeCompare(b.dueDate) ||
      (a.neededBy ?? "9999-12-31").localeCompare(b.neededBy ?? "9999-12-31") ||
      a.reference.localeCompare(b.reference),
    )
    .slice(0, Math.max(0, limit));
}

export function getNextStage(
  stage: Exclude<Stage, "ON_HOLD">,
): Exclude<Stage, "ON_HOLD"> | null {
  const index = STAGES.indexOf(stage);
  if (index < 0 || index === STAGES.length - 1) return null;
  return STAGES[index + 1];
}
