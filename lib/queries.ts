import 'server-only'

import { and, desc, eq, inArray, or, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  crmAccount,
  crmActivity,
  crmApproval,
  crmContact,
  crmDeal,
  crmLead,
  user,
} from '@/lib/db/schema'
import { normalizeRole, type DealStage } from '@/lib/rbac'
import { getVisibleUserIds, type CurrentUser } from '@/lib/session'

export type OwnerMap = Record<string, { name: string; role: string }>

export async function getOwnerMap(): Promise<OwnerMap> {
  const rows = await db
    .select({ id: user.id, name: user.name, role: user.role })
    .from(user)
  const map: OwnerMap = {}
  for (const row of rows) {
    map[row.id] = { name: row.name, role: normalizeRole(row.role) }
  }
  return map
}

export async function listLeads(current: CurrentUser) {
  const ids = await getVisibleUserIds(current)
  const rows = await db
    .select()
    .from(crmLead)
    .where(ids ? inArray(crmLead.ownerId, ids) : undefined)
    .orderBy(desc(crmLead.updatedAt))
  return rows
}

export async function listDeals(current: CurrentUser) {
  const ids = await getVisibleUserIds(current)
  const rows = await db
    .select()
    .from(crmDeal)
    .where(ids ? inArray(crmDeal.ownerId, ids) : undefined)
    .orderBy(desc(crmDeal.updatedAt))
  return rows
}

export async function listAccounts(current: CurrentUser) {
  const ids = await getVisibleUserIds(current)
  const rows = await db
    .select()
    .from(crmAccount)
    .where(ids ? inArray(crmAccount.ownerId, ids) : undefined)
    .orderBy(desc(crmAccount.createdAt))
  return rows
}

export async function listContacts(current: CurrentUser) {
  const ids = await getVisibleUserIds(current)
  const rows = await db
    .select()
    .from(crmContact)
    .where(ids ? inArray(crmContact.ownerId, ids) : undefined)
    .orderBy(desc(crmContact.createdAt))
  return rows
}

/**
 * Approvals the current persona should see:
 * - executive: the requests they raised
 * - manager: requests from their reports (or raised by them)
 * - super admin: everything
 */
export async function listApprovals(current: CurrentUser) {
  const ids = await getVisibleUserIds(current)
  const rows = await db
    .select()
    .from(crmApproval)
    .where(ids ? inArray(crmApproval.requestedById, ids) : undefined)
    .orderBy(desc(crmApproval.createdAt))
  return rows
}

/** Approvals that this persona can act on right now. */
export function actionableApprovals<
  T extends { status: string; requestedById: string },
>(rows: T[], current: CurrentUser): T[] {
  if (current.role === 'sales_manager') {
    return rows.filter(
      (r) => r.status === 'pending_manager' && r.requestedById !== current.id,
    )
  }
  if (current.role === 'super_admin') {
    return rows.filter(
      (r) => r.status === 'pending_admin' || r.status === 'pending_manager',
    )
  }
  return []
}

export async function listTeam(current: CurrentUser) {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      managerId: user.managerId,
      jobTitle: user.jobTitle,
      quota: user.quota,
      active: user.active,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(user.name)

  if (current.role === 'super_admin') return rows
  if (current.role === 'sales_manager') {
    return rows.filter((r) => r.managerId === current.id || r.id === current.id)
  }
  return rows.filter((r) => r.id === current.id || r.id === current.managerId)
}

export async function listActivity(current: CurrentUser, limit = 12) {
  const ids = await getVisibleUserIds(current)
  const rows = await db
    .select()
    .from(crmActivity)
    .where(ids ? inArray(crmActivity.actorId, ids) : undefined)
    .orderBy(desc(crmActivity.createdAt))
    .limit(limit)
  return rows
}

export type DashboardData = {
  pipelineValue: number
  weightedValue: number
  wonValue: number
  wonCount: number
  openDeals: number
  openLeads: number
  pendingApprovals: number
  stageBreakdown: { stage: DealStage; count: number; value: number }[]
  leaderboard: { id: string; name: string; won: number; pipeline: number }[]
}

export async function getDashboard(current: CurrentUser): Promise<DashboardData> {
  const [deals, leads, approvals, owners] = await Promise.all([
    listDeals(current),
    listLeads(current),
    listApprovals(current),
    getOwnerMap(),
  ])

  const open = deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost')
  const won = deals.filter((d) => d.stage === 'won')

  const stages: DealStage[] = ['qualified', 'proposal', 'negotiation', 'won', 'lost']
  const stageBreakdown = stages.map((stage) => {
    const subset = deals.filter((d) => d.stage === stage)
    return {
      stage,
      count: subset.length,
      value: subset.reduce((sum, d) => sum + d.amount, 0),
    }
  })

  const byOwner = new Map<string, { won: number; pipeline: number }>()
  for (const deal of deals) {
    const entry = byOwner.get(deal.ownerId) ?? { won: 0, pipeline: 0 }
    if (deal.stage === 'won') entry.won += deal.amount
    else if (deal.stage !== 'lost') entry.pipeline += deal.amount
    byOwner.set(deal.ownerId, entry)
  }

  const leaderboard = [...byOwner.entries()]
    .map(([id, v]) => ({
      id,
      name: owners[id]?.name ?? 'Unknown',
      won: v.won,
      pipeline: v.pipeline,
    }))
    .sort((a, b) => b.won - a.won || b.pipeline - a.pipeline)
    .slice(0, 6)

  const pending = approvals.filter(
    (a) => a.status === 'pending_manager' || a.status === 'pending_admin',
  )

  return {
    pipelineValue: open.reduce((sum, d) => sum + d.amount, 0),
    weightedValue: Math.round(
      open.reduce((sum, d) => sum + (d.amount * d.probability) / 100, 0),
    ),
    wonValue: won.reduce((sum, d) => sum + d.amount, 0),
    wonCount: won.length,
    openDeals: open.length,
    openLeads: leads.filter(
      (l) => l.status !== 'converted' && l.status !== 'disqualified',
    ).length,
    pendingApprovals: pending.length,
    stageBreakdown,
    leaderboard,
  }
}

export async function countPendingForBadge(current: CurrentUser) {
  const rows = await listApprovals(current)
  if (current.role === 'sales_executive') {
    return rows.filter(
      (r) => r.status === 'pending_manager' || r.status === 'pending_admin',
    ).length
  }
  return actionableApprovals(rows, current).length
}

export async function hasAnyData() {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(crmDeal)
  return (row?.n ?? 0) > 0
}

/** Assert the current persona may mutate a record owned by `ownerId`. */
export async function canMutateOwned(
  current: CurrentUser,
  ownerId: string,
): Promise<boolean> {
  if (current.role === 'super_admin') return true
  if (current.id === ownerId) return true
  if (current.role === 'sales_manager') {
    const [row] = await db
      .select({ id: user.id })
      .from(user)
      .where(and(eq(user.id, ownerId), eq(user.managerId, current.id)))
      .limit(1)
    return Boolean(row)
  }
  return false
}

export async function isReportOf(userId: string, managerId: string) {
  const [row] = await db
    .select({ id: user.id })
    .from(user)
    .where(or(eq(user.id, userId), eq(user.managerId, managerId)))
    .limit(1)
  return Boolean(row)
}
