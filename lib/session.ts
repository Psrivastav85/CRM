import 'server-only'

import { headers } from 'next/headers'
import { eq, or } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { crmSetting, user } from '@/lib/db/schema'
import {
  DEFAULT_RULES,
  normalizeRole,
  type Role,
  type WorkflowRules,
} from '@/lib/rbac'

export type CurrentUser = {
  id: string
  name: string
  email: string
  role: Role
  managerId: string | null
  jobTitle: string | null
  quota: number
}

/** Returns the signed-in user row, or null when there is no session. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null

  const [row] = await db
    .select()
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1)

  if (!row) return null

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: normalizeRole(row.role),
    managerId: row.managerId ?? null,
    jobTitle: row.jobTitle ?? null,
    quota: row.quota ?? 0,
  }
}

/** Same as getCurrentUser but throws — use inside server actions. */
export async function requireUser(): Promise<CurrentUser> {
  const current = await getCurrentUser()
  if (!current) throw new Error('Unauthorized')
  return current
}

export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const current = await requireUser()
  if (!roles.includes(current.role)) {
    throw new Error('You do not have permission to perform this action.')
  }
  return current
}

/**
 * The set of user ids whose records the current user may read.
 * - super_admin: everyone (null = no filter)
 * - sales_manager: self + direct reports
 * - sales_executive: self only
 */
export async function getVisibleUserIds(
  current: CurrentUser,
): Promise<string[] | null> {
  if (current.role === 'super_admin') return null
  if (current.role === 'sales_executive') return [current.id]

  const reports = await db
    .select({ id: user.id })
    .from(user)
    .where(or(eq(user.managerId, current.id), eq(user.id, current.id)))

  const ids = reports.map((r) => r.id)
  return ids.length > 0 ? ids : [current.id]
}

/** Users the current persona is allowed to assign records to. */
export async function getAssignableUsers(current: CurrentUser) {
  if (current.role === 'sales_executive') {
    return [{ id: current.id, name: current.name, role: current.role }]
  }
  const ids = await getVisibleUserIds(current)
  const rows = await db
    .select({ id: user.id, name: user.name, role: user.role })
    .from(user)
  return rows
    .filter((r) => (ids ? ids.includes(r.id) : true))
    .map((r) => ({ ...r, role: normalizeRole(r.role) }))
}

export async function getWorkflowRules(): Promise<WorkflowRules> {
  const rows = await db.select().from(crmSetting)
  const map = new Map(rows.map((r) => [r.key, r.value]))
  const read = (key: keyof WorkflowRules) => {
    const raw = map.get(key)
    const parsed = raw != null ? Number.parseInt(raw, 10) : Number.NaN
    return Number.isFinite(parsed) ? parsed : DEFAULT_RULES[key]
  }
  return {
    managerDiscountThreshold: read('managerDiscountThreshold'),
    adminDiscountThreshold: read('adminDiscountThreshold'),
    adminAmountThreshold: read('adminAmountThreshold'),
  }
}
