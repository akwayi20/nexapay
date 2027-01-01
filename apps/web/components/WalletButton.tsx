"use client";

import { useAccount, useChainId, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { CHAIN_ID } from "@/lib/config";
import { shortAddress } from "@/lib/invoices";

export function WalletButton() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching } = useSwitchChain();

  if (!isConnected || !address) {
    const injected = connectors[0];
    return (
      <button
        className="btn btn-primary"
        disabled={!injected || isPending}
        onClick={() => injected && connect({ connector: injected, chainId: CHAIN_ID })}
      >
        {isPending ? "Connecting…" : "Connect wallet"}
      </button>
    );
  }

  if (chainId !== CHAIN_ID) {
    return (
      <button
        className="btn btn-warning"
        disabled={switching}
        onClick={() => switchChain({ chainId: CHAIN_ID })}
      >
        {switching ? "Switching…" : "Switch to Base Sepolia"}
      </button>
    );
  }

  return (
    <span className="wallet-chip">
      <span className="wallet-dot" aria-hidden />
      {shortAddress(address)}
      <button className="wallet-disconnect" onClick={() => disconnect()}>
        Disconnect
      </button>
    </span>
  );
}
