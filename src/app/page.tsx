"use client";

import { useEffect, useState } from "react";
import { useVault } from "@/lib/store";
import { daysUntilEnforcement } from "@/lib/store";
import type {
  ClientStatus,
  ImporterClient,
  QualificationPath,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectLabel, SelectItem, SelectSeparator } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Users,
  Mail,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Link as LinkIcon,
  FileText,
  Search,
  Plus,
  ShieldAlert,
  Copy,
  Upload,
} from "lucide-react";

const STATUS_LABEL: Record<ClientStatus, string> = {
  "not-started": "Not Started",
  "link-sent": "Link Sent",
  "docs-missing": "Docs Missing",
  "ready-for-review": "Ready for Review",
  "verified-us": "Verified U.S.",
  "verified-foreign": "Verified Foreign",
  "re-check-due": "Re-check Due",
};

const STATUS_VARIANT: Record<ClientStatus, "default" | "success" | "warning" | "danger" | "muted"> = {
  "not-started": "muted",
  "link-sent": "muted",
  "docs-missing": "danger",
  "ready-for-review": "warning",
  "verified-us": "success",
  "verified-foreign": "success",
  "re-check-due": "warning",
};

const FILTERS: ClientStatus[] = [
  "not-started",
  "link-sent",
  "docs-missing",
  "ready-for-review",
  "verified-us",
  "verified-foreign",
  "re-check-due",
];

const REQUIRED_DOC_LABELS = [
  "articles of incorporation / formation papers",
  "organizational / parent-company ownership chart",
  "signed officer affidavit (ownership & control)",
];

function missingDocCount(client: ImporterClient): number {
  const uploaded = client.uploadedDocs.map((d) => d.filename.toLowerCase());
  return REQUIRED_DOC_LABELS.filter(
    (key) => !uploaded.some((f) => f.includes(key))
  ).length;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function pathLabel(p: QualificationPath | null): string {
  if (!p) return "—";
  return p === "beneficial-ownership"
    ? "Beneficial Ownership"
    : "Real Estate";
}

function ctpLabel(v: ImporterClient["ctpAtStatus"]): string {
  switch (v) {
    case "none":
      return "None";
    case "applied-jan-2027":
      return "Applied by Jan 31";
    case "validated":
      return "Validated";
  }
}

export default function Dashboard() {
  const { clients, addClient } = useVault();
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ClientStatus | "all">("all");
  const [addOpen, setAddOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    setDaysLeft(daysUntilEnforcement());
  }, []);

  const filtered = filterClients(
    clients,
    search,
    statusFilter === "all" ? undefined : statusFilter
  );

  const verifiedUS = clients.filter((c) => c.status === "verified-us").length;
  const verifiedForeign = clients.filter(
    (c) => c.status === "verified-foreign"
  ).length;
  const actionNeeded = clients.filter(
    (c) => c.status === "docs-missing" || c.status === "ready-for-review"
  ).length;
  const recheckDue = clients.filter((c) => c.status === "re-check-due").length;

  const handleAddClient = (formData: FormData) => {
    const companyName = formData.get("companyName") as string;
    const contactEmail = formData.get("contactEmail") as string;
    const ein = formData.get("ein") as string;
    const priorYear = formData.get("priorYearEnteredValue");
    addClient({
      companyName,
      contactEmail,
      ein,
      stateOfOrganization: "",
      entityType: "",
      qualificationPath: null,
      ctpAtStatus: "none",
      priorYearEnteredValue:
        priorYear === "" || priorYear == null ? null : Number(priorYear),
      beneficialOwners: [],
    });
    setAddOpen(false);
  };

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/upload/${token}`);
    setCopied(token);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Importers</h1>
          <p className="text-sm text-muted-foreground">
            Track importer qualification, document completeness, and broker
            sign-off ahead of the May 5, 2027 CBP enforcement deadline.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Add Client
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCsvOpen(true)}>
            <Upload className="h-4 w-4 mr-2" /> Bulk CSV Import (Mock)
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          title="Days Until Enforcement"
          value={daysLeft ?? "—"}
          subtitle="May 5, 2027 — full broker enforcement"
          icon={<Clock className="h-5 w-5" />}
          variant="default"
        />
        <MetricCard
          title="Total Importers"
          value={clients.length}
          subtitle="All tracked importers of record"
          icon={<Users className="h-5 w-5" />}
          variant="secondary"
        />
        <MetricCard
          title="Verified (U.S. / Foreign)"
          value={`${verifiedUS} / ${verifiedForeign}`}
          subtitle="Completed broker sign-off"
          icon={<ShieldCheck className="h-5 w-5" />}
          variant="success"
        />
        <MetricCard
          title="Action Needed"
          value={actionNeeded}
          subtitle="Docs missing or ready for review"
          icon={<AlertTriangle className="h-5 w-5" />}
          variant="danger"
        />
        <MetricCard
          title="Re-check Due"
          value={recheckDue}
          subtitle="Annual ownership refresh triggered"
          icon={<Clock className="h-5 w-5" />}
          variant="warning"
        />
      </div>

      {/* Table */}
      <Card className="no-print">
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4" />
            <Input
              placeholder="Search company, EIN, or contact…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-[260px]"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as ClientStatus | "all")}
          >
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectLabel>Filter by status</SelectLabel>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectSeparator />
              {FILTERS.map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-input text-muted-foreground">
                  <th className="pb-3 font-medium">Company</th>
                  <th className="pb-3 font-medium">Entity Type / State</th>
                  <th className="pb-3 font-medium">Qualification Path</th>
                  <th className="pb-3 font-medium">Missing Items</th>
                  <th className="pb-3 font-medium">CTPAT Status</th>
                  <th className="pb-3 font-medium">Verification Status</th>
                  <th className="pb-3 font-medium">Next Re-check</th>
                  <th className="pb-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((client) => (
                  <tr
                    key={client.id}
                    className="border-b border-input hover:bg-accent transition-colors"
                  >
                    <td className="p-4">
                      <div className="font-medium">{client.companyName}</div>
                      <div className="text-xs text-muted-foreground">
                        {client.contactEmail} • {client.ein}
                      </div>
                    </td>
                    <td className="p-4">
                      {client.entityType} / {client.stateOfOrganization || "—"}
                    </td>
                    <td className="p-4">{pathLabel(client.qualificationPath)}</td>
                    <td className="p-4">
                      {missingDocCount(client) > 0 ? (
                        <Badge variant="danger">
                          {missingDocCount(client)} missing
                        </Badge>
                      ) : (
                        <Badge variant="success">Complete</Badge>
                      )}
                    </td>
                    <td className="p-4">{ctpLabel(client.ctpAtStatus)}</td>
                    <td className="p-4">
                      <Badge variant={STATUS_VARIANT[client.status]}>
                        {STATUS_LABEL[client.status]}
                      </Badge>
                    </td>
                    <td className="p-4">
                      {client.nextReCheckDate ? (
                        <span className="text-sm">
                          {formatDate(client.nextReCheckDate)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                          title="Review client"
                        >
                          <a href={`/clients/${client.id}`}>
                            <FileText className="h-4 w-4" />
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyLink(client.uploadToken)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                        >
                          <a href={`/clients/${client.id}/dossier`}>
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h6a2 2 0 002-2V6a2 2 0 012-2h2a2 2 0 012 2z" />
                            </svg>
                          </a>
                        </Button>
                      </div>
                      {copied === client.uploadToken && (
                        <p className="text-xs text-emerald-600 mt-1">
                          Link copied
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      No importers match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Importer</DialogTitle>
            <DialogDescription>
              Generates a secure upload link to share with the importer.
            </DialogDescription>
          </DialogHeader>
          <form action={handleAddClient} className="space-y-4 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Company Name</Label>
                <Input name="companyName" required />
              </div>
              <div className="space-y-1">
                <Label>Contact Email</Label>
                <Input type="email" name="contactEmail" required />
              </div>
              <div className="space-y-1">
                <Label>EIN / Importer Number</Label>
                <Input name="ein" required />
              </div>
              <div className="space-y-1">
                <Label>Prior-Year Entered Value (optional)</Label>
                <Input type="number" name="priorYearEnteredValue" />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit">Create Client &amp; Generate Link</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={csvOpen} onOpenChange={setCsvOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk CSV Import (Mock)</DialogTitle>
            <DialogDescription>
              Paste tab-separated values (Company, Email, EIN). This is a mock
              — no file is actually read.
            </DialogDescription>
          </DialogHeader>
          <div className="p-4 space-y-4">
            <textarea
              className="w-full h-32 border border-input rounded-md p-2 text-sm font-mono"
              placeholder="Lone Star Tools LLC	ops@lonestartools.example	27-1234567"
            />
            <Button onClick={() => setCsvOpen(false)}>Import (Mock)</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  icon,
  variant,
}: {
  title: string;
  value: React.ReactNode;
  subtitle: string;
  icon: React.ReactNode;
  variant: "default" | "secondary" | "success" | "warning" | "danger";
}) {
  const borderColor =
    variant === "success"
      ? "border-emerald-200"
      : variant === "warning"
        ? "border-amber-200"
        : variant === "danger"
          ? "border-rose-200"
          : "border-input";
  const textColor =
    variant === "success"
      ? "text-emerald-900"
      : variant === "warning"
        ? "text-amber-900"
        : variant === "danger"
          ? "text-rose-900"
          : "text-foreground";
  return (
    <Card className={`p-5 ${borderColor}`}>
      <div className="flex flex-row items-center justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            {title}
          </p>
          <div className="text-2xl font-bold mt-1 {textColor}">{value}</div>
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        </div>
        <div className="p-2 rounded-md bg-muted/50">{icon}</div>
      </div>
    </Card>
  );
}

function DialogFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-row-reverse gap-2 border-t pt-4">{children}</div>
  );
}

function filterClients(
  clients: ImporterClient[],
  search: string,
  status?: ClientStatus
) {
  const q = search.toLowerCase();
  return clients.filter((c) => {
    const matchSearch =
      c.companyName.toLowerCase().includes(q) ||
      c.contactEmail.toLowerCase().includes(q) ||
      c.ein.toLowerCase().includes(q);
    const matchStatus = !status || c.status === status;
    return matchSearch && matchStatus;
  });
}
