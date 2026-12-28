import type { Metadata } from "next";
import { VaultProvider } from "@/lib/store";
import { LayoutShell } from "@/components/navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "IOR Vault — Broker Due-Diligence Sidecar",
  description:
    "U.S. Importer of Record verification, client chase automation, and 5-year CBP recordkeeping vault for customs brokers.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <VaultProvider>
          <LayoutShell>{children}</LayoutShell>
        </VaultProvider>
      </body>
    </html>
  );
}
