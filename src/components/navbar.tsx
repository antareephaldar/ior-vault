"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useVault } from "@/lib/store";
import { daysUntilEnforcement } from "@/lib/store";
import {
  Shield,
  Clock,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function Navbar() {
  const { resetDemoData } = useVault();
  const [daysLeft, setDaysLeft] = useState<number | null>(null);

  useEffect(() => {
    setDaysLeft(daysUntilEnforcement());
  }, []);

  return (
    <nav className="sticky top-0 z-20 border-b border-input bg-background/80 backdrop-blur-backdrop">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-3">
          <Shield className="h-5 w-5 text-navy-600" />
          <Link href="/" className="font-bold text-xl tracking-tight text-foreground">
            IOR Vault
          </Link>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Broker due-diligence sidecar
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-md border border-input bg-muted px-3 py-1.5 text-sm">
            <Clock className="h-4 w-4" />
            <span>
              {daysLeft === null ? "Computing deadline…" : daysLeft + " days until May 5, 2027 enforcement"}
            </span>
          </div>
          <Button
            onClick={() => {
              if (
                window.confirm(
                  "Reset all data to the seeded demo state? This cannot be undone."
                )
              ) {
                resetDemoData();
              }
            }}
            variant="outline"
            size="sm"
          >
            <RefreshCw className="h-4 w-4 mr-2" /> Reset Demo Data
          </Button>
        </div>
      </div>
    </nav>
  );
}

export function LayoutShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Navbar />
      <main className="flex-1 overflow-y-auto bg-slate-50">
        <div className="px-4 py-6">{children}</div>
      </main>
    </div>
  );
}
