"use client";

import { useEffect, useState } from "react";
import { useVault } from "@/lib/store";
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
  Mail,
  Upload,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  AlertTriangle,
  Plus,
  Users,
  Building,
  FileText,
  ShieldCheck,
} from "lucide-react";
import type {
  BeneficialOwner,
  QualificationPath,
  UploadSubmission,
} from "@/lib/types";
import { Button } from "@/components/ui/button";

const STEP_TITLES = [
  "Entity Details",
  "Qualification Path",
  "Document Uploads",
  "Submit & Confirm",
];

const REQUIRED_DOCS = [
  {
    key: "formation",
    label: "Articles of Incorporation / Formation Papers",
    hint: "Required for all importers",
  },
  {
    key: "ownership-chart",
    label: "Organizational / Parent-Company Ownership Chart",
    hint: "Required if a parent or holding company exists",
  },
  {
    key: "citizenship",
    label: "Proof of Citizenship / Green Card",
    hint: "For each U.S. citizen / LPR beneficial owner",
  },
  {
    key: "affidavit",
    label: "Signed Officer Affidavit",
    hint: "Verifying ownership & control",
  },
  {
    key: "poa",
    label: "Power of Attorney & CBP Form 5106",
    hint: "Broker POA and CBP Form 5106 on file",
  },
] as const;

function emptyOwner(): BeneficialOwner {
  return {
    id: crypto.randomUUID(),
    name: "",
    title: "",
    ownershipPercent: 0,
    controlRole: false,
    citizenshipStatus: "non-us",
    parentHoldingEntityDisclosure: false,
  };
}

interface UploadPageProps {
  params: { token: string };
}

export default function UploadPortal({ params }: UploadPageProps) {
  const { submitUpload } = useVault();
  const token = params.token as string;
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<"ready" | "docs-missing" | null>(null);

  // Step 1: Entity Details
  const [companyName, setCompanyName] = useState("");
  const [ein, setEIN] = useState("");
  const [stateOfOrg, setStateOfOrg] = useState("");
  const [entityType, setEntityType] = useState("");
  const [ctpAtStatus, setCtpAtStatus] = useState<
    "none" | "applied-jan-2027" | "validated"
  >("none");
  const [priorYearEnteredValue, setPriorYearEnteredValue] = useState("");

  // Step 2: Qualification Path
  const [qualificationPath, setQualificationPath] = useState<
    QualificationPath | null
  >(null);
  const [owners, setOwners] = useState<BeneficialOwner[]>([]);
  const [parentCompanyDisclosed, setParentCompanyDisclosed] = useState(false);
  // Real estate
  const [propertyAddress, setPropertyAddress] = useState("");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [freeOfLiens, setFreeOfLiens] = useState(true);

  // Step 3: Documents
  const [docs, setDocs] = useState<{ key: string; filename: string; size: number; uploadedAt: string }[]>([]);

  useEffect(() => {
    setDocs(
      REQUIRED_DOCS.map((d) => ({
        key: d.key,
        filename: defaultFilename(d.key),
        size: defaultSize(d.key),
        uploadedAt: new Date().toISOString(),
      }))
    );
  }, []);

  const isOwnerPath = qualificationPath === "beneficial-ownership";
  const isRealEstatePath = qualificationPath === "real-estate";

  const missingDocKeys = () => {
    const names = docs.map((d) => d.filename.toLowerCase());
    return REQUIRED_DOCS.filter((d) => {
      const has = names.some((n) => n.includes(d.key));
      if (d.key === "ownership-chart" && parentCompanyDisclosed) return !has;
      return !has;
    });
  };

  const allFilled = docs.every((d) => d.filename.trim().length > 0);

  function goNext() {
    if (step < 3) setStep((s) => s + 1);
  }
  function goPrev() {
    if (step > 0) setStep((s) => s - 1);
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const submission: UploadSubmission = {
      companyName,
      ein,
      stateOfOrganization: stateOfOrg,
      entityType,
      ctpAtStatus,
      qualificationPath: qualificationPath!,
      beneficialOwners: owners,
      realEstate:
        isRealEstatePath
          ? {
              propertyAddress,
              estimatedValue: Number(estimatedValue) || 0,
              freeOfLiens,
            }
          : undefined,
      documents: docs.map((d) => ({
        filename: d.filename,
        size: d.size,
        uploadedAt: d.uploadedAt,
      })),
      parentCompanyDisclosed,
      priorYearEnteredValue:
        priorYearEnteredValue === "" || priorYearEnteredValue == null
          ? null
          : Number(priorYearEnteredValue),
    };
    submitUpload(token, submission);
    setSubmitting(false);
    setSubmitted(true);
    setResult(missingDocKeys().length > 0 ? "docs-missing" : "ready");
  };

  const progress = ((step + 1) / 4) * 100;

  const canProceed = (): boolean => {
    if (step === 0) {
      return (
        companyName.trim().length > 0 &&
        ein.trim().length > 0 &&
        stateOfOrg.trim().length > 0 &&
        entityType.trim().length > 0
      );
    }
    if (step === 1) {
      if (!qualificationPath) return false;
      if (isOwnerPath) {
        return owners.every(
          (o) => o.name.trim().length > 0 && o.title.trim().length > 0
        );
      }
      if (isRealEstatePath) {
        return (
          propertyAddress.trim().length > 0 &&
          estimatedValue.trim().length > 0
        );
      }
      return true;
    }
    if (step === 2) {
      return allFilled && missingDocKeys().length === 0;
    }
    return true;
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>
              {result === "ready"
                ? "Submission Received"
                : "Submission Received — Documents Missing"}
            </CardTitle>
            <CardDescription>
              {result === "ready"
                ? "Your upload portal submission has been recorded. The broker has been notified that your file is ready for review."
                : "Your submission was recorded, but required documents were skipped. The broker has been notified that documents are missing."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              {result === "ready" ? (
                <Badge variant="success">Ready for Review</Badge>
              ) : (
                <Badge variant="danger">Docs Missing</Badge>
              )}
              <span className="text-sm text-muted-foreground">
                Secure upload link:{" "}
                <code className="font-mono text-xs break-all opacity-70">
                  {typeof window !== "undefined" ? window.location.origin : ""}/upload/{token}
                </code>
              </span>
            </div>
            <div className="border border-input rounded-lg p-4 text-sm">
              <p className="font-medium mb-2">What happens next:</p>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                <li>
                  The broker reviews your qualification path and documents.
                </li>
                <li>
                  You will receive a chase email if anything is missing.
                </li>
                <li>
                  Once signed off, a 5-year audit record is locked.
                </li>
              </ul>
            </div>
          </CardContent>
          <CardFooter>
            <Button
              onClick={() => (window.location.href = "/")}
              className="w-full"
            >
              Return to Broker Dashboard
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Client Upload Portal
          </h1>
          <p className="text-sm text-muted-foreground">
            Secure submission for{" "}
            <span className="font-medium">{companyName || "this importer"}</span>
            . Link:{" "}
            <code className="font-mono text-xs break-all opacity-70">
              {typeof window !== "undefined" ? window.location.origin : ""}/upload/{token}
            </code>
          </p>
        </div>
        <Badge
          variant={
            ctpAtStatus === "validated"
              ? "success"
              : ctpAtStatus === "applied-jan-2027"
                ? "warning"
                : "default"
          }
        >
          CTPAT:{nbsp()}
          {ctpAtStatus === "validated"
            ? "Validated"
            : ctpAtStatus === "applied-jan-2027"
              ? "Applied by Jan 31, 2027"
              : "None"}
        </Badge>
      </div>

      <div className="w-full bg-background border border-input rounded-xl shadow-sm overflow-hidden">
        <div className="flex items-center gap-2 px-6 py-3 border-b border-input bg-secondary/50">
          <div className="flex-1">
            <div className="h-1 bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Step {step + 1} of 4 — {STEP_TITLES[step]}
            </p>
          </div>
        </div>
        <div className="p-8 md:p-12">
          {step === 0 && (
            <EntityStep
              companyName={companyName}
              setCompanyName={setCompanyName}
              ein={ein}
              setEIN={setEIN}
              stateOfOrg={stateOfOrg}
              setStateOfOrg={setStateOfOrg}
              entityType={entityType}
              setEntityType={setEntityType}
              ctpAtStatus={ctpAtStatus}
              setCtpAtStatus={setCtpAtStatus}
              priorYearEnteredValue={priorYearEnteredValue}
              setPriorYearEnteredValue={setPriorYearEnteredValue}
            />
          )}
          {step === 1 && (
            <QualStep
              qualificationPath={qualificationPath}
              setQualificationPath={setQualificationPath}
              owners={owners}
              setOwners={setOwners}
              parentCompanyDisclosed={parentCompanyDisclosed}
              setParentCompanyDisclosed={setParentCompanyDisclosed}
              propertyAddress={propertyAddress}
              setPropertyAddress={setPropertyAddress}
              estimatedValue={estimatedValue}
              setEstimatedValue={setEstimatedValue}
              freeOfLiens={freeOfLiens}
              setFreeOfLiens={setFreeOfLiens}
            />
          )}
          {step === 2 && (
            <DocStep
              docs={docs}
              setDocs={setDocs}
              parentCompanyDisclosed={parentCompanyDisclosed}
            />
          )}
          {step === 3 && <PreviewStep />}
        </div>
        <div className="border-t border-input px-8 md:px-12 py-5 flex justify-between items-center bg-secondary/40">
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground">
              Secure link • No login required
            </span>
            <Mail className="h-4 w-4 opacity-50" />
          </div>
          <div className="flex items-center gap-3">
            {step > 0 && (
              <Button variant="outline" size="sm" onClick={goPrev}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
            )}
            {step < 3 ? (
              <Button onClick={goNext} disabled={!canProceed()}>
                Next <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                disabled={submitting || !canProceed()}
              >
                {submitting ? "Submitting…" : "Submit & Confirm"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function EntityStep({
  companyName,
  setCompanyName,
  ein,
  setEIN,
  stateOfOrg,
  setStateOfOrg,
  entityType,
  setEntityType,
  ctpAtStatus,
  setCtpAtStatus,
  priorYearEnteredValue,
  setPriorYearEnteredValue,
}: {
  companyName: string;
  setCompanyName: (v: string) => void;
  ein: string;
  setEIN: (v: string) => void;
  stateOfOrg: string;
  setStateOfOrg: (v: string) => void;
  entityType: string;
  setEntityType: (v: string) => void;
  ctpAtStatus: "none" | "applied-jan-2027" | "validated";
  setCtpAtStatus: (v: "none" | "applied-jan-2027" | "validated") => void;
  priorYearEnteredValue: string;
  setPriorYearEnteredValue: (v: string) => void;
}) {
  return (
    <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
      <Card>
        <CardHeader>
          <CardTitle>1. Entity Details</CardTitle>
          <CardDescription>
            Legal name, state of organization, EIN, and CTPAT status.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Legal Company Name</Label>
              <Input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Bright Home Inc."
                required
              />
            </div>
            <div className="space-y-2">
              <Label>State of Organization</Label>
              <Input
                value={stateOfOrg}
                onChange={(e) => setStateOfOrg(e.target.value)}
                placeholder="e.g. DE"
                maxLength={2}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Entity Type</Label>
              <Input
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
                placeholder="e.g. C-Corp, LLC"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>EIN / Importer Number</Label>
              <Input
                value={ein}
                onChange={(e) => setEIN(e.target.value)}
                placeholder="e.g. 44-9876543"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>CTPAT Status</Label>
            <Select value={ctpAtStatus} onValueChange={(v) => setCtpAtStatus(v as any)}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="applied-jan-2027">
                  Applied by Jan 31, 2027 (temporary exemption until Jul 2028)
                </SelectItem>
                <SelectItem value="validated">CTPAT-Validated</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Prior-Year Entered Value (USD, optional)</Label>
            <Input
              type="number"
              value={priorYearEnteredValue}
              onChange={(e) => setPriorYearEnteredValue(e.target.value)}
              placeholder="Used for the real-estate alternative test"
            />
            <p className="text-xs text-muted-foreground">
              Required when using the unencumbered U.S. real estate path.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            <strong>Boundaries:</strong> This portal collects information only.
            It does not verify document authenticity or adjudicate legal status
            — the licensed broker records the final determination.
          </p>
        </CardContent>
      </Card>
    </form>
  );
}

function QualStep({
  qualificationPath,
  setQualificationPath,
  owners,
  setOwners,
  parentCompanyDisclosed,
  setParentCompanyDisclosed,
  propertyAddress,
  setPropertyAddress,
  estimatedValue,
  setEstimatedValue,
  freeOfLiens,
  setFreeOfLiens,
}: {
  qualificationPath: QualificationPath | null;
  setQualificationPath: (v: QualificationPath | null) => void;
  owners: BeneficialOwner[];
  setOwners: (v: BeneficialOwner[]) => void;
  parentCompanyDisclosed: boolean;
  setParentCompanyDisclosed: (v: boolean) => void;
  propertyAddress: string;
  setPropertyAddress: (v: string) => void;
  estimatedValue: string;
  setEstimatedValue: (v: string) => void;
  freeOfLiens: boolean;
  setFreeOfLiens: (v: boolean) => void;
}) {
  return (
    <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
      <Card>
        <CardHeader>
          <CardTitle>2. Qualification Path</CardTitle>
          <CardDescription>
            Choose how this importer qualifies as a U.S. IOR under 19 CFR
            110.2.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-3">
            <Label>Qualification Path</Label>
            <div className="grid grid-cols-1 gap-3">
              <label className="flex items-center gap-3 rounded-lg border border-input p-3 cursor-pointer hover:bg-accent">
                <input
                  type="radio"
                  name="path"
                  value="beneficial-ownership"
                  checked={qualificationPath === "beneficial-ownership"}
                  onChange={() =>
                    setQualificationPath("beneficial-ownership")
                  }
                  className="h-4 w-4 text-primary"
                />
                <div>
                  <div className="font-medium">
                    Beneficial Ownership (51%+ U.S. headcount)
                  </div>
                  <div className="text-xs text-muted-foreground">
                    At least 51% by headcount of beneficial owners must be U.S.
                    citizens or LPRs. Tracks both equity % and control roles.
                  </div>
                </div>
              </label>
              <label className="flex items-center gap-3 rounded-lg border border-input p-3 cursor-pointer hover:bg-accent">
                <input
                  type="radio"
                  name="path"
                  value="real-estate"
                  checked={qualificationPath === "real-estate"}
                  onChange={() => setQualificationPath("real-estate")}
                  className="h-4 w-4 text-primary"
                />
                <div>
                  <div className="font-medium">
                    Unencumbered U.S. Real Estate Alternative
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Direct ownership of U.S. real estate worth at least the
                    prior year's entered value or $20,000,000, whichever is
                    greater. Leases do not count.
                  </div>
                </div>
              </label>
            </div>
          </div>

          {qualificationPath === "beneficial-ownership" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                <h3 className="font-semibold">Beneficial Owners &amp; Officers</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                A beneficial owner is anyone with 25%+ ownership or substantial
                control (e.g., CEO/CFO/COO, key decision-makers).
              </p>
              <div className="space-y-3">
                {owners.map((o, i) => (
                  <Card key={o.id} className="p-4 border-dashed">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Owner {i + 1}
                      </span>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() =>
                          setOwners(owners.filter((_, j) => j !== i))
                        }
                      >
                        Remove
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label>Name</Label>
                        <Input
                          value={o.name}
                          onChange={(e) => {
                            const next = [...owners];
                            next[i] = { ...next[i], name: e.target.value };
                            setOwners(next);
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Title / Role</Label>
                        <Input
                          value={o.title}
                          onChange={(e) => {
                            const next = [...owners];
                            next[i] = { ...next[i], title: e.target.value };
                            setOwners(next);
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Ownership %</Label>
                        <Input
                          type="number"
                          value={o.ownershipPercent}
                          onChange={(e) => {
                            const next = [...owners];
                            next[i] = {
                              ...next[i],
                              ownershipPercent: Number(e.target.value) || 0,
                            };
                            setOwners(next);
                          }}
                        />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={o.controlRole}
                          onChange={(e) => {
                            const next = [...owners];
                            next[i] = {
                              ...next[i],
                              controlRole: e.target.checked,
                            };
                            setOwners(next);
                          }}
                          className="h-4 w-4 text-primary"
                        />
                        Substantial control role (officer / key decision-maker)
                      </label>
                    </div>
                    <div className="mt-3 space-y-2">
                      <Label>Citizenship Status</Label>
                      <Select
                        value={o.citizenshipStatus}
                        onValueChange={(v) => {
                          const next = [...owners];
                          next[i] = {
                            ...next[i],
                            citizenshipStatus: v as any,
                          };
                          setOwners(next);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="us-citizen">U.S. Citizen</SelectItem>
                          <SelectItem value="lpr">
                            Lawful Permanent Resident (Green Card)
                          </SelectItem>
                          <SelectItem value="non-us">Non-U.S.</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="mt-3">
                      <label className="flex items-center gap-2 cursor-pointer text-sm">
                        <input
                          type="checkbox"
                          checked={o.parentHoldingEntityDisclosure}
                          onChange={(e) => {
                            const next = [...owners];
                            next[i] = {
                              ...next[i],
                              parentHoldingEntityDisclosure: e.target.checked,
                            };
                            setOwners(next);
                            setParentCompanyDisclosed(true);
                          }}
                          className="h-4 w-4 text-primary"
                        />
                        Owned by a parent / holding entity
                      </label>
                    </div>
                  </Card>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setOwners([...owners, emptyOwner()])}
                >
                  <Plus className="h-4 w-4 mr-2" /> Add Owner / Officer
                </Button>
              </div>
            </div>
          )}

          {qualificationPath === "real-estate" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Building className="h-5 w-5" />
                <h3 className="font-semibold">U.S. Real Estate Alternative</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Property Address</Label>
                  <Input
                    value={propertyAddress}
                    onChange={(e) => setPropertyAddress(e.target.value)}
                    placeholder="1500 Freightway Drive, Joliet, IL"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Estimated Fair Market Value (USD)</Label>
                  <Input
                    type="number"
                    value={estimatedValue}
                    onChange={(e) => setEstimatedValue(e.target.value)}
                    placeholder="24,000,000"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input
                    type="checkbox"
                    checked={freeOfLiens}
                    onChange={(e) => setFreeOfLiens(e.target.checked)}
                    className="h-4 w-4 text-primary"
                  />
                  Free of liens / mortgages (unencumbered)
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                Must be direct ownership of unencumbered U.S. real estate worth
                at least the prior year's entered value or $20,000,000,
                whichever is greater. Leases do not count.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={parentCompanyDisclosed}
                onChange={(e) => setParentCompanyDisclosed(e.target.checked)}
                className="h-4 w-4 text-primary"
              />
              A parent or holding company owns this entity
            </label>
          </div>
          {parentCompanyDisclosed && (
            <Badge variant="warning">
              Ownership chart required for parent company
            </Badge>
          )}
        </CardContent>
      </Card>
    </form>
  );
}

function DocStep({
  docs,
  setDocs,
  parentCompanyDisclosed,
}: {
  docs: { key: string; filename: string; size: number; uploadedAt: string }[];
  setDocs: (v: typeof docs) => void;
  parentCompanyDisclosed: boolean;
}) {
  return (
    <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
      <Card>
        <CardHeader>
          <CardTitle>3. Document Uploads</CardTitle>
          <CardDescription>
            Mock file pickers capture filename, size, and timestamp. No actual
            file leaves the browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {REQUIRED_DOCS.map((doc) => {
            const idx = docs.findIndex((d) => d.key === doc.key);
            const cur = docs[idx];
            const missing = missingKeys(docs, parentCompanyDisclosed).includes(
              doc.key
            );
            return (
              <Card
                key={doc.key}
                className={`p-4 ${missing ? "border-rose-200 bg-rose-50" : ""}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-medium">{doc.label}</div>
                    <div className="text-xs text-muted-foreground">{doc.hint}</div>
                    {doc.key === "ownership-chart" && parentCompanyDisclosed && (
                      <div className="text-xs text-rose-700 font-medium mt-1">
                        Flagged: ownership chart required for parent company
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <Input
                      value={cur.filename}
                      onChange={(e) => {
                        const next = [...docs];
                        next[idx] = { ...next[idx], filename: e.target.value };
                        setDocs(next);
                      }}
                      className="w-64"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const next = [...docs];
                        next[idx] = {
                          ...next[idx],
                          filename: defaultFilename(doc.key),
                          size: defaultSize(doc.key),
                          uploadedAt: new Date().toISOString(),
                        };
                        setDocs(next);
                      }}
                    >
                      <Upload className="h-4 w-4 mr-2" /> Pick (mock)
                    </Button>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  {cur.size} bytes • {new Date(cur.uploadedAt).toLocaleString()}
                </div>
              </Card>
            );
          })}
          <p className="text-xs text-muted-foreground">
            Required documents must have a filename set before submitting.
          </p>
        </CardContent>
      </Card>
    </form>
  );
}

function PreviewStep() {
  return (
    <div className="text-center">
      <CheckCircle className="h-12 w-12 text-emerald-600 mx-auto mb-4" />
      <h2 className="text-xl font-semibold">Review &amp; Submit</h2>
      <p className="text-muted-foreground mt-2">
        Confirm the importer's details above before submitting to the broker
        dashboard.
      </p>
    </div>
  );
}

function missingKeys(
  docs: { key: string; filename: string }[],
  parentCompany: boolean
): string[] {
  const names = docs.map((d) => d.filename.toLowerCase());
  return REQUIRED_DOCS.filter((d) => {
    const has = names.some((n) => n.includes(d.key));
    if (d.key === "ownership-chart" && parentCompany) return !has;
    return !has;
  }).map((d) => d.key);
}

function defaultFilename(key: string): string {
  switch (key) {
    case "formation": return "articles_of_incorporation.pdf";
    case "ownership-chart": return "ownership_chart.pdf";
    case "citizenship": return "citizenship_proof.pdf";
    case "affidavit": return "officer_affidavit.pdf";
    case "poa": return "poa_and_5106.pdf";
  }
  return "document.pdf";
}

function defaultSize(key: string): number {
  switch (key) {
    case "formation": return 245760;
    case "ownership-chart": return 312480;
    case "citizenship": return 184320;
    case "affidavit": return 210944;
    case "poa": return 157286;
  }
  return 100000;
}

function nbsp() {
  return "\u00A0";
}
