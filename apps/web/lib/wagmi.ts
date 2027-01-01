import { http, createConfig } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

/**
 * wagmi + viem directly. OnchainKit is retired/archived (verified against
 * docs.base.org on 2027-01-01), so it is deliberately not a dependency.
 * Base Sepolia is the only chain configured: no mainnet payments.
 */
export const wagmiConfig = createConfig({
  chains: [baseSepolia],
  connectors: [injected()],
  transports: {
    [baseSepolia.id]: http(),
  },
  ssr: true,
});
