"use client";

import { useState } from "react";
import { useVault } from "@/lib/store";
import type {
  ClientStatus,
  Determination,
  DocStatus,
  ImporterClient,
} from "@/lib/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  AlertTriangle,
  ShieldCheck,
  Users,
  FileText,
  Mail,
  Shield,
  Clock,
  Copy,
  CheckCircle2,
  Lock,
  Edit3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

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

interface ClientPageProps {
  params: { id: string };
}

export default function ClientReview({ params }: ClientPageProps) {
  const {
    clients,
    updateClient,
    toggleDoc,
    lockAudit,
  } = useVault();
  const id = params.id as string;
  const client = clients.find((c) => c.id === id);

  if (!client) {
    return (
      <div className="max-w-xl mx-auto py-10 text-center">
        <h1 className="text-xl font-semibold">Client Not Found</h1>
        <Button onClick={() => (window.location.href = "/")}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  const [determination, setDetermination] = useState<Determination>(
    client.brokerDecision ?? "verified-us"
  );
  const [rationale, setRationale] = useState(client.brokerRationale ?? "");
  const [brokerName, setBrokerName] = useState(client.brokerName ?? "");
  const [brokerLicense, setBrokerLicense] = useState(
    client.brokerLicenseNumber ?? ""
  );
  const [nextReCheck, setNextReCheck] = useState(
    client.nextReCheckDate ?? ""
  );
  const [emailOpen, setEmailOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const missingItems = missingItemList(client);
  const usCount = client.beneficialOwners.filter(
    (o) => o.citizenshipStatus === "us-citizen" || o.citizenshipStatus === "lpr"
  ).length;
  const nonUsCount = client.beneficialOwners.filter(
    (o) => o.citizenshipStatus === "non-us"
  ).length;
  const totalBO = client.beneficialOwners.length;
  const usHeadcountPct = totalBO > 0 ? (usCount / totalBO) * 100 : 0;
  const headcountPass = usHeadcountPct >= 51;

  const chaseEmail = generateChaseEmail(client);

  const handleLock = () => {
    lockAudit(client.id);
    updateClient(client.id, {
      brokerDecision: determination,
      brokerRationale: rationale,
      brokerName,
      brokerLicenseNumber: brokerLicense,
      nextReCheckDate: nextReCheck || addOneYear(new Date()),
      status:
        determination === "verified-us"
          ? "verified-us"
          : determination === "verified-foreign"
            ? "verified-foreign"
            : determination === "exempt-ctpat-pending"
              ? "verified-foreign"
              : "re-check-due",
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {client.companyName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {client.ein} • {client.entityType} / {client.stateOfOrganization} •{" "}
            <span className={`font-medium`}>
              {client.uploadedDocs.length} document(s) on file
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={STATUS_VARIANT[client.status]}>
            {STATUS_LABEL[client.status]}
          </Badge>
          <a
            href={`/clients/${client.id}/dossier`}
            className="no-print inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-accent"
          >
            <FileText className="h-4 w-4" /> View Dossier
          </a>
        </div>
      </div>

      {/* Alert banner */}
      {missingItems.length > 0 && (
        <Card className="border-rose-200 bg-rose-50/50">
          <CardHeader className="p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-semibold text-rose-900">
                Missing or Incomplete Items
              </h3>
              <p className="text-sm text-rose-800">
                {missingItems.length} item(s) must be resolved before sign-off.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <ul className="list-disc list-inside space-y-1 text-sm text-rose-800">
              {missingItems.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-12">
        {/* Left column: headcount + docs */}
        <div className="md:col-span-7 space-y-6">
          {/* Beneficial Owner Headcount Calculator */}
          <Card>
            <CardHeader className="flex items-center justify-between">
              <div>
                <CardTitle>Beneficial Owner Headcount Calculator</CardTitle>
                <CardDescription>
                  Headcount-based indicator (not legal advice): 51%+ of
                  beneficial owners must be U.S. citizens or LPRs.
                </CardDescription>
              </div>
              <Badge variant={headcountPass ? "success" : "danger"}>
                {headcountPass ? "Passes 51% headcount" : "Below 51% headcount"}
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <StatTile
                  title="Total Beneficial Owners"
                  value={totalBO}
                  subtitle="25%+ equity or substantial control"
                />
                <StatTile
                  title="U.S. Citizen / LPR"
                  value={usCount}
                  subtitle={usHeadcountPct.toFixed(0) + "% of headcount"}
                  variant="success"
                />
                <StatTile
                  title="Non-U.S."
                  value={nonUsCount}
                  subtitle={totalBO > 0 ? ((nonUsCount / totalBO) * 100).toFixed(0) + "% of headcount" : "0% of headcount"}
                  variant="muted"
                />
              </div>
              <Separator className="my-4" />
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    U.S. Headcount %
                  </span>
                  <span className="font-mono font-semibold">
                    {usHeadcountPct.toFixed(0)}%
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className={`h-full rounded-full ${
                      headcountPass ? "bg-emerald-600" : "bg-rose-600"
                    }`}
                    style={{ width: `${Math.min(usHeadcountPct, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Informational indicator only — not legal advice. The licensed
                  broker records the final determination.
                </p>
              </div>
              {totalBO === 0 && (
                <p className="text-xs text-muted-foreground">
                  No beneficial owners recorded for this client.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Document Review Checklist */}
          <Card>
            <CardHeader>
              <CardTitle>Document Review Checklist</CardTitle>
              <CardDescription>
                Toggle each document Approved or Rejected — Rejected requests a
                re-upload.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {client.uploadedDocs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No documents uploaded yet.
                </p>
              ) : (
                client.uploadedDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-3 border rounded-lg bg-background"
                  >
                    <div className="flex items-center gap-3 flex-1">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="font-medium text-sm">
                          {doc.filename}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(doc.uploadedAt).toLocaleString()} •{" "}
                          {(doc.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    </div>
                    <Select
                      value={doc.status}
                      onValueChange={(v) =>
                        toggleDoc(client.id, doc.id, v as DocStatus)
                      }
                    >
                      <SelectTrigger className="w-48">
                        <SelectValue placeholder={doc.status} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="approved">
                          Approved
                        </SelectItem>
                        <SelectItem value="rejected">
                          Rejected — Request Re-upload
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column: chase email + sign-off */}
        <div className="md:col-span-5 space-y-6">
          {/* Chase Email */}
          <Card>
            <CardHeader>
              <CardTitle>Automated Chase Email</CardTitle>
              <CardDescription>
                Preview and copy a follow-up email listing only the missing
                documents for this client.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {missingItems.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No missing documents to chase.
                </p>
              ) : (
                <>
                  <div className="border border-input rounded-lg p-4 bg-background font-mono text-sm whitespace-pre-wrap break-all">
                    {chaseEmail}
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                  <Button
                    onClick={() => {
                      navigator.clipboard.writeText(chaseEmail);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    variant="outline"
                    size="sm"
                  >
                    {copied ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 mr-2" /> Copy Email
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEmailOpen(true)}
                  >
                    <Mail className="h-4 w-4 mr-2" /> Open Composer
                  </Button>
                </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Broker Decision & Sign-Off */}
          <Card>
            <CardHeader>
              <CardTitle>Broker Determination &amp; Sign-Off</CardTitle>
              <CardDescription>
                The licensed customs broker records the final determination and
                locks the 5-year audit record.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Determination</Label>
                <Select
                  value={determination}
                  onValueChange={(v) => setDetermination(v as Determination)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select determination" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="verified-us">
                      Verified — U.S. IOR
                    </SelectItem>
                    <SelectItem value="verified-foreign">
                      Verified — Foreign IOR (CTPAT Required)
                    </SelectItem>
                    <SelectItem value="exempt-ctpat-pending">
                      Exempt (Pending CTPAT Application until Jul 2028)
                    </SelectItem>
                    <SelectItem value="escalated">
                      Escalated / Needs Counsel
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Broker Rationale (required)</Label>
                <Textarea
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  rows={4}
                  placeholder="Record the basis for this determination…"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Broker Name</Label>
                  <Input
                    value={brokerName}
                    onChange={(e) => setBrokerName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Broker License #</Label>
                  <Input
                    value={brokerLicense}
                    onChange={(e) => setBrokerLicense(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Next Re-Check Date</Label>
                <Input
                  type="date"
                  value={nextReCheck}
                  onChange={(e) => setNextReCheck(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Defaults to one year from sign-off.
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                Locking creates a timestamped, read-only audit snapshot retained
                for 5 years under 19 CFR §§ 111.21(a) & 111.23(b).
              </p>
            </CardContent>
            <CardFooter>
              <Button
                onClick={handleLock}
                disabled={!rationale.trim() || !brokerName.trim()}
                className="w-full"
              >
                <Lock className="h-4 w-4 mr-2" />
                Lock 5-Year Audit Record
              </Button>
            </CardFooter>
          </Card>

          {client.auditRecord && (
            <Card className="border-emerald-200 bg-emerald-50/50">
              <CardHeader>
                <CardTitle>Audit Record Locked</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-3">
                  <Lock className="h-4 w-4 text-emerald-600" />
                  <div>
                    <div className="font-medium text-sm">
                      Record {client.auditRecord.recordId}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Locked {formatDate(client.auditRecord.lockedAt)}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>
                    Retention expiry:{nbsp()}
                    <span className="font-medium">
                      {formatDate(client.auditRecord.retentionExpiry)}
                    </span>
                  </div>
                  <div>
                    Read-only snapshot retained for 5 years.
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );

}

function missingItemList(client: ImporterClient): string[] {
  const items: string[] = [];
  const names = client.uploadedDocs.map((d) => d.filename.toLowerCase());

  const required = [
    { key: "formation", label: "Articles of Incorporation / Formation Papers" },
    { key: "affidavit", label: "Signed Officer Affidavit (ownership & control)" },
    { key: "poa", label: "Power of Attorney (POA) & CBP Form 5106" },
  ];

  for (const r of required) {
    if (!names.some((n) => n.includes(r.key))) {
      items.push(`${r.label} not uploaded`);
    }
  }

  if (
    client.beneficialOwners.some((o) => o.parentHoldingEntityDisclosure) &&
    !names.some((n) => n.includes("ownership-chart"))
  ) {
    items.push("Ownership chart missing for parent company");
  }

  const usCount = client.beneficialOwners.filter(
    (o) => o.citizenshipStatus === "us-citizen" || o.citizenshipStatus === "lpr"
  ).length;
  if (usCount === 0 && client.beneficialOwners.length > 0) {
    items.push("No U.S. citizen / LPR beneficial owner recorded");
  }

  if (client.qualificationPath === "real-estate") {
    if (!client.realEstate?.freeOfLiens) {
      items.push("Real estate is not confirmed free of liens/mortgages");
    }
  }

  return items;
}

function generateChaseEmail(client: ImporterClient): string {
  const missing = missingItemList(client);
  if (missing.length === 0) return "No missing documents.";

  const lines = missing.map((m) => `- ${m}`).join("\n");
  return [
    `Subject: Action Required — Outstanding IOR Documents for ${client.companyName}`,
    "",
    `Dear ${client.companyName} team,`,
    "",
    "Thank you for beginning the U.S. Importer of Record verification process. "
      + "To complete your file ahead of the May 5, 2027 CBP enforcement deadline, "
      + "please provide the following outstanding items:",
    "",
    lines,
    "",
    "Once received, we will complete our review and lock your 5-year audit record.",
    "",
    "Regards,",
    "Customs Brokerage Compliance Team",
  ].join("\n");
}

function nbsp() {
  return "\u00A0";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function addOneYear(date: Date): string {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().split("T")[0];
}

function StatTile({
  title,
  value,
  subtitle,
  variant,
}: {
  title: string;
  value: number | string;
  subtitle: string;
  variant?: "success" | "muted" | "default";
}) {
  return (
    <div className="p-4 rounded-lg border border-input bg-background">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm font-medium text-foreground">{title}</div>
      <div className="text-xs text-muted-foreground">{subtitle}</div>
    </div>
  );
}
