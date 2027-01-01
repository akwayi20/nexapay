import { keccak256, toHex, type Address, type Hex } from "viem";

export interface Invoice {
  invoiceId: Hex;
  merchant: Address;
  /** Human amount string, e.g. "250.00" USDC. */
  amount: string;
  description: string;
  /** Unix seconds. */
  expiry: number;
  createdAt: number;
}

const STORAGE_KEY = "nexapay.invoices.v1";

/**
 * Invoice ids are hashes of the invoice fields plus a random nonce, so two
 * identical invoices still get distinct ids and the contract can reject a
 * second payment of the same id.
 */
export function makeInvoiceId(
  merchant: string,
  amount: string,
  description: string,
  expiry: number,
): Hex {
  const nonce =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`;
  return keccak256(
    toHex(`nexapay:${merchant.toLowerCase()}:${amount}:${description}:${expiry}:${nonce}`),
  );
}

export function invoicePayPath(invoice: Invoice): string {
  const params = new URLSearchParams({
    invoiceId: invoice.invoiceId,
    merchant: invoice.merchant,
    amount: invoice.amount,
    description: invoice.description,
    expiry: String(invoice.expiry),
  });
  return `/pay?${params.toString()}`;
}

export function loadInvoices(): Invoice[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Invoice[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveInvoice(invoice: Invoice): Invoice[] {
  const next = [invoice, ...loadInvoices().filter((i) => i.invoiceId !== invoice.invoiceId)];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function removeInvoice(invoiceId: string): Invoice[] {
  const next = loadInvoices().filter((i) => i.invoiceId !== invoiceId);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}
