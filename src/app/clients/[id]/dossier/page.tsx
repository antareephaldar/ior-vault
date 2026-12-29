"use client";

import { useVault } from "@/lib/store";
import type { ImporterClient } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Lock, Shield, FileText, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DossierPageProps {
  params: { id: string };
}

const PATH_LABEL: Record<string, string> = {
  "beneficial-ownership": "Beneficial Ownership (51%+ U.S. headcount)",
  "real-estate": "Unencumbered U.S. Real Estate Alternative",
};

const DETERMINATION_LABEL: Record<string, string> = {
  "verified-us": "Verified — U.S. IOR",
  "verified-foreign": "Verified — Foreign IOR (CTPAT Required)",
  "exempt-ctpat-pending": "Exempt — Pending CTPAT Application (until Jul 2028)",
  "escalated": "Escalated / Needs Counsel",
};

export default function Dossier({ params }: DossierPageProps) {
  const { clients } = useVault();
  const id = params.id as string;
  const client = clients.find((c) => c.id === id);

  if (!client) {
    return (
      <div className="max-w-xl mx-auto py-10 text-center no-print">
        <h1 className="text-xl font-semibold">Dossier Not Found</h1>
        <Button onClick={() => (window.location.href = "/")}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  const record = client.auditRecord;
  const usCount = client.beneficialOwners.filter(
    (o) => o.citizenshipStatus === "us-citizen" || o.citizenshipStatus === "lpr"
  ).length;
  const nonUsCount = client.beneficialOwners.filter(
    (o) => o.citizenshipStatus === "non-us"
  ).length;
  const totalBO = client.beneficialOwners.length;
  const usPct = totalBO > 0 ? ((usCount / totalBO) * 100).toFixed(0) : "0";

  const declarationFields = [
    {
      label: "IOR Qualification Basis",
      value: client.qualificationPath
        ? PATH_LABEL[client.qualificationPath]
        : "Not declared",
      note: "19 CFR 110.2 — U.S. IOR qualification test applied",
    },
    {
      label: "Beneficial Owner U.S. Headcount %",
      value: `${usPct}% (${usCount} of ${totalBO})`,
      note: "Headcount indicator — informational only, not legal advice",
    },
    {
      label: "5-Year Recordkeeping Retention",
      value: record
        ? `Expires ${formatDate(record.retentionExpiry)}`
        : "Not yet locked",
      note: "19 CFR §§ 111.21(a) & 111.23(b)",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6 no-print">
      {/* Dossier print surface */}
      <div className="dossier p-8 md:p-12 border border-input bg-white shadow-sm">
        <div className="print-header mb-8 border-b border-slate-200 pb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <Shield className="h-6 w-6 text-navy-600" />
              <span className="ml-2 text-xl font-bold tracking-tight">
                IOR Vault — Audit Dossier
              </span>
            </div>
            <Badge variant="default" className="text-xs">
              5-Year CBP Recordkeeping
            </Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="p-3 rounded-lg border border-input bg-slate-50">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">
                Record ID
              </div>
              <div className="font-mono font-semibold text-sm">
                {record ? record.recordId : "NOT LOCKED"}
              </div>
            </div>
            <div className="p-3 rounded-lg border border-input bg-slate-50">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">
                Locked Timestamp
              </div>
              <div className="font-semibold text-sm">
                {record ? formatDate(record.lockedAt) : "—"}
              </div>
            </div>
            <div className="p-3 rounded-lg border border-input bg-slate-50">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">
                Retention Expiry
              </div>
              <div className="font-semibold text-sm text-rose-700">
                {record ? formatDate(record.retentionExpiry) : "—"}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                19 CFR §§ 111.21(a) &amp; 111.23(b)
              </div>
            </div>
          </div>
        </div>

        {/* Importer Profile */}
        <section className="mb-8">
          <h2 className="text-lg font-bold mb-2 flex items-center gap-2">
            <FileText className="h-5 w-5" /> Importer Profile
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div><span className="text-muted-foreground">Company:</span> {client.companyName}</div>
            <div><span className="text-muted-foreground">EIN / Importer No.:</span> {client.ein}</div>
            <div><span className="text-muted-foreground">Entity Type / State:</span> {client.entityType} / {client.stateOfOrganization}</div>
            <div><span className="text-muted-foreground">Contact Email:</span> {client.contactEmail}</div>
            <div><span className="text-muted-foreground">Qualification Path:</span> {PATH_LABEL[client.qualificationPath ?? ""] || "—"}</div>
            <div>
              <span className="text-muted-foreground">CTPAT Status:</span>{" "}
              <Badge variant="default" className="text-xs">
                {client.ctpAtStatus}
              </Badge>
            </div>
            {client.qualificationPath === "real-estate" && client.realEstate && (
              <>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Real Estate:</span>{" "}
                  {client.realEstate.propertyAddress}
                </div>
                <div>
                  <span className="text-muted-foreground">Est. Value:</span>{" "}
                  ${client.realEstate.estimatedValue.toLocaleString()}
                </div>
                <div>
                  <span className="text-muted-foreground">Free of Liens:</span>{" "}
                  {client.realEstate.freeOfLiens ? "Yes" : "No"}
                </div>
              </>
            )}
            <div><span className="text-muted-foreground">Verification Status:</span> {client.status.replace(/-/g, " ")}</div>
          </div>
        </section>

        {/* Beneficial Owner Headcount Table */}
        <section className="mb-8">
          <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
            <UsersIcon className="h-5 w-5" /> Beneficial Owner Headcount
          </h2>
          <p className="text-xs text-muted-foreground mb-4">
            Beneficial owner = anyone with 25%+ ownership or substantial
            control. Headcount indicator against the 51% U.S. citizen/LPR rule
            — informational only, not legal advice.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-left">
                  <th className="pb-2 text-muted-foreground font-semibold">Name</th>
                  <th className="pb-2 text-muted-foreground font-semibold">Title / Role</th>
                  <th className="pb-2 text-muted-foreground font-semibold text-right">Ownership %</th>
                  <th className="pb-2 text-muted-foreground font-semibold">Control</th>
                  <th className="pb-2 text-muted-foreground font-semibold">Citizenship</th>
                </tr>
              </thead>
              <tbody>
                {client.beneficialOwners.length === 0 ? (
                  <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">No beneficial owners recorded.</td></tr>
                ) : (
                  client.beneficialOwners.map((o) => (
                    <tr key={o.id} className="border-b border-slate-100">
                      <td className="p-3 font-medium">{o.name}</td>
                      <td className="p-3">{o.title}</td>
                      <td className="p-3 text-right">{o.ownershipPercent}%</td>
                      <td className="p-3">{o.controlRole ? "Yes" : "No"}</td>
                      <td className="p-3">{o.citizenshipStatus.replace("-", " ").replace(/\b\w/g, (l) => l.toUpperCase())}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-4 p-3 rounded-lg border border-input bg-slate-50 text-sm">
            <div className="flex justify-between">
              <span className="font-medium">U.S. Citizen / LPR:</span>
              <span className="font-semibold">{usCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium">Non-U.S.:</span>
              <span className="font-semibold">{nonUsCount}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200">
              <span className="font-medium">U.S. Headcount %:</span>
              <span className={`font-semibold ${Number(usPct) >= 51 ? "text-emerald-700" : "text-rose-700"}`}>
                {usPct}%
              </span>
            </div>
          </div>
        </section>

        {/* Document Inventory */}
        <section className="mb-8">
          <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
            <FileText className="h-5 w-5" /> Uploaded Document Inventory
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-left">
                  <th className="pb-2 text-muted-foreground font-semibold">Filename</th>
                  <th className="pb-2 text-muted-foreground font-semibold">Uploaded</th>
                  <th className="pb-2 text-muted-foreground font-semibold text-right">Size</th>
                  <th className="pb-2 text-muted-foreground font-semibold">Review Status</th>
                </tr>
              </thead>
              <tbody>
                {client.uploadedDocs.length === 0 ? (
                  <tr><td colSpan={4} className="p-4 text-center text-muted-foreground">No documents uploaded.</td></tr>
                ) : (
                  client.uploadedDocs.map((d) => (
                    <tr key={d.id} className="border-b border-slate-100">
                      <td className="p-3 font-medium">{d.filename}</td>
                      <td className="p-3">{new Date(d.uploadedAt).toLocaleString()}</td>
                      <td className="p-3 text-right">{(d.size / 1024).toFixed(1)} KB</td>
                      <td className="p-3">
                        <Badge variant={d.status === "approved" ? "success" : d.status === "rejected" ? "danger" : "muted"} className="text-xs">
                          {d.status.replace("-", " ")}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* CBP Declaration Summary */}
        <section className="mb-8">
          <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
            <Clock className="h-5 w-5" /> CBP Forms 3461 / 7501 Declaration Summary
          </h2>
          <p className="text-xs text-muted-foreground mb-4">
            Preview of the 3 new declaration fields for CBP entry filings.
          </p>
          <div className="space-y-3">
            {declarationFields.map((f) => (
              <div key={f.label} className="p-4 rounded-lg border border-input bg-slate-50">
                <div className="text-xs text-muted-foreground uppercase tracking-wider">{f.label}</div>
                <div className="font-semibold text-sm">{f.value}</div>
                <div className="text-xs text-muted-foreground mt-1">{f.note}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            The licensed customs broker remains responsible for accurate ACE /
            CBP declarations. This summary supports recordkeeping only.
          </p>
        </section>

        {/* Broker Determination */}
        <section className="mb-8">
          <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
            <Lock className="h-5 w-5" /> Broker Determination &amp; Sign-Off
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm mb-4">
            <div><span className="text-muted-foreground">Determination:</span> {DETERMINATION_LABEL[client.brokerDecision ?? ""] || "—"}</div>
            <div><span className="text-muted-foreground">Next Re-Check:</span> {client.nextReCheckDate ? formatDate(client.nextReCheckDate) : "—"}</div>
            <div><span className="text-muted-foreground">Broker:</span> {client.brokerName || "—"}</div>
            <div><span className="text-muted-foreground">License #:</span> {client.brokerLicenseNumber || "—"}</div>
          </div>
          <div className="p-4 rounded-lg border border-input bg-slate-50 text-sm">
            <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Written Rationale</div>
            <div className="whitespace-pre-wrap">{client.brokerRationale || "No rationale recorded."}</div>
          </div>
          {client.brokerDecision && (
            <div className="mt-4 flex items-center gap-2 text-xs text-emerald-700">
              <CheckCircle2Icon className="h-4 w-4" />
              <span>Digitally signed and locked by the broker of record.</span>
            </div>
          )}
        </section>

        {/* Disclaimer */}
        <section className="pt-6 border-t border-slate-200">
          <p className="text-xs text-muted-foreground italic">
            Prepared for CBP broker due-diligence recordkeeping under the CBP
            Interim Final Rule (Nov 6, 2026) and EO 14411. Not legal advice.
            Does not detect forged documents or adjudicate "substantial
            control." The licensed customs broker records the final
            determination and rationale. Retention: 5 years per 19 CFR
            §§ 111.21(a) &amp; 111.23(b).
          </p>
        </section>
      </div>

      <div className="flex justify-end no-print">
        <Button onClick={() => window.print()} className="no-print">
          <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h6a2 2 0 002-2V6a2 2 0 012-2h2a2 2 0 012 2z" />
          </svg>
          Print / Save as PDF
        </Button>
      </div>
    </div>
  );

  function UsersIcon({ className }: { className?: string }) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
        <circle cx="9" cy="7" r="4" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
      </svg>
    );
  }

  function CheckCircle2Icon({ className }: { className?: string }) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7" />
      </svg>
    );
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
