import Database from "better-sqlite3";
import path from "node:path";
import sampleOrders from "../../orders.json";
import {
  getDueDate,
  getOrderStatus,
  type Service,
  type Stage,
} from "./domain";

const dbPath = path.join(process.cwd(), "papertrail.sqlite");
export const db = new Database(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS orders (
    reference TEXT PRIMARY KEY,
    customerName TEXT NOT NULL,
    email TEXT NOT NULL,
    service TEXT NOT NULL,
    receivedOn TEXT NOT NULL,
    stage TEXT NOT NULL,
    stageSince TEXT NOT NULL,
    neededBy TEXT,
    heldFrom TEXT,
    holdReason TEXT
  );
  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT NOT NULL,
    actor TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    FOREIGN KEY (reference) REFERENCES orders(reference)
  );
`);

const count = db.prepare("SELECT COUNT(*) AS count FROM orders").get() as {
  count: number;
};

if (count.count === 0) {
  const insert = db.prepare(`
    INSERT INTO orders (
      reference, customerName, email, service, receivedOn, stage,
      stageSince, neededBy, heldFrom, holdReason
    ) VALUES (
      @reference, @customerName, @email, @service, @receivedOn, @stage,
      @stageSince, @neededBy, @heldFrom, @holdReason
    )
  `);

  const seed = db.transaction(() => {
    for (const order of sampleOrders) insert.run(order);
  });
  seed();
}

export function listOrders(stage?: string, status?: string) {
  let where = "";
  const parameters: string[] = [];

  if (stage && stage !== "ALL") {
    where += " WHERE stage = ?";
    parameters.push(stage);
  }

  const query = `SELECT * FROM orders${where} ORDER BY
    CASE WHEN stage = 'DELIVERED' THEN 1 ELSE 0 END,
    receivedOn ASC,
    reference ASC`;
  const rows = db.prepare(query).all(...parameters) as Array<{
    reference: string;
    customerName: string;
    email: string;
    service: Service;
    receivedOn: string;
    stage: Stage;
    stageSince: string;
    neededBy: string | null;
    heldFrom: Stage | null;
    holdReason: string | null;
  }>;

  const withDetails = rows.map((order) => {
    const dueDate = getDueDate(order.receivedOn, order.service);
    return { ...order, dueDate, status: getOrderStatus(order.stage, dueDate) };
  });

  if (status && status !== "ALL") {
    return withDetails.filter((order) => order.status === status);
  }
  return withDetails;
}

export function getOrderHistory(reference: string) {
  return db
    .prepare(
      "SELECT * FROM history WHERE reference = ? ORDER BY createdAt DESC, id DESC",
    )
    .all(reference);
}

export function listOrderHistory() {
  return db
    .prepare(`
      SELECT history.reference, orders.customerName, history.action,
        history.details, history.actor, history.createdAt
      FROM history
      JOIN orders ON orders.reference = history.reference
      ORDER BY history.createdAt DESC, history.id DESC
    `)
    .all();
}
