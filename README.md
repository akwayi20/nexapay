# NexaPay

USDC payment links and invoices on Base for African freelancers, businesses and digital
creators. A merchant creates an invoice link; the client pays in USDC; the merchant
receives the funds immediately, minus a transparent platform fee quoted before payment.

**Status (2027-01-01):** Live on **Base Sepolia** (chain 84532).
Router: `0xE02362eB789C99262cc06859248A79A4Acfa2553` (1% fee, non-custodial).
App: https://nexapay-mpahgilles-2947s-projects.vercel.app
Builder Code: `bc_yhbfhjp6` (ERC-8021 suffix on approve/pay transactions).
First end-to-end test payment settled 2027-01-01 (1 test USDC, split 0.99/0.01).
Test USDC: `0x036CbD53842c5426634e7929541eC2318f3dCF7e`. Mainnet payments are not enabled.

## Architecture

```
nexapay/
  contracts/            Foundry project (Solidity 0.8.24, no external deps)
    src/NexaPayRouter.sol   Non-custodial invoice payment router
    src/mocks/MockUSDC.sol  TEST-ONLY 6-decimal ERC-20 for local tests
    test/NexaPayRouter.t.sol  13 tests, no forge-std dependency
    script/Deploy.s.sol     Base-Sepolia-only deploy script (chain-id guard)
  apps/web/             Next.js 15 (App Router) + TypeScript + wagmi + viem
    app/                Landing, /create, /pay, /dashboard
    lib/                Chain config, router ABI, invoice link + localStorage helpers
    components/         Wallet providers/button
```

Design decisions:

- **Non-custodial router.** `payInvoice(invoiceId, merchant, amount, expiry)` pulls the
  total from the payer via `transferFrom` and forwards merchant share + fee in the same
  transaction. The router holds no balance, so there is nothing to drain or freeze.
- **Transparent, capped fee.** Fee in basis points, hard cap 500 bps (5%) enforced in
  the contract, quoted on the pay page via `quoteFee` before the payer signs.
- **Invoice safety.** Unique `invoiceId` (hash + nonce) can be paid once; expired,
  zero-amount and zero-merchant invoices revert; reentrancy guard; owner pause switch;
  two-step ownership transfer; `InvoicePaid` event + stored payment record for receipts.
- **wagmi + viem directly.** OnchainKit is retired/archived (verified 2027-01-01), so it
  is not a dependency.
- **Sepolia only in config.** The web app configures Base Sepolia as its only chain and
  the deploy script reverts on any other chain id. Mainnet USDC is a different contract
  and is deliberately not referenced.
- **Local-first dashboard.** Created invoices live in browser localStorage; paid status
  is read from the contract (`isPaid`) once the router is deployed. No backend, no
  accounts, no personal data collected in the MVP.

## Run locally

Contracts (Foundry — https://book.getfoundry.sh):

```bash
cd contracts
forge test -vvv
```

Web app (Node 22):

```bash
cd apps/web
cp ../../.env.example .env.local   # optional; defaults to the deployed Sepolia router
npm ci
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Without `NEXT_PUBLIC_NEXAPAY_ROUTER_ADDRESS`, the app still creates and previews payment
links and clearly shows that payment is not live yet.

## Deploy to Base Sepolia (Gilles signs)

Prerequisites: a wallet with Base Sepolia ETH for gas (faucet), Foundry installed, and a
decision on the fee (basis points) and the fee-recipient + owner wallets.

1. Import a deployer key into a local Foundry keystore (prompts interactively; the key
   never goes in this repo or in env files):

   ```bash
   cast wallet import nexapay-deployer --interactive
   ```

2. Deploy (script reverts unless chain id is 84532):

   ```bash
   cd contracts
   FEE_RECIPIENT=0xYourFeeWallet OWNER=0xYourOwnerWallet FEE_BPS=100 \
     forge script script/Deploy.s.sol \
       --rpc-url https://sepolia.base.org \
       --account nexapay-deployer \
       --broadcast
   ```

   Defaults: `USDC_ADDRESS` = Base Sepolia test USDC, `FEE_BPS` = 100 (1%).

3. Put the deployed router address in `apps/web/.env.local`:

   ```bash
   NEXT_PUBLIC_NEXAPAY_ROUTER_ADDRESS=0xDeployedRouter
   ```

4. End-to-end check: create an invoice, pay it from a second wallet holding test USDC
   (Circle faucet), confirm merchant/fee balances and the Basescan Sepolia receipt.

5. Builder Code `bc_yhbfhjp6` is registered and wired in by default; override with
   `NEXT_PUBLIC_BUILDER_CODE` only for a different project.

## Security

See [SECURITY.md](SECURITY.md) for the threat model and the gates that must clear before
any mainnet deployment.
