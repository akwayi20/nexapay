import assert from "node:assert/strict";
import { test } from "node:test";
import {
  invoicePayPath,
  parseInvoiceAmount,
  parseStoredInvoices,
} from "../lib/invoices.ts";

test("parseInvoiceAmount accepts plain USDC amounts exactly", () => {
  assert.equal(parseInvoiceAmount("1"), 1_000_000n);
  assert.equal(parseInvoiceAmount("49.99"), 49_990_000n);
  assert.equal(parseInvoiceAmount("0.000001"), 1n);
  assert.equal(parseInvoiceAmount(" 250.00 "), 250_000_000n);
});

test("parseInvoiceAmount rejects amounts parseUnits would truncate or misread", () => {
  // viem parseUnits("1.0000009", 6) silently returns 1000000n.
  for (const bad of ["1.0000009", "0.0000001", "0", "0.00", "-5", "1e2", "1,000", ".5", "5.", "", "abc"]) {
    assert.equal(parseInvoiceAmount(bad), null, bad);
  }
});

const good = {
  invoiceId: "0x" + "ab".repeat(32),
  merchant: "0xE02362eB789C99262cc06859248A79A4Acfa2553",
  amount: "10.50",
  description: "Logo design",
  expiry: 1_800_000_000,
  createdAt: 1_767_000_000_000,
};

test("parseStoredInvoices keeps only well-formed, de-duplicated invoices", () => {
  const out = parseStoredInvoices([
    good,
    { ...good }, // duplicate id
    { ...good, invoiceId: "0x1234" },
    { ...good, invoiceId: "0x" + "cd".repeat(32), merchant: "not-an-address" },
    { ...good, invoiceId: "0x" + "ef".repeat(32), amount: "1.0000009" },
    null,
    "junk",
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].amount, "10.50");
  assert.deepEqual(parseStoredInvoices({ not: "an array" }), []);
  assert.deepEqual(parseStoredInvoices(null), []);
});

test("invoicePayPath round-trips the invoice fields", () => {
  const path = invoicePayPath(good);
  const params = new URLSearchParams(path.split("?")[1]);
  assert.equal(params.get("invoiceId"), good.invoiceId);
  assert.equal(params.get("merchant"), good.merchant);
  assert.equal(params.get("amount"), "10.50");
  assert.equal(params.get("expiry"), String(good.expiry));
});
