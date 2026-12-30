# PaperTrail Order Tracker

PaperTrail is a small order-tracking app for a document-processing team. It helps staff see which orders need attention, record progress, and answer customer status questions without exposing internal order details.

## Screenshots

The screenshots below are from the running app and use the supplied sample data.

### Operations dashboard

![PaperTrail operations dashboard](./public/papertrail-dashboard.png)

### Customer status page

![PaperTrail customer status page](./public/papertrail-customer-status.png)

## Run locally

Requires Node.js and npm. From the project directory:

```bash
npm install
npm run dev
npm test
```

Open `http://localhost:3000`. Run `npm test` in a second terminal while the development server is running.

## Technology and design

| Technology | Where it is used | Why it fits this project |
| --- | --- | --- |
| Next.js App Router | `src/app/` pages and `src/app/api/` endpoints | Keeps the customer and operations pages alongside their server endpoints in one small app. |
| React | Dashboard and customer forms | Provides interactive filters, order actions, and status lookup. |
| TypeScript | UI, API handlers, and `src/lib/domain.ts` | Makes stages, services, and order-status rules explicit and easier to change safely. |
| SQLite with `better-sqlite3` | `src/lib/database.ts` | Stores the orders and audit history in a simple relational database without a separate database server. |
| Vitest | `src/lib/domain.test.ts` | Tests date calculations, stage rules, and the priority ranking. |
| ESLint | Project lint command | Checks code against the project’s Next.js lint rules. |

### Request flow

- The operations page loads orders from `/api/orders`. Search and filters help staff find an order; each valid action is checked by the server before it is saved.
- A successful move, hold, or resume updates the order and adds its actor, timestamp, action, and details to history in one SQLite transaction.
- The customer page sends a reference and email to `/api/customer/status`. The server normalizes the values and returns only the current stage and a customer-friendly status when they match.
- On first run, an empty database is initialized from `orders.json`. The local SQLite database is intentionally ignored by Git; the sample JSON is the source data for a fresh clone.

### Project map

```text
src/app/                 Operations and customer pages, shared styles, API routes
src/app/api/             Order, history, and customer-status endpoints
src/lib/domain.ts        Working-day dates, stage labels, status and priority rules
src/lib/database.ts      SQLite schema, sample-data initialization and queries
src/lib/domain.test.ts   Focused tests for the order-domain rules
orders.json              The supplied 12-order sample dataset
public/                  Screenshots included in this README
scripts/                 PDF guide generation script
PaperTrail-Website-Guide.pdf  A short guide to the interface
```

## Business rules and decisions

- The comparison date is `2027-01-11`, set once as `TODAY` in `src/lib/domain.ts`. This keeps results comparable with the take-home scenario.
- A service due date counts Monday to Friday; day one is the first working day after receipt. Public holidays are ignored. A hold does not extend the due date because the task does not define that behavior.
- Orders move through Received, Documents checked, Submitted, Issued, and Delivered. A hold requires a reason and records the stage to return to. Delivered orders cannot move or be held.
- Staff provide a name for order actions. Customer email matching ignores case and surrounding spaces.
- The customer status response deliberately excludes customer name, service, due date, hold reason, and internal history.
- The assignment data has no cancellation or failure stage, courier assignments, vehicle locations, or physical-stock data. Related dashboard counts remain zero, and the inventory view summarizes orders by service rather than physical stock.

## Daily priority list

The dashboard shows up to ten actionable orders. Delivered and on-hold orders are left out because staff cannot work on them now. Remaining orders are ranked late first, at-risk second, and on-track last. Within each group, the earliest service due date comes first; the customer's `neededBy` date and then reference provide stable tie-breaks.

This is a useful starting point, not a complete staffing model. It can rank a blocked order above one that staff can actually finish, and it does not account for differences in effort. Before adding more rules, I would ask the operations lead how blockers, customer deadlines, and estimated work time should affect the queue, and how much capacity should mean.

## Tests and checks

```bash
npm test
npm run lint
npm run build
```

The tests focus on working-day calculations, late and at-risk classification, legal stage progression, and priority ordering including held/delivered exclusions and the ten-order limit.

## Learning and AI use

I used `better-sqlite3` for the first time. I learned its prepared-statement and transaction APIs from its documentation, then used them for order queries and atomic order/history updates. Its native Node installation behavior was the part that took the most investigation.

AI helped with an initial project structure and implementation drafts. I checked the date calculations, stage transitions, email normalization, and server-side action validation against the assignment. I also changed the generic history actor to a required staff name so each recorded action has a useful attribution.

## What is not included

This is a take-home demo: it has no login or role permissions, and it does not track couriers, vehicles, or physical inventory. Those would need requirements and real data before they could be implemented meaningfully. The required 3–5 minute walkthrough video still needs to be recorded. Estimated time spent: about five hours.
