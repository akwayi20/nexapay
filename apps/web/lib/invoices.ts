import { isAddress, keccak256, parseUnits, toHex, type Address, type Hex } from "viem";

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

/** USDC has 6 decimals on Base Sepolia (see lib/config.ts). */
export const MAX_AMOUNT_DECIMALS = 6;
const AMOUNT_RE = /^(0|[1-9]\d*)(\.\d{1,6})?$/;
const INVOICE_ID_RE = /^0x[0-9a-fA-F]{64}$/;

/**
 * Parse a human USDC amount exactly, or return null.
 * viem's parseUnits silently truncates beyond 6 decimals
 * (parseUnits("1.0000009", 6) === 1000000n), which would make the amount
 * paid differ from the amount the merchant typed and the dashboard shows.
 * Reject anything that is not a plain decimal with at most 6 places.
 */
export function parseInvoiceAmount(amount: string): bigint | null {
  const trimmed = amount.trim();
  if (!AMOUNT_RE.test(trimmed)) return null;
  const units = parseUnits(trimmed, MAX_AMOUNT_DECIMALS);
  return units > 0n ? units : null;
}

/** Runtime-check one stored invoice; localStorage is untrusted input. */
export function isStoredInvoice(value: unknown): value is Invoice {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.invoiceId === "string" &&
    INVOICE_ID_RE.test(v.invoiceId) &&
    typeof v.merchant === "string" &&
    isAddress(v.merchant) &&
    typeof v.amount === "string" &&
    parseInvoiceAmount(v.amount) !== null &&
    typeof v.description === "string" &&
    v.description.length <= 140 &&
    typeof v.expiry === "number" &&
    Number.isInteger(v.expiry) &&
    v.expiry > 0 &&
    typeof v.createdAt === "number" &&
    Number.isFinite(v.createdAt) &&
    v.createdAt > 0
  );
}

/** Keep only well-formed invoices, de-duplicated by id (first wins). */
export function parseStoredInvoices(value: unknown): Invoice[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: Invoice[] = [];
  for (const item of value) {
    if (!isStoredInvoice(item)) continue;
    const key = item.invoiceId.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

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
    return parseStoredInvoices(JSON.parse(raw) as unknown);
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
