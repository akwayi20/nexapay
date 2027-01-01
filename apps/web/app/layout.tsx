import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { WalletButton } from "@/components/WalletButton";
import { BUILDER_CODE } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "NexaPay — USDC payment links on Base",
  description:
    "Non-custodial USDC payment links and invoices on Base for African freelancers, businesses and creators. Testnet MVP on Base Sepolia.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <header className="site-header">
            <Link href="/" className="brand">
              <span className="brand-mark" aria-hidden>
                N
              </span>
              NexaPay
              <span className="badge">Base Sepolia testnet</span>
            </Link>
            <nav className="site-nav">
              <Link href="/create">Create payment link</Link>
              <Link href="/dashboard">Dashboard</Link>
            </nav>
            <WalletButton />
          </header>
          <main className="page">{children}</main>
          <footer className="site-footer">
            <p>
              NexaPay is a testnet MVP. Payments use test USDC on Base Sepolia (chain 84532) and
              have no real-world value. The router is non-custodial: funds move from payer to
              merchant in one transaction.
            </p>
            {BUILDER_CODE ? <p>Builder Code: {BUILDER_CODE}</p> : null}
          </footer>
        </Providers>
      </body>
    </html>
  );
}
