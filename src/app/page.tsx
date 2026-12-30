"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getPriorityOrders,
  type OrderStatus,
  type Service,
  type Stage,
} from "@/lib/domain";

type Order = {
  reference: string;
  customerName: string;
  email: string;
  service: Service;
  receivedOn: string;
  stage: Stage;
  stageSince: string;
  neededBy: string | null;
  heldFrom: string | null;
  holdReason: string | null;
  dueDate: string;
  status: OrderStatus;
};

type HistoryItem = {
  action: string;
  details: string;
  actor: string;
  createdAt: string;
};

type AuditHistoryItem = HistoryItem & {
  reference: string;
  customerName: string;
};

async function fetchOrders(): Promise<Order[]> {
  const response = await fetch("/api/orders");
  if (!response.ok) throw new Error("Could not load orders");
  return response.json();
}

async function fetchAuditHistory(): Promise<AuditHistoryItem[]> {
  const response = await fetch("/api/history");
  if (!response.ok) throw new Error("Could not load order history");
  return response.json();
}

const stageLabels: Record<string, string> = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};

const menuDescriptions: Record<string, string> = {
  Dashboard: "A quick overview of order volume and progress.",
  Tracking: "Follow open orders as they move through processing.",
  Orders: "Search and manage every order in the system.",
  Courier: "Courier assignments and tracking numbers are not stored in this demo.",
  History: "Review the actions recorded for all orders.",
  Shipments: "Review orders marked as delivered.",
  Inventory: "See order volume by service; physical stock is not tracked.",
  "Fleet status": "Vehicle locations are not stored; view the current order workload.",
  Analytics: "Compare order counts by stage, service, and urgency.",
};

const menuItems = [
  ["Dashboard", "grid"],
  ["Tracking", "track"],
  ["Orders", "box"],
  ["Courier", "truck"],
  ["History", "clock"],
  ["Shipments", "ship"],
  ["Inventory", "list"],
  ["Fleet status", "pin"],
  ["Analytics", "chart"],
] as const;

export default function Home() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [auditHistory, setAuditHistory] = useState<AuditHistoryItem[]>([]);
  const [activeMenu, setActiveMenu] = useState("Dashboard");
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [resultFilter, setResultFilter] = useState("all");
  const [actor, setActor] = useState("");
  const [reason, setReason] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [message, setMessage] = useState("");

  const loadOrders = useCallback(async () => {
    try {
      setOrders(await fetchOrders());
    } catch {
      setMessage("Could not load orders. Please refresh and try again.");
    }
  }, []);

  async function openHistory(reference: string) {
    setSelected(reference);
    const response = await fetch(`/api/orders/${reference}`);
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "Could not load this order's history");
      return;
    }
    setHistory(data.history || []);
  }

  useEffect(() => {
    let cancelled = false;
    fetchOrders()
      .then((data) => {
        if (!cancelled) setOrders(data);
      })
      .catch(() => {
        if (!cancelled) setMessage("Could not load orders. Please refresh and try again.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activeMenu !== "History") return;
    let cancelled = false;
    fetchAuditHistory()
      .then((data) => {
        if (!cancelled) setAuditHistory(data);
      })
      .catch(() => {
        if (!cancelled) setMessage("Could not load order history. Please try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [activeMenu]);

  async function act(reference: string, action: "next" | "hold" | "resume") {
    setMessage("");
    if (!actor.trim()) {
      setMessage("Enter your name before making an order update.");
      return;
    }
    const response = await fetch(`/api/orders/${reference}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, actor: actor.trim(), reason }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error);
      return;
    }
    setReason("");
    await loadOrders();
    await openHistory(reference);
  }

  const counts = useMemo(() => ({
    total: orders.length,
    inProcess: orders.filter((order) => order.stage !== "DELIVERED" && order.stage !== "ON_HOLD").length,
    cancelled: 0,
    completed: orders.filter((order) => order.stage === "DELIVERED").length,
    pending: orders.filter((order) => order.stage !== "DELIVERED").length,
  }), [orders]);

  const priorityOrders = useMemo(() => getPriorityOrders(orders), [orders]);
  const actionableOpenCount = orders.filter(
    (order) => order.stage !== "DELIVERED" && order.stage !== "ON_HOLD",
  ).length;

  const filteredOrders = useMemo(() => {
    const search = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStage = stage === "ALL" || order.stage === stage;
      const matchesStatus = status === "ALL" || order.status === status;
      const matchesSearch =
        !search ||
        order.reference.toLowerCase().includes(search) ||
        order.customerName.toLowerCase().includes(search) ||
        order.email.toLowerCase().includes(search);
      const matchesResult =
        resultFilter === "all" ||
        (resultFilter === "success" && order.stage === "DELIVERED") ||
        (resultFilter === "pending" && order.stage !== "DELIVERED") ||
        (resultFilter === "failed" && false);
      return matchesStage && matchesStatus && matchesSearch && matchesResult;
    });
  }, [orders, query, stage, status, resultFilter]);

  const visibleOrders = activeMenu === "Tracking"
    ? filteredOrders.filter((order) => order.stage !== "DELIVERED")
    : activeMenu === "Shipments"
      ? filteredOrders.filter((order) => order.stage === "DELIVERED")
      : filteredOrders;

  function resetFilters() {
    setQuery("");
    setStage("ALL");
    setStatus("ALL");
    setResultFilter("all");
  }

  const selectedOrder = orders.find((order) => order.reference === selected);
  const showsOrderTable = ["Dashboard", "Tracking", "Orders", "Shipments"].includes(activeMenu);

  function downloadCsv() {
    const headers = ["Reference", "Customer", "Email", "Service", "Stage", "Due date", "Status"];
    const rows = visibleOrders.map((order) => [
      order.reference,
      order.customerName,
      order.email,
      order.service,
      stageLabels[order.stage],
      order.dueDate,
      order.status,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((value) => `"${String(value).replaceAll("\"", "\"\"")}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "papertrail-orders.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="appShell">
      <aside className="sidebar">
        <Link className="logo" href="/" aria-label="PaperTrail dashboard">
          <span>P</span><strong>PaperTrail</strong>
        </Link>
        <p className="menuLabel">MAIN MENU</p>
        <nav className="menu" aria-label="Main navigation">
          {menuItems.map(([label, icon]) => (
            <button
              key={label}
              className={activeMenu === label ? "active" : ""}
              aria-current={activeMenu === label ? "page" : undefined}
              onClick={() => {
                setActiveMenu(label);
                if (label === "Tracking" || label === "Shipments") setResultFilter("all");
              }}
            >
              <span className={`navIcon icon-${icon}`}>
                {icon === "grid" ? "▦" : icon === "track" ? "◎" : icon === "box" ? "▣" : icon === "truck" ? "◆" : icon === "clock" ? "◷" : icon === "ship" ? "≋" : icon === "list" ? "☷" : icon === "pin" ? "⌖" : "⌁"}
              </span>
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebarBottom">
          <Link href="/customer">Customer status page <span>↗</span></Link>
          <div className="profile"><span>OT</span><div><strong>Operations team</strong><small>Order management</small></div></div>
        </div>
      </aside>

      <section className="workspace">
        <header className="workspaceHeader">
          <div>
            <p className="headerKicker">Operations / {activeMenu}</p>
            <h1>{activeMenu}</h1>
            <p className="viewDescription">{menuDescriptions[activeMenu]}</p>
          </div>
          <div className="headerActions">
            <label className="actorField">Your name
              <input
                value={actor}
                onChange={(event) => setActor(event.target.value)}
                placeholder="Required for order updates"
                autoComplete="name"
              />
              <small>Recorded with each order action</small>
            </label>
            <button className="downloadButton" onClick={downloadCsv}>Download orders CSV</button>
          </div>
        </header>

        {message && <div className="errorBanner">{message}</div>}

        {activeMenu === "Dashboard" && (
          <>
            <section className="summaryGrid">
              <article><span className="summaryIcon blue">▣</span><div><p>Total orders</p><strong>{counts.total}</strong></div></article>
              <article><span className="summaryIcon orange">◷</span><div><p>In process</p><strong>{counts.inProcess}</strong></div></article>
              <article><span className="summaryIcon red">×</span><div><p>Cancelled</p><strong>{counts.cancelled}</strong></div></article>
              <article><span className="summaryIcon green">✓</span><div><p>Completed</p><strong>{counts.completed}</strong></div></article>
            </section>
            <section className="priorityPanel" aria-labelledby="priority-heading">
              <div className="priorityHeader">
                <div>
                  <p className="headerKicker">Daily work plan</p>
                  <h2 id="priority-heading">Today&apos;s top 10</h2>
                </div>
                <span>{priorityOrders.length} selected from {actionableOpenCount} actionable open orders</span>
              </div>
              {priorityOrders.length === 0 ? <p className="priorityEmpty">No actionable open orders right now.</p> : (
                <ol className="priorityList">
                  {priorityOrders.map((order, index) => (
                    <li key={order.reference}>
                      <span className="priorityNumber">{index + 1}</span>
                      <button className="priorityOrder" onClick={() => openHistory(order.reference)}>
                        <strong>{order.reference} · {order.customerName}</strong>
                        <small>{stageLabels[order.stage]} · Due {order.dueDate}
                          {order.neededBy ? ` · Needed by ${order.neededBy}` : ""}
                        </small>
                      </button>
                      <span className={`badge ${order.status}`}>{order.status.replace("-", " ")}</span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="priorityNote">Ranked by urgency, due date, then customer&apos;s needed-by date. Held and delivered orders are excluded.</p>
            </section>
          </>
        )}

        {showsOrderTable && (
          <section className="ordersCard">
            <div className="cardToolbar">
              {activeMenu === "Shipments" ? <strong className="cardTitle">Delivered orders</strong> : (
                <div className="resultTabs" role="tablist" aria-label="Order result filter">
                  {[
                    ["all", "All", counts.total],
                    ["success", "Success", counts.completed],
                    ["pending", "Pending", counts.pending],
                    ["failed", "Failed", counts.cancelled],
                  ].map(([value, label, count]) => (
                    <button key={String(value)} className={resultFilter === value ? "active" : ""} onClick={() => setResultFilter(String(value))}>
                      {label}<span>{count}</span>
                    </button>
                  ))}
                </div>
              )}
              <button className="resetFiltersButton" onClick={resetFilters}>Reset filters</button>
            </div>

            <div className="tableControls">
              <label className="searchBox"><span>⌕</span>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reference, customer or email" />
              </label>
              <label>Stage
                <select value={stage} onChange={(event) => setStage(event.target.value)}>
                  <option value="ALL">All stages</option>
                  {Object.entries(stageLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>Status
                <select value={status} onChange={(event) => setStatus(event.target.value)}>
                  <option value="ALL">All statuses</option>
                  <option value="late">Late</option><option value="at-risk">At risk</option><option value="on-track">On track</option>
                </select>
              </label>
            </div>

            <div className="tableWrap">
              <table>
                <thead><tr><th>Reference</th><th>Customer</th><th>Service</th><th>Stage</th><th>Due date</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {visibleOrders.map((order) => (
                    <tr key={order.reference}>
                      <td><button className="reference" onClick={() => openHistory(order.reference)}>{order.reference}</button></td>
                      <td><strong className="customerName">{order.customerName}</strong><small>{order.email}</small></td>
                      <td>{order.service.replaceAll("_", " ")}</td>
                      <td>{stageLabels[order.stage]}{order.stage === "ON_HOLD" && order.holdReason && <small className="holdReason">{order.holdReason}</small>}</td>
                      <td>{order.dueDate}</td>
                      <td><span className={`badge ${order.status}`}>{order.status.replace("-", " ")}</span></td>
                      <td><div className="actions">
                        {order.stage !== "DELIVERED" && order.stage !== "ON_HOLD" && <button onClick={() => act(order.reference, "next")}>Move next</button>}
                        {order.stage !== "DELIVERED" && order.stage !== "ON_HOLD" && <button className="secondaryButton" onClick={() => openHistory(order.reference)}>Hold</button>}
                        {order.stage === "ON_HOLD" && <button onClick={() => act(order.reference, "resume")}>Resume</button>}
                      </div></td>
                    </tr>
                  ))}
                  {visibleOrders.length === 0 && <tr><td colSpan={7} className="emptyRow">
                    {activeMenu === "Shipments" ? "No delivered orders match these filters." : "No orders match your search or filters."}
                  </td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeMenu === "History" && (
          <section className="ordersCard">
            <div className="cardToolbar"><strong className="cardTitle">Order activity</strong></div>
            <div className="tableWrap">
              <table>
                <thead><tr><th>Date</th><th>Order</th><th>Customer</th><th>Action</th><th>Recorded by</th></tr></thead>
                <tbody>
                  {auditHistory.map((item, index) => (
                    <tr key={`${item.reference}-${item.createdAt}-${index}`}>
                      <td>{item.createdAt}</td>
                      <td><button className="reference" onClick={() => openHistory(item.reference)}>{item.reference}</button></td>
                      <td>{item.customerName}</td>
                      <td>{item.details}</td>
                      <td>{item.actor}</td>
                    </tr>
                  ))}
                  {auditHistory.length === 0 && <tr><td colSpan={5} className="emptyRow">No order actions have been recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeMenu === "Courier" && (
          <section className="simplePanel">
            <h2>Courier information is not recorded</h2>
            <p>This app tracks document stages, but it does not store courier companies, tracking numbers, or pickup details.</p>
            <button className="panelLinkButton" onClick={() => setActiveMenu("Shipments")}>Review delivered orders</button>
          </section>
        )}

        {activeMenu === "Inventory" && (
          <section className="simplePanel"><h2>Order volume by service</h2>
            {["POLICE_CERT", "APOSTILLE", "FINGERPRINT"].map((service) => (
              <div className="progressRow" key={service}><span>{service.replaceAll("_", " ")}</span><strong>{orders.filter((order) => order.service === service).length}</strong></div>
            ))}
          </section>
        )}

        {activeMenu === "Fleet status" && (
          <section className="simplePanel">
            <h2>Vehicle information is not recorded</h2>
            <p>This demo has no fleet or location data. It currently has {counts.inProcess} active orders and {counts.completed} delivered orders.</p>
            <button className="panelLinkButton" onClick={() => setActiveMenu("Tracking")}>View active order tracking</button>
          </section>
        )}

        {activeMenu === "Analytics" && (
          <>
            <h2 className="sectionHeading">Orders by stage</h2>
            <section className="analyticsGrid">
              {Object.entries(stageLabels).map(([stageName, label]) => <article key={stageName}><p>{label}</p><strong>{orders.filter((order) => order.stage === stageName).length}</strong></article>)}
            </section>
            <h2 className="sectionHeading">Orders by urgency</h2>
            <section className="analyticsGrid">
              {(["late", "at-risk", "on-track"] as const).map((orderStatus) => (
                <article key={orderStatus}><p>{orderStatus.replace("-", " ")}</p><strong>{orders.filter((order) => order.status === orderStatus).length}</strong></article>
              ))}
            </section>
            <h2 className="sectionHeading">Orders by service</h2>
            <section className="analyticsGrid">
              {["POLICE_CERT", "APOSTILLE", "FINGERPRINT"].map((service) => (
                <article key={service}><p>{service.replaceAll("_", " ")}</p><strong>{orders.filter((order) => order.service === service).length}</strong></article>
              ))}
            </section>
          </>
        )}
      </section>

      {selected && (
        <aside className="drawer">
          <div className="drawerHeader"><h2>{selected}</h2><button onClick={() => setSelected(null)}>Close</button></div>
          <label className="reasonField">Hold reason (for Hold action)<input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Describe why" /></label>
          {selectedOrder && selectedOrder.stage !== "DELIVERED" && selectedOrder.stage !== "ON_HOLD" && (
            <div className="drawerActions">
              <button onClick={() => act(selected, "hold")}>Put on hold</button>
            </div>
          )}
          <h3>History</h3>
          {history.length === 0 ? <p>No changes recorded.</p> : <ol className="history">{history.map((item, index) => <li key={index}><strong>{item.details}</strong><span>{item.actor} · {item.createdAt}</span></li>)}</ol>}
        </aside>
      )}
    </main>
  );
}
