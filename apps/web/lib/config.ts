import { isAddress, type Address } from "viem";
import { baseSepolia } from "viem/chains";

/**
 * NexaPay runs on Base Sepolia only until a reviewed mainnet decision.
 * Chain 84532, test USDC verified against Base/Circle docs on 2027-01-01.
 * Mainnet USDC is a different contract and is deliberately not referenced.
 */
export const CHAIN = baseSepolia;
export const CHAIN_ID = 84532;

export const USDC_ADDRESS: Address = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
export const USDC_DECIMALS = 6;

const routerEnv = process.env.NEXT_PUBLIC_NEXAPAY_ROUTER_ADDRESS;

/**
 * NexaPayRouter deployed on Base Sepolia on 2027-01-01 by Gilles
 * (tx 0x5d7fa205461bc13ffc054ca27d74d744c5feb281772cf2fecc7311dbd8c0e140,
 * fee 100 bps, owner/fee recipient his 6B5A wallet). Env can override.
 */
export const DEPLOYED_ROUTER_ADDRESS: Address =
  "0xE02362eB789C99262cc06859248A79A4Acfa2553";

export const ROUTER_ADDRESS: Address =
  routerEnv && isAddress(routerEnv) ? routerEnv : DEPLOYED_ROUTER_ADDRESS;

/**
 * Builder Code registered on Base Dashboard 2027-01-01 (project NexaPay,
 * 6b37fa08d44775ecf993eb9b). ERC-8021 suffix appended to every app
 * transaction so activity is attributed to NexaPay.
 */
export const BUILDER_CODE: string =
  process.env.NEXT_PUBLIC_BUILDER_CODE || "bc_yhbfhjp6";

export const DATA_SUFFIX: `0x${string}` =
  "0x62635f79686266686a70360b0080218021802180218021802180218021";

export function basescanTxUrl(hash: string): string {
  return `https://sepolia.basescan.org/tx/${hash}`;
}

export function basescanAddressUrl(address: string): string {
  return `https://sepolia.basescan.org/address/${address}`;
}
