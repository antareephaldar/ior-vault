"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  AuditRecord,
  BeneficialOwner,
  ClientStatus,
  Determination,
  DocStatus,
  ImporterClient,
  StoreState,
  UploadedDoc,
  UploadSubmission,
} from "./types";

const STORAGE_KEY = "ior_vault_clients_v1";

const ENFORCEMENT_DEADLINE = new Date(Date.UTC(2027, 4, 5)); // May 5, 2027

export function daysUntilEnforcement(): number {
  const now = new Date();
  const diffMs = ENFORCEMENT_DEADLINE.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

function nowISO(): string {
  return new Date().toISOString();
}

function addOneYear(date: Date): string {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
}

function addFiveYears(date: Date): string {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + 5);
  return d.toISOString();
}

function sha256Mock(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash)
    .toString(16)
    .padStart(8, "0")
    .toUpperCase();
}

function emptyClientOverrides(partial: Partial<ImporterClient>): ImporterClient {
  return {
    id: newId("client"),
    companyName: "",
    contactEmail: "",
    ein: "",
    stateOfOrganization: "",
    entityType: "",
    priorYearEnteredValue: null,
    qualificationPath: null,
    ctpAtStatus: "none",
    uploadToken: newId("tok"),
    status: "not-started",
    createdAt: nowISO(),
    updatedAt: nowISO(),
    beneficialOwners: [],
    uploadedDocs: [],
    ...partial,
  };
}

const SEED: ImporterClient[] = [
  {
    id: newId("client"),
    companyName: "Lone Star Tools LLC",
    contactEmail: "ops@lonestartools.example",
    ein: "27-1234567",
    stateOfOrganization: "TX",
    entityType: "LLC",
    priorYearEnteredValue: null,
    qualificationPath: "beneficial-ownership",
    ctpAtStatus: "none",
    uploadToken: newId("tok"),
    status: "verified-us",
    createdAt: "2026-11-02T09:15:00Z",
    updatedAt: "2026-12-01T14:30:00Z",
    beneficialOwners: [
      {
        id: newId("owner"),
        name: "James Holloway",
        title: "Managing Member / Officer",
        ownershipPercent: 50,
        controlRole: true,
        citizenshipStatus: "us-citizen",
        parentHoldingEntityDisclosure: false,
      },
      {
        id: newId("owner"),
        name: "Sarah Holloway",
        title: "Managing Member / Officer",
        ownershipPercent: 50,
        controlRole: true,
        citizenshipStatus: "us-citizen",
        parentHoldingEntityDisclosure: false,
      },
    ],
    uploadedDocs: [
      { id: newId("doc"), filename: "articles_of_incorporation.pdf", size: 245760, uploadedAt: "2026-11-03T10:00:00Z", status: "approved" },
      { id: newId("doc"), filename: "ownership_chart.pdf", size: 312480, uploadedAt: "2026-11-03T10:05:00Z", status: "approved" },
      { id: newId("doc"), filename: "citizenship_proof_jh.pdf", size: 184320, uploadedAt: "2026-11-04T11:20:00Z", status: "approved" },
      { id: newId("doc"), filename: "citizenship_proof_sh.pdf", size: 184320, uploadedAt: "2026-11-04T11:25:00Z", status: "approved" },
      { id: newId("doc"), filename: "officer_affidavit.pdf", size: 210944, uploadedAt: "2026-11-05T09:45:00Z", status: "approved" },
      { id: newId("doc"), filename: "poa_and_5106.pdf", size: 157286, uploadedAt: "2026-11-05T09:50:00Z", status: "approved" },
    ],
    brokerDecision: "verified-us",
    brokerRationale:
      "Beneficial ownership test passed: 2 of 2 beneficial owners (100% headcount) are U.S. citizens and hold control roles. Entity organized in Texas with U.S. physical presence. All required documents reviewed and approved.",
    brokerName: "D. Reyes",
    brokerLicenseNumber: "CHB-44210",
    nextReCheckDate: addOneYear(new Date("2026-12-01T14:30:00Z")),
    auditRecord: {
      recordId: `AUD-${sha256Mock("Lone Star Tools LLC-2026-12-01")}`,
      lockedAt: "2026-12-01T14:32:00Z",
      retentionExpiry: addFiveYears(new Date("2026-12-01T14:32:00Z")),
      clientSnapshot: {} as ImporterClient,
    },
  },
  {
    id: newId("client"),
    companyName: "Bright Home Inc.",
    contactEmail: "compliance@brighthome.example",
    ein: "44-9876543",
    stateOfOrganization: "DE",
    entityType: "C-Corp",
    priorYearEnteredValue: null,
    qualificationPath: "beneficial-ownership",
    ctpAtStatus: "none",
    uploadToken: newId("tok"),
    status: "docs-missing",
    createdAt: "2026-11-10T16:40:00Z",
    updatedAt: "2026-12-15T11:05:00Z",
    beneficialOwners: [
      {
        id: newId("owner"),
        name: "Wei Zhang",
        title: "Shareholder (via holding company)",
        ownershipPercent: 100,
        controlRole: true,
        citizenshipStatus: "non-us",
        parentHoldingEntityDisclosure: true,
      },
    ],
    uploadedDocs: [
      { id: newId("doc"), filename: "articles_of_incorporation.pdf", size: 245760, uploadedAt: "2026-11-12T09:00:00Z", status: "approved" },
    ],
  },
  {
    id: newId("client"),
    companyName: "Pacific Peak Apparel Ltd.",
    contactEmail: "trade@pacificpeak.example",
    ein: "81-2345678",
    stateOfOrganization: "CA",
    entityType: "Corporation",
    priorYearEnteredValue: null,
    qualificationPath: "beneficial-ownership",
    ctpAtStatus: "none",
    uploadToken: newId("tok"),
    status: "ready-for-review",
    createdAt: "2026-11-18T08:30:00Z",
    updatedAt: "2026-12-20T17:10:00Z",
    beneficialOwners: [
      {
        id: newId("owner"),
        name: "Marcus Liu",
        title: "CEO",
        ownershipPercent: 40,
        controlRole: true,
        citizenshipStatus: "us-citizen",
        parentHoldingEntityDisclosure: false,
      },
      {
        id: newId("owner"),
        name: "Aiko Tanaka",
        title: "CFO",
        ownershipPercent: 35,
        controlRole: true,
        citizenshipStatus: "non-us",
        parentHoldingEntityDisclosure: false,
      },
      {
        id: newId("owner"),
        name: "Diego Mendez",
        title: "COO",
        ownershipPercent: 25,
        controlRole: true,
        citizenshipStatus: "non-us",
        parentHoldingEntityDisclosure: false,
      },
    ],
    uploadedDocs: [
      { id: newId("doc"), filename: "articles_of_incorporation.pdf", size: 245760, uploadedAt: "2026-11-20T09:00:00Z", status: "pending" },
      { id: newId("doc"), filename: "ownership_chart.pdf", size: 312480, uploadedAt: "2026-11-20T09:05:00Z", status: "pending" },
      { id: newId("doc"), filename: "citizenship_proof_ml.pdf", size: 184320, uploadedAt: "2026-11-21T10:15:00Z", status: "pending" },
      { id: newId("doc"), filename: "citizenship_proof_at.pdf", size: 184320, uploadedAt: "2026-11-21T10:20:00Z", status: "pending" },
      { id: newId("doc"), filename: "citizenship_proof_dm.pdf", size: 184320, uploadedAt: "2026-11-21T10:25:00Z", status: "pending" },
      { id: newId("doc"), filename: "officer_affidavit.pdf", size: 210944, uploadedAt: "2026-12-20T16:55:00Z", status: "pending" },
      { id: newId("doc"), filename: "poa_and_5106.pdf", size: 157286, uploadedAt: "2026-12-20T17:00:00Z", status: "pending" },
    ],
  },
  {
    id: newId("client"),
    companyName: "Midwest Industrial Supply Co.",
    contactEmail: "procurement@midwestind.example",
    ein: "39-3456789",
    stateOfOrganization: "IL",
    entityType: "LLC",
    priorYearEnteredValue: 28000000,
    qualificationPath: "real-estate",
    ctpAtStatus: "none",
    uploadToken: newId("tok"),
    status: "link-sent",
    createdAt: "2026-11-25T14:00:00Z",
    updatedAt: "2026-11-25T14:00:00Z",
    beneficialOwners: [],
    realEstate: {
      propertyAddress: "1500 Freightway Drive, Joliet, IL 60432",
      estimatedValue: 24000000,
      freeOfLiens: true,
    },
    uploadedDocs: [],
  },
  {
    id: newId("client"),
    companyName: "HarborTech Electronics Inc.",
    contactEmail: "logs@harbortech.example",
    ein: "16-4567890",
    stateOfOrganization: "NY",
    entityType: "C-Corp",
    priorYearEnteredValue: null,
    qualificationPath: "beneficial-ownership",
    ctpAtStatus: "none",
    uploadToken: newId("tok"),
    status: "re-check-due",
    createdAt: "2026-06-14T11:20:00Z",
    updatedAt: "2026-12-10T09:00:00Z",
    beneficialOwners: [
      {
        id: newId("owner"),
        name: "Elena Petrov",
        title: "President",
        ownershipPercent: 60,
        controlRole: true,
        citizenshipStatus: "us-citizen",
        parentHoldingEntityDisclosure: false,
      },
    ],
    uploadedDocs: [
      { id: newId("doc"), filename: "articles_of_incorporation.pdf", size: 245760, uploadedAt: "2026-06-15T09:00:00Z", status: "approved" },
      { id: newId("doc"), filename: "ownership_chart.pdf", size: 312480, uploadedAt: "2026-06-15T09:05:00Z", status: "approved" },
      { id: newId("doc"), filename: "citizenship_proof_ep.pdf", size: 184320, uploadedAt: "2026-06-15T09:10:00Z", status: "approved" },
      { id: newId("doc"), filename: "officer_affidavit.pdf", size: 210944, uploadedAt: "2026-06-15T09:15:00Z", status: "approved" },
      { id: newId("doc"), filename: "poa_and_5106.pdf", size: 157286, uploadedAt: "2026-06-15T09:20:00Z", status: "pending" },
    ],
    brokerDecision: "verified-us",
    brokerRationale:
      "Prior annual verification completed June 2026. Annual ownership-change refresh triggered per re-check schedule.",
    brokerName: "D. Reyes",
    brokerLicenseNumber: "CHB-44210",
    nextReCheckDate: "2025-12-14T11:20:00Z",
  },
];

const DEMO_CLIENTS = SEED.map((c) => ({ ...c }));

function loadClients(): ImporterClient[] {
  if (typeof window === "undefined") return DEMO_CLIENTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEMO_CLIENTS;
    const parsed = JSON.parse(raw) as ImporterClient[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEMO_CLIENTS;
    return parsed;
  } catch {
    return DEMO_CLIENTS;
  }
}

const VaultContext = createContext<StoreState | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<ImporterClient[]>([]);

  useEffect(() => {
    setClients(loadClients());
  }, []);

  useEffect(() => {
    if (clients.length > 0) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
    }
  }, [clients]);

  const addClient = useCallback(
    (client: Omit<ImporterClient, "id" | "uploadToken" | "status" | "createdAt" | "updatedAt" | "uploadedDocs" | "auditRecord">) => {
      const created: ImporterClient = emptyClientOverrides({
        ...client,
        id: newId("client"),
        uploadToken: newId("tok"),
        status: "link-sent",
        createdAt: nowISO(),
        updatedAt: nowISO(),
        uploadedDocs: [],
      });
      setClients((prev) => [created, ...prev]);
    },
    []
  );

  const updateClient = useCallback((id: string, patch: Partial<ImporterClient>) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, ...patch, updatedAt: nowISO() } : c
      )
    );
  }, []);

  const removeClient = useCallback((id: string) => {
    setClients((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const submitUpload = useCallback((token: string, form: UploadSubmission) => {
    setClients((prev) =>
      prev.map((c) => {
        if (c.uploadToken !== token) return c;

        const requiredKeys = new Set(
          form.documents.map((d) => d.filename.toLowerCase())
        );

        const missing = [
          "articles of incorporation / formation papers",
          "organizational / parent-company ownership chart",
          "signed officer affidavit (ownership & control)",
        ].filter(
          (key) =>
            !Array.from(requiredKeys).some((f) => f.includes(key))
        );

        const docs: UploadedDoc[] = form.documents.map((d, i) => ({
          id: newId("doc"),
          filename: d.filename,
          size: d.size,
          uploadedAt: d.uploadedAt,
          status: "pending",
        }));

        let status: ClientStatus = "ready-for-review";
        if (missing.length > 0 || docs.length === 0) status = "docs-missing";

        return {
          ...c,
          ein: form.ein,
          stateOfOrganization: form.stateOfOrganization,
          entityType: form.entityType,
          qualificationPath: form.qualificationPath,
          ctpAtStatus: form.ctpAtStatus,
          priorYearEnteredValue: form.priorYearEnteredValue,
          beneficialOwners: form.beneficialOwners,
          realEstate: form.realEstate,
          uploadedDocs: docs,
          status,
        };
      })
    );
  }, []);

  const toggleDoc = useCallback((clientId: string, docId: string, status: DocStatus) => {
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;
        return {
          ...c,
          uploadedDocs: c.uploadedDocs.map((d) =>
            d.id === docId ? { ...d, status } : d
          ),
          updatedAt: nowISO(),
        };
      })
    );
  }, []);

  const lockAudit = useCallback((clientId: string) => {
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;
        const lockedAt = nowISO();
        return {
          ...c,
          auditRecord: {
            recordId: `AUD-${sha256Mock(`${c.companyName}-${lockedAt}`)}`,
            lockedAt,
            retentionExpiry: addFiveYears(new Date(lockedAt)),
            clientSnapshot: { ...c },
          },
        };
      })
    );
  }, []);

  const resetDemoData = useCallback(() => {
    setClients(DEMO_CLIENTS);
  }, []);

  const value = useMemo(
    () => ({ clients, addClient, updateClient, removeClient, submitUpload, toggleDoc, lockAudit, resetDemoData }),
    [clients, addClient, updateClient, removeClient, submitUpload, toggleDoc, lockAudit, resetDemoData]
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): StoreState {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error("useVault must be used within a VaultProvider");
  return ctx;
}
