export interface DonationPackage {
  id: number;
  slug: string;
  title: string;
  amountIdr: number | null;
  description: string;
  note: string | null;
  sortOrder: number;
}

export interface PublicDonation {
  id: number;
  donorInitials: string;
  channel: 'qris' | 'transfer' | 'cash' | string;
  amountIdr: number;
  donatedAt: string;
  packageTitle: string | null;
}

export interface AdminDonation {
  id: number;
  packageId: number | null;
  packageTitle: string | null;
  donorInitials: string;
  internalDonorName: string | null;
  internalDonorContact: string | null;
  channel: 'qris' | 'transfer' | 'cash';
  amountIdr: number;
  donatedAt: string;
  status: 'pending' | 'verified' | 'rejected';
  isPublished: boolean;
  proofPath: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminExpense {
  id: number;
  rabDivision: string;
  description: string;
  vendorName: string;
  invoiceNumber: string | null;
  amountIdr: number;
  spentAt: string;
  status: 'draft' | 'approved' | 'paid';
  isPublished: boolean;
  proofPath: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RabBreakdownRow {
  rabDivision: string;
  totalSpentIdr: number;
  itemCount: number;
}

export interface ProgressUpdate {
  id: number;
  title: string;
  phaseLabel: string;
  category: string;
  completionPct: number;
  summary: string;
  publishedAt: string;
  isPublished?: boolean;
}

export interface ProgressMedia {
  id: number;
  updateId: number | null;
  category: string;
  mediaPath: string;
  caption: string;
  mediaType: 'before' | 'after' | 'progress' | string;
  sortOrder: number;
  isPublished?: boolean;
}

export interface MonthlyReport {
  id: number;
  periodMonth: string;
  title: string;
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  summary: string | null;
  reportPath: string | null;
  publishedAt: string | null;
  isPublished?: boolean;
}

export interface AuditLogItem {
  id: number;
  actorUid: string;
  actorEmail: string;
  tableName: string;
  recordId: string;
  action: string;
  diffJson: string | null;
  createdAt: string;
}

export interface PublicOverviewResponse {
  summary: {
    targetBudgetIdr: number;
    totalVerifiedIncomeIdr: number;
    totalVerifiedCount: number;
    totalPublishedExpenseIdr: number;
    cashBalanceIdr: number;
    remainingNeedIdr: number;
    fundingPct: number;
    latestCompletionPct: number;
    campaignPeriod: string;
  };
  settings: {
    qrisMerchantName: string;
    qrisNmid: string;
    qrisImagePath: string;
    bankTransferInfo: string;
  };
  packages: DonationPackage[];
  donations: PublicDonation[];
  rabBreakdown: RabBreakdownRow[];
  progressUpdates: ProgressUpdate[];
  media: ProgressMedia[];
  monthlyReports: MonthlyReport[];
}

export interface AdminDashboardResponse {
  kpis: {
    targetBudgetIdr: number;
    totalVerifiedIncomeIdr: number;
    totalPendingIncomeIdr: number;
    totalPaidExpenseIdr: number;
    cashBalanceIdr: number;
    remainingNeedIdr: number;
    pendingDonationCount: number;
    donationCount: number;
    expenseCount: number;
  };
  cashflowSeries: Array<{
    month: string;
    income: number;
    expense: number;
  }>;
  settings: Record<string, string>;
  admins: Array<{
    id: number;
    email: string;
    displayName: string | null;
    createdAt: string;
  }>;
}
