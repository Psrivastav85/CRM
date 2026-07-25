export type Role = 'super_admin' | 'sales_manager' | 'sales_executive'

export const ROLES: Role[] = ['super_admin', 'sales_manager', 'sales_executive']

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super admin',
  sales_manager: 'Sales manager',
  sales_executive: 'Sales executive',
}

export const ROLE_DESCRIPTION: Record<Role, string> = {
  super_admin:
    'Full org visibility, final approver on high-value discounts, manages users and workflow rules.',
  sales_manager:
    'Sees the whole team pipeline, first approver on discount requests, assigns and reassigns records.',
  sales_executive:
    'Works their own leads and deals, raises discount approval requests.',
}

export function isRole(value: string | null | undefined): value is Role {
  return value === 'super_admin' || value === 'sales_manager' || value === 'sales_executive'
}

export function normalizeRole(value: string | null | undefined): Role {
  return isRole(value) ? value : 'sales_executive'
}

/* ------------------------------ Lead workflow ----------------------------- */

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'converted'
  | 'disqualified'

export const LEAD_STATUSES: LeadStatus[] = [
  'new',
  'contacted',
  'qualified',
  'converted',
  'disqualified',
]

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  converted: 'Converted',
  disqualified: 'Disqualified',
}

export const LEAD_NEXT_STATUS: Record<LeadStatus, LeadStatus[]> = {
  new: ['contacted', 'disqualified'],
  contacted: ['qualified', 'disqualified'],
  qualified: ['converted', 'disqualified'],
  converted: [],
  disqualified: ['new'],
}

export const LEAD_SOURCES = [
  'website',
  'referral',
  'outbound',
  'event',
  'partner',
] as const

export const LEAD_RATINGS = ['hot', 'warm', 'cold'] as const

/* ------------------------------ Deal workflow ----------------------------- */

export type DealStage =
  | 'qualified'
  | 'proposal'
  | 'negotiation'
  | 'won'
  | 'lost'

export const DEAL_STAGES: DealStage[] = [
  'qualified',
  'proposal',
  'negotiation',
  'won',
  'lost',
]

export const PIPELINE_STAGES: DealStage[] = [
  'qualified',
  'proposal',
  'negotiation',
  'won',
]

export const DEAL_STAGE_LABEL: Record<DealStage, string> = {
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

export const DEAL_STAGE_PROBABILITY: Record<DealStage, number> = {
  qualified: 20,
  proposal: 45,
  negotiation: 70,
  won: 100,
  lost: 0,
}

export const DEAL_NEXT_STAGE: Record<DealStage, DealStage[]> = {
  qualified: ['proposal', 'lost'],
  proposal: ['negotiation', 'lost'],
  negotiation: ['won', 'lost'],
  won: [],
  lost: ['qualified'],
}

/* ---------------------------- Approval workflow --------------------------- */

export type ApprovalStatus =
  | 'pending_manager'
  | 'pending_admin'
  | 'approved'
  | 'rejected'

export const APPROVAL_STATUS_LABEL: Record<ApprovalStatus, string> = {
  pending_manager: 'Awaiting manager',
  pending_admin: 'Awaiting super admin',
  approved: 'Approved',
  rejected: 'Rejected',
}

export type WorkflowRules = {
  managerDiscountThreshold: number
  adminDiscountThreshold: number
  adminAmountThreshold: number
}

export const DEFAULT_RULES: WorkflowRules = {
  // Discounts at or below this need no approval at all.
  managerDiscountThreshold: 10,
  // Above this discount the super admin must also sign off.
  adminDiscountThreshold: 25,
  // Any deal above this amount escalates to the super admin regardless.
  adminAmountThreshold: 250000,
}

export function needsApproval(
  discountPercent: number,
  rules: WorkflowRules,
): boolean {
  return discountPercent > rules.managerDiscountThreshold
}

export function needsAdminApproval(
  discountPercent: number,
  amount: number,
  rules: WorkflowRules,
): boolean {
  return (
    discountPercent > rules.adminDiscountThreshold ||
    amount > rules.adminAmountThreshold
  )
}

/* -------------------------------- Utilities ------------------------------- */

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value ?? 0)
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(value) : value
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}
