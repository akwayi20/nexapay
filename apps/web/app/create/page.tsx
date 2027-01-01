"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { isAddress, parseUnits, type Address } from "viem";
import { useAccount } from "wagmi";
import { USDC_DECIMALS } from "@/lib/config";
import { invoicePayPath, makeInvoiceId, saveInvoice, type Invoice } from "@/lib/invoices";

export default function CreatePage() {
  const { address } = useAccount();
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [expiryDays, setExpiryDays] = useState("7");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Invoice | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (address && !merchant) setMerchant(address);
  }, [address, merchant]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setCopied(false);

    if (!isAddress(merchant)) {
      setError("Enter a valid merchant wallet address (0x…).");
      return;
    }
    let amountUnits: bigint;
    try {
      amountUnits = parseUnits(amount.trim(), USDC_DECIMALS);
    } catch {
      setError("Enter a valid USDC amount, e.g. 250 or 49.99.");
      return;
    }
    if (amountUnits <= 0n) {
      setError("Amount must be greater than zero.");
      return;
    }
    const days = Number(expiryDays);
    if (!Number.isFinite(days) || days <= 0 || days > 365) {
      setError("Expiry must be between 1 and 365 days.");
      return;
    }

    const expiry = Math.floor(Date.now() / 1000) + Math.round(days * 86_400);
    const invoice: Invoice = {
      invoiceId: makeInvoiceId(merchant, amount.trim(), description.trim(), expiry),
      merchant: merchant as Address,
      amount: amount.trim(),
      description: description.trim(),
      expiry,
      createdAt: Date.now(),
    };
    saveInvoice(invoice);
    setCreated(invoice);
  }

  const payUrl = created
    ? `${typeof window !== "undefined" ? window.location.origin : ""}${invoicePayPath(created)}`
    : "";

  return (
    <>
      <p className="eyebrow">Create invoice</p>
      <h1>New payment link</h1>
      <p className="muted">
        The link carries the invoice details; the contract enforces the amount, expiry and
        one-time payment when your client pays.
      </p>

      <section className="panel">
        <form className="stack" onSubmit={onSubmit}>
          <label className="field">
            Merchant wallet
            <input
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="0x…"
              autoComplete="off"
              spellCheck={false}
              required
            />
            <span className="hint">USDC is sent straight to this wallet. Double-check it.</span>
          </label>
          <label className="field">
            Amount (USDC)
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="250.00"
              inputMode="decimal"
              required
            />
          </label>
          <label className="field">
            Description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Logo design — final delivery"
              maxLength={140}
            />
            <span className="hint">Shown to the payer. Keep personal details out of it.</span>
          </label>
          <label className="field">
            Expires in (days)
            <input
              value={expiryDays}
              onChange={(e) => setExpiryDays(e.target.value)}
              inputMode="numeric"
              required
            />
          </label>
          {error ? <p className="notice error">{error}</p> : null}
          <button className="btn btn-primary" type="submit">
            Generate payment link
          </button>
        </form>

        {created ? (
          <div className="stack" style={{ marginTop: "1.4rem" }}>
            <p className="notice success">
              Invoice created and saved to your dashboard on this device.
            </p>
            <label className="field">
              Payment link
              <input readOnly value={payUrl} onFocus={(e) => e.target.select()} />
            </label>
            <div className="cta-row" style={{ margin: 0 }}>
              <button
                className="btn"
                onClick={async () => {
                  await navigator.clipboard.writeText(payUrl);
                  setCopied(true);
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              <Link className="btn btn-ghost" href={invoicePayPath(created)}>
                Preview pay page
              </Link>
              <Link className="btn btn-ghost" href="/dashboard">
                Go to dashboard
              </Link>
            </div>
            <dl className="kv">
              <dt>Invoice id</dt>
              <dd className="mono">{created.invoiceId}</dd>
              <dt>Expires</dt>
              <dd>{new Date(created.expiry * 1000).toLocaleString()}</dd>
            </dl>
          </div>
        ) : null}
      </section>
    </>
  );
}
