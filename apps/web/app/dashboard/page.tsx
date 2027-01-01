"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useReadContract } from "wagmi";
import { nexapayRouterAbi } from "@/lib/abi";
import { ROUTER_ADDRESS } from "@/lib/config";
import {
  invoicePayPath,
  loadInvoices,
  removeInvoice,
  shortAddress,
  type Invoice,
} from "@/lib/invoices";

function InvoiceStatus({ invoice }: { invoice: Invoice }) {
  const { data, isLoading } = useReadContract({
    address: ROUTER_ADDRESS,
    abi: nexapayRouterAbi,
    functionName: "isPaid",
    args: [invoice.invoiceId],
    query: { enabled: Boolean(ROUTER_ADDRESS) },
  });

  if (!ROUTER_ADDRESS) return <span className="status unknown">Router not deployed</span>;
  if (isLoading) return <span className="status unknown">Checking…</span>;
  if (data) return <span className="status paid">Paid</span>;
  if (invoice.expiry * 1000 < Date.now()) return <span className="status unknown">Expired</span>;
  return <span className="status open">Open</span>;
}

export default function DashboardPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setInvoices(loadInvoices());
  }, []);

  return (
    <>
      <p className="eyebrow">Merchant dashboard</p>
      <h1>Your invoices</h1>
      <p className="muted">
        Invoices you created on this device. Paid status is read from the NexaPayRouter contract
        {ROUTER_ADDRESS ? "" : " once it is deployed"}; the list itself lives in your browser, so
        keep your payment links somewhere safe too.
      </p>

      {!ROUTER_ADDRESS ? (
        <p className="notice">
          Router not deployed yet: statuses will start resolving after the Base Sepolia deployment
          address is configured.
        </p>
      ) : null}

      <section className="panel wide" style={{ marginTop: "1.2rem" }}>
        {invoices.length === 0 ? (
          <div className="stack">
            <p className="muted">No invoices yet on this device.</p>
            <Link className="btn btn-primary" href="/create">
              Create your first payment link
            </Link>
          </div>
        ) : (
          <table className="invoices">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Amount</th>
                <th>Merchant</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.invoiceId}>
                  <td>
                    <strong>{invoice.description || "Untitled invoice"}</strong>
                    <br />
                    <span className="muted">
                      Expires {new Date(invoice.expiry * 1000).toLocaleDateString()}
                    </span>
                  </td>
                  <td>{invoice.amount} USDC</td>
                  <td className="mono">{shortAddress(invoice.merchant)}</td>
                  <td>
                    <InvoiceStatus invoice={invoice} />
                  </td>
                  <td>
                    <div className="cta-row" style={{ margin: 0 }}>
                      <button
                        className="btn btn-ghost"
                        onClick={async () => {
                          await navigator.clipboard.writeText(
                            `${window.location.origin}${invoicePayPath(invoice)}`,
                          );
                          setCopiedId(invoice.invoiceId);
                        }}
                      >
                        {copiedId === invoice.invoiceId ? "Copied" : "Copy link"}
                      </button>
                      <Link className="btn btn-ghost" href={invoicePayPath(invoice)}>
                        Open
                      </Link>
                      <button
                        className="btn btn-ghost btn-danger"
                        onClick={() => setInvoices(removeInvoice(invoice.invoiceId))}
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
