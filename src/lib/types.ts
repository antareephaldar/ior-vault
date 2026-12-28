export type CitizenshipStatus = "us-citizen" | "lpr" | "non-us";
export type QualificationPath = "beneficial-ownership" | "real-estate";
export type ClientStatus =
  | "not-started"
  | "link-sent"
  | "docs-missing"
  | "ready-for-review"
  | "verified-us"
  | "verified-foreign"
  | "re-check-due";
export type DocStatus = "pending" | "approved" | "rejected";
export type Determination =
  | "verified-us"
  | "verified-foreign"
  | "exempt-ctpat-pending"
  | "escalated";

export interface BeneficialOwner {
  id: string;
  name: string;
  title: string;
  ownershipPercent: number;
  controlRole: boolean;
  citizenshipStatus: CitizenshipStatus;
  parentHoldingEntityDisclosure: boolean;
}

export interface RealEstateAlternative {
  propertyAddress: string;
  estimatedValue: number;
  freeOfLiens: boolean;
}

export interface UploadedDoc {
  id: string;
  filename: string;
  size: number;
  uploadedAt: string;
  status: DocStatus;
}

export interface AuditRecord {
  recordId: string;
  lockedAt: string;
  retentionExpiry: string;
  clientSnapshot: ImporterClient;
}

export interface ImporterClient {
  id: string;
  companyName: string;
  contactEmail: string;
  ein: string;
  stateOfOrganization: string;
  entityType: string;
  priorYearEnteredValue: number | null;
  qualificationPath: QualificationPath | null;
  ctpAtStatus: "none" | "applied-jan-2027" | "validated";
  uploadToken: string;
  status: ClientStatus;
  createdAt: string;
  updatedAt: string;
  beneficialOwners: BeneficialOwner[];
  realEstate?: RealEstateAlternative;
  uploadedDocs: UploadedDoc[];
  brokerDecision?: Determination;
  brokerRationale?: string;
  brokerName?: string;
  brokerLicenseNumber?: string;
  nextReCheckDate?: string;
  auditRecord?: AuditRecord;
}

export interface StoreState {
  clients: ImporterClient[];
  addClient: (client: Omit<ImporterClient, "id" | "uploadToken" | "status" | "createdAt" | "updatedAt" | "uploadedDocs" | "auditRecord">) => void;
  updateClient: (id: string, patch: Partial<ImporterClient>) => void;
  removeClient: (id: string) => void;
  submitUpload: (token: string, form: UploadSubmission) => void;
  toggleDoc: (clientId: string, docId: string, status: DocStatus) => void;
  lockAudit: (clientId: string) => void;
  resetDemoData: () => void;
}

export interface UploadSubmission {
  companyName: string;
  ein: string;
  stateOfOrganization: string;
  entityType: string;
  ctpAtStatus: "none" | "applied-jan-2027" | "validated";
  qualificationPath: QualificationPath;
  beneficialOwners: BeneficialOwner[];
  realEstate?: RealEstateAlternative;
  documents: Array<{ filename: string; size: number; uploadedAt: string }>;
  parentCompanyDisclosed: boolean;
  priorYearEnteredValue: number | null;
}

export const REQUIRED_DOCUMENTS = [
  { key: "formation", label: "Articles of Incorporation / Formation Papers" },
  { key: "ownership-chart", label: "Organizational / Parent-Company Ownership Chart" },
  { key: "citizenship", label: "Proof of Citizenship / Green Card (beneficial owners)" },
  { key: "affidavit", label: "Signed Officer Affidavit (ownership & control)" },
  { key: "poa", label: "Power of Attorney (POA) & CBP Form 5106" },
] as const;

export const DOCUMENT_REQUIRED_KEYS = REQUIRED_DOCUMENTS.map((d) => d.key);
