"use client";

import Link from "next/link";
import { useState } from "react";

export default function CustomerPage() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<{ stage: string; status: string } | null>(null);
  const [error, setError] = useState("");

  async function lookup(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    const response = await fetch(
      `/api/customer/status?reference=${encodeURIComponent(reference)}&email=${encodeURIComponent(email)}`,
    );
    const data = await response.json();
    if (!response.ok) setError(data.error);
    else setResult(data);
  }

  return (
    <main className="shell customerShell">
      <header className="topbar">
        <div><span className="brandMark">P</span><strong>PaperTrail</strong></div>
        <Link className="customerLink" href="/">Operations</Link>
      </header>
      <section className="customerCard">
        <p className="eyebrow">Check your order</p>
        <h1>Track your document</h1>
        <p className="customerIntro">Use the email address you entered when placing the order and the reference from your confirmation.</p>
        <form onSubmit={lookup}>
          <label>Order reference
            <input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="PT-1001" />
          </label>
          <label>Order email address
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="The email used in your order" />
          </label>
          <button type="submit">Check my status</button>
        </form>
        <button className="demoLookup" type="button" onClick={() => { setReference("PT-1001"); setEmail("asha.menon@example.com"); }}>Fill demo details</button>
        {error && <p className="customerError">{error}</p>}
        {result && (
          <div className="statusResult">
            <span>Current stage</span>
            <strong>{result.stage}</strong>
            <p>{result.status}</p>
          </div>
        )}
      </section>
    </main>
  );
}
