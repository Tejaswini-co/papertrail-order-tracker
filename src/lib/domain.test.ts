import { describe, expect, it } from "vitest";
import {
  addWorkingDays,
  getDueDate,
  getNextStage,
  getPriorityOrders,
  getOrderStatus,
  TODAY,
} from "./domain";

describe("working-day due dates", () => {
  it("counts Monday to Friday and ignores weekends", () => {
    expect(addWorkingDays("2027-01-08", 3)).toBe("2027-01-13");
  });

  it("uses each service target", () => {
    expect(getDueDate("2026-12-24", "POLICE_CERT")).toBe("2027-01-07");
    expect(getDueDate("2027-01-07", "FINGERPRINT")).toBe("2027-01-12");
  });
});

describe("order status", () => {
  it("marks a passed due date late", () => {
    expect(getOrderStatus("SUBMITTED", "2027-01-08", TODAY)).toBe("late");
  });

  it("marks due today or within two working days at risk", () => {
    expect(getOrderStatus("RECEIVED", "2027-01-11", TODAY)).toBe("at-risk");
    expect(getOrderStatus("RECEIVED", "2027-01-13", TODAY)).toBe("at-risk");
  });

  it("never marks delivered orders late", () => {
    expect(getOrderStatus("DELIVERED", "2026-12-01", TODAY)).toBe("on-track");
  });
});

describe("stage movement", () => {
  it("moves one stage at a time", () => {
    expect(getNextStage("RECEIVED")).toBe("DOCS_CHECKED");
    expect(getNextStage("ISSUED")).toBe("DELIVERED");
  });

  it("rejects movement after delivery", () => {
    expect(getNextStage("DELIVERED")).toBeNull();
  });
});

describe("priority queue", () => {
  it("ranks urgent actionable orders first, excludes held and delivered orders, and limits the result", () => {
    const orders = [
      { reference: "PT-4", stage: "RECEIVED" as const, dueDate: "2027-01-14", neededBy: null, status: "at-risk" as const },
      { reference: "PT-3", stage: "RECEIVED" as const, dueDate: "2027-01-12", neededBy: null, status: "on-track" as const },
      { reference: "PT-2", stage: "ON_HOLD" as const, dueDate: "2027-01-08", neededBy: null, status: "late" as const },
      { reference: "PT-1", stage: "RECEIVED" as const, dueDate: "2027-01-08", neededBy: null, status: "late" as const },
      { reference: "PT-5", stage: "DELIVERED" as const, dueDate: "2027-01-01", neededBy: null, status: "on-track" as const },
    ];

    expect(getPriorityOrders(orders, 3).map((order) => order.reference)).toEqual([
      "PT-1",
      "PT-4",
      "PT-3",
    ]);
  });

  it("uses the customer's needed-by date and reference to break due-date ties", () => {
    const orders = [
      { reference: "PT-3", stage: "RECEIVED" as const, dueDate: "2027-01-12", neededBy: "2027-01-20", status: "at-risk" as const },
      { reference: "PT-2", stage: "RECEIVED" as const, dueDate: "2027-01-12", neededBy: "2027-01-15", status: "at-risk" as const },
      { reference: "PT-1", stage: "RECEIVED" as const, dueDate: "2027-01-12", neededBy: "2027-01-15", status: "at-risk" as const },
    ];

    expect(getPriorityOrders(orders).map((order) => order.reference)).toEqual([
      "PT-1",
      "PT-2",
      "PT-3",
    ]);
  });

  it("returns no more than ten actionable orders by default", () => {
    const orders = Array.from({ length: 12 }, (_, index) => ({
      reference: `PT-${String(index + 1).padStart(4, "0")}`,
      stage: "RECEIVED" as const,
      dueDate: `2027-01-${String(index + 1).padStart(2, "0")}`,
      neededBy: null,
      status: "on-track" as const,
    }));

    expect(getPriorityOrders(orders)).toHaveLength(10);
  });
});
