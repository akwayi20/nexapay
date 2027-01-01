import Link from "next/link";
import { ROUTER_ADDRESS, USDC_ADDRESS, basescanAddressUrl } from "@/lib/config";
import { shortAddress } from "@/lib/invoices";

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">NexaPay · Built on Base</p>
        <h1>Get paid in USDC with a link, from anywhere.</h1>
        <p className="lede">
          NexaPay gives African freelancers, businesses and creators a simple way to invoice
          clients worldwide: create a payment link, share it, and receive USDC on Base. No
          custody, no hidden charges — the fee split is quoted before payment and settled in the
          same transaction.
        </p>
        <div className="cta-row">
          <Link className="btn btn-primary" href="/create">
            Create a payment link
          </Link>
          <Link className="btn" href="/dashboard">
            Merchant dashboard
          </Link>
        </div>
        {!ROUTER_ADDRESS ? (
          <p className="notice">
            Testnet status: the NexaPayRouter contract is built and tested but not deployed yet.
            You can create and share invoice links now; paying unlocks once the router address is
            configured after the Base Sepolia deployment.
          </p>
        ) : null}
      </section>

      <section className="grid" aria-label="How NexaPay works">
        <article className="card">
          <h3>1. Create an invoice</h3>
          <p>
            Enter your wallet, the USDC amount, a description and an expiry. NexaPay generates a
            shareable payment link with a unique invoice id.
          </p>
        </article>
        <article className="card">
          <h3>2. Client pays on Base</h3>
          <p>
            The payer connects a wallet, sees the exact amount and fee split, approves USDC and
            pays. Expired or already-paid invoices are rejected by the contract.
          </p>
        </article>
        <article className="card">
          <h3>3. Settled instantly</h3>
          <p>
            The merchant share and the transparent platform fee move in one transaction. NexaPay
            never holds your money, and every payment emits an onchain receipt.
          </p>
        </article>
      </section>

      <section className="grid" aria-label="Design principles">
        <article className="card">
          <h3>Non-custodial by design</h3>
          <p>
            The router forwards funds payer → merchant immediately and keeps no balance. Your
            keys, your USDC, from invoice to settlement.
          </p>
        </article>
        <article className="card">
          <h3>Transparent, capped fees</h3>
          <p>
            The platform fee is set in basis points, quoted on the pay page before anyone signs,
            and hard-capped at 5% in the contract itself.
          </p>
        </article>
        <article className="card">
          <h3>Testnet first</h3>
          <p>
            This MVP runs on Base Sepolia with test USDC (
            <a href={basescanAddressUrl(USDC_ADDRESS)} target="_blank" rel="noreferrer">
              {shortAddress(USDC_ADDRESS)}
            </a>
            ). Mainnet only follows security review and a deliberate launch decision.
          </p>
        </article>
      </section>
    </>
  );
}
