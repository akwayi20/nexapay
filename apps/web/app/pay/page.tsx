"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  erc20Abi,
  formatUnits,
  isAddress,
  type Address,
  type Hex,
} from "viem";
import {
  useAccount,
  useChainId,
  useReadContract,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { WalletButton } from "@/components/WalletButton";
import { nexapayRouterAbi } from "@/lib/abi";
import {
  CHAIN_ID,
  DATA_SUFFIX,
  ROUTER_ADDRESS,
  USDC_ADDRESS,
  USDC_DECIMALS,
  basescanAddressUrl,
  basescanTxUrl,
} from "@/lib/config";
import { parseInvoiceAmount, shortAddress } from "@/lib/invoices";

const INVOICE_ID_RE = /^0x[0-9a-fA-F]{64}$/;

function PayInvoice() {
  const params = useSearchParams();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();

  const invoiceId = params.get("invoiceId") ?? "";
  const merchant = params.get("merchant") ?? "";
  const amountParam = params.get("amount") ?? "";
  const description = params.get("description") ?? "";
  const expiryParam = params.get("expiry") ?? "";

  const parsed = useMemo(() => {
    if (!INVOICE_ID_RE.test(invoiceId)) return null;
    if (!isAddress(merchant)) return null;
    const amount = parseInvoiceAmount(amountParam);
    if (amount === null) return null;
    const expiry = Number(expiryParam);
    // Invoices are created with at most 365 days to expiry; a link claiming
    // much more than that did not come from the create page.
    const maxExpiry = Math.floor(Date.now() / 1000) + 366 * 86_400;
    if (!Number.isInteger(expiry) || expiry <= 0 || expiry > maxExpiry) return null;
    return {
      invoiceId: invoiceId as Hex,
      merchant: merchant as Address,
      amount,
      expiry,
    };
  }, [invoiceId, merchant, amountParam, expiryParam]);

  const expired = parsed ? parsed.expiry * 1000 < Date.now() : false;

  const { data: quote } = useReadContract({
    address: ROUTER_ADDRESS,
    abi: nexapayRouterAbi,
    functionName: "quoteFee",
    args: parsed ? [parsed.amount] : undefined,
    query: { enabled: Boolean(ROUTER_ADDRESS && parsed) },
  });

  const { data: alreadyPaid, refetch: refetchPaid } = useReadContract({
    address: ROUTER_ADDRESS,
    abi: nexapayRouterAbi,
    functionName: "isPaid",
    args: parsed ? [parsed.invoiceId] : undefined,
    query: { enabled: Boolean(ROUTER_ADDRESS && parsed) },
  });

  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: "allowance",
    args: address && ROUTER_ADDRESS ? [address, ROUTER_ADDRESS] : undefined,
    query: { enabled: Boolean(address && ROUTER_ADDRESS) },
  });

  const approve = useWriteContract();
  const pay = useWriteContract();
  const approveReceipt = useWaitForTransactionReceipt({ hash: approve.data });
  const payReceipt = useWaitForTransactionReceipt({ hash: pay.data });

  const [actionError, setActionError] = useState<string | null>(null);

  if (!parsed) {
    return (
      <section className="panel">
        <h1>Invalid payment link</h1>
        <p className="muted">
          This link is missing or has malformed invoice details. Ask the merchant to send a fresh
          NexaPay link, and never pay an invoice you cannot verify.
        </p>
        <Link className="btn" href="/">
          Back to NexaPay
        </Link>
      </section>
    );
  }

  const needsApproval = allowance === undefined || allowance < parsed.amount;
  const approveDone = approveReceipt.isSuccess;
  const payDone = payReceipt.isSuccess;
  const wrongChain = isConnected && chainId !== CHAIN_ID;

  async function onApprove() {
    if (!ROUTER_ADDRESS || !parsed) return;
    setActionError(null);
    try {
      await approve.writeContractAsync({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: "approve",
        args: [ROUTER_ADDRESS, parsed.amount],
        chainId: CHAIN_ID,
        dataSuffix: DATA_SUFFIX,
      });
      await refetchAllowance();
    } catch (err) {
      setActionError(err instanceof Error ? err.message.split("\n")[0] : "Approval failed.");
    }
  }

  async function onPay() {
    if (!ROUTER_ADDRESS || !parsed) return;
    setActionError(null);
    try {
      await pay.writeContractAsync({
        address: ROUTER_ADDRESS,
        abi: nexapayRouterAbi,
        functionName: "payInvoice",
        args: [parsed.invoiceId, parsed.merchant, parsed.amount, BigInt(parsed.expiry)],
        chainId: CHAIN_ID,
        dataSuffix: DATA_SUFFIX,
      });
      await refetchPaid();
    } catch (err) {
      setActionError(err instanceof Error ? err.message.split("\n")[0] : "Payment failed.");
    }
  }

  return (
    <>
      <p className="eyebrow">Pay invoice</p>
      <section className="panel">
        <p className="muted" style={{ marginBottom: 0 }}>
          {description || "NexaPay invoice"}
        </p>
        <p className="amount-big" style={{ margin: "0.2rem 0" }}>
          {formatUnits(parsed.amount, USDC_DECIMALS)} USDC
        </p>
        <dl className="kv">
          <dt>Merchant</dt>
          <dd>
            <a href={basescanAddressUrl(parsed.merchant)} target="_blank" rel="noreferrer">
              {shortAddress(parsed.merchant)}
            </a>{" "}
            <span className="mono muted">{parsed.merchant}</span>
          </dd>
          <dt>Invoice id</dt>
          <dd className="mono">{parsed.invoiceId}</dd>
          <dt>Expires</dt>
          <dd>{new Date(parsed.expiry * 1000).toLocaleString()}</dd>
          <dt>Network</dt>
          <dd>Base Sepolia testnet (chain {CHAIN_ID}) — test USDC, no real value</dd>
          {quote ? (
            <>
              <dt>Merchant receives</dt>
              <dd>{formatUnits(quote[1], USDC_DECIMALS)} USDC</dd>
              <dt>Platform fee</dt>
              <dd>{formatUnits(quote[0], USDC_DECIMALS)} USDC</dd>
            </>
          ) : null}
        </dl>

        {!ROUTER_ADDRESS ? (
          <p className="notice">
            The NexaPayRouter is not deployed yet, so this invoice cannot be paid onchain today.
            The link and invoice details above are final; payment unlocks when the router address
            is configured after the Base Sepolia deployment.
          </p>
        ) : alreadyPaid || payDone ? (
          <div className="stack">
            <p className="notice success">This invoice is paid. Thank you.</p>
            {pay.data ? (
              <p>
                Receipt:{" "}
                <a href={basescanTxUrl(pay.data)} target="_blank" rel="noreferrer">
                  view transaction on Basescan
                </a>
                <br />
                <span className="mono muted">{pay.data}</span>
              </p>
            ) : null}
          </div>
        ) : expired ? (
          <p className="notice error">
            This invoice has expired. Ask the merchant for a new payment link.
          </p>
        ) : (
          <div className="stack">
            {!isConnected ? (
              <>
                <p className="muted">Connect the wallet you want to pay from.</p>
                <WalletButton />
              </>
            ) : wrongChain ? (
              <button className="btn btn-warning" onClick={() => switchChain({ chainId: CHAIN_ID })}>
                Switch to Base Sepolia
              </button>
            ) : (
              <>
                <ol className="steps">
                  <li>
                    <strong>Approve USDC</strong> — allow the router to pull exactly this invoice
                    amount.
                  </li>
                  <li>
                    <strong>Pay invoice</strong> — merchant and fee are settled in one
                    transaction.
                  </li>
                </ol>
                <div className="cta-row" style={{ margin: 0 }}>
                  <button
                    className="btn"
                    disabled={!needsApproval || approve.isPending || approveReceipt.isLoading}
                    onClick={onApprove}
                  >
                    {approve.isPending || approveReceipt.isLoading
                      ? "Approving…"
                      : approveDone || !needsApproval
                        ? "USDC approved"
                        : "1. Approve USDC"}
                  </button>
                  <button
                    className="btn btn-primary"
                    disabled={needsApproval && !approveDone || pay.isPending || payReceipt.isLoading}
                    onClick={onPay}
                  >
                    {pay.isPending || payReceipt.isLoading ? "Paying…" : "2. Pay invoice"}
                  </button>
                </div>
                {approve.data ? (
                  <p className="muted">
                    Approval tx:{" "}
                    <a href={basescanTxUrl(approve.data)} target="_blank" rel="noreferrer">
                      {shortAddress(approve.data)}
                    </a>
                  </p>
                ) : null}
              </>
            )}
            {actionError ? <p className="notice error">{actionError}</p> : null}
          </div>
        )}
      </section>
    </>
  );
}

export default function PayPage() {
  return (
    <Suspense fallback={<p className="muted">Loading invoice…</p>}>
      <PayInvoice />
    </Suspense>
  );
}
