# NexaPay security notes

## Current posture

- Testnet only. The router is deployed on Base Sepolia only; the web app only configures Base Sepolia
  (chain 84532) and the deploy script reverts on any other chain id.
- No private keys, seed phrases or API credentials in this repo. Deployment is signed by
  Gilles from his own wallet/keystore.
- The contract has **not** had an external audit. 13 local Foundry tests pass; that is
  necessary, not sufficient, for handling real money.

## Threat model (MVP)

| Threat | Mitigation in place |
| --- | --- |
| Router custody drained | Non-custodial: funds forward payer → merchant/fee in one transaction; router balance stays zero |
| Same invoice paid twice | `invoiceId` recorded before transfers; second payment reverts |
| Expired / manipulated invoice | Expiry, amount and merchant are contract-checked; pay page shows all fields before signing |
| Fee abuse by admin | Fee hard-capped at 5% in-contract; fee quoted pre-payment; changes emit events |
| Reentrancy via token callback | Reentrancy guard + effects-before-interactions |
| Admin key compromise | Two-step ownership; pause switch limits damage to halting payments (no funds to steal). Owner key should still be a hardware wallet / multisig before mainnet |
| Wrong-network deployment | Deploy script chain-id guard (84532 only); app configures Sepolia only |
| Fake payment links / phishing | Links carry full invoice details shown on the pay page; merchants must share links from their own channels. A future hosted domain + signed invoices would strengthen this |
| Tokens sent directly to router | No rescue function by design (avoids an admin drain path); direct sends are stuck — the UI never asks for them |

Known MVP limitations:

- Invoice details travel in the URL (amount, merchant, description). Anyone with the
  link can view them; descriptions must not contain personal data. There is no merchant
  signature on the invoice yet, so a payer should confirm the merchant address out of band
  for large amounts.
- Dashboard data is browser-local; clearing storage loses the invoice list (onchain
  payment records and links remain valid).
- `MockUSDC` is test-only with a public mint. Never deploy it as a real asset.

## Mainnet gates (all required before real funds)

1. Independent smart-contract review/audit of the exact deployed bytecode source, plus
   Slither (or equivalent) static analysis in CI and a public test report.
2. Owner moved to a multisig or hardware-wallet-backed account; pause/fee-change runbook.
3. Fee policy decided and published (rate, cap, who receives it, refund/dispute stance —
   note onchain payments are final; refunds are new transactions by the merchant).
4. Legal review for operating a payments product: money-transmission / payment-service
   licensing, KYC/AML obligations, tax and consumer-protection rules in Cameroon and in
   payer/merchant jurisdictions. **Do not take custody of user funds without legal advice**
   — the non-custodial design helps but does not by itself settle regulatory status.
5. USDC contract address for Base mainnet verified from Circle/Base official docs at
   deploy time (it differs from Sepolia), deployment rehearsed on Sepolia, contract
   verified on Basescan.
6. Incident plan: pause procedure, status communication, and a monitored fee-recipient
   wallet.
7. Explicit written approval from Gilles naming mainnet deployment.

## Reporting

Until a public security contact exists, report issues privately to the owner. Do not
test against any future mainnet deployment with other people's funds.
