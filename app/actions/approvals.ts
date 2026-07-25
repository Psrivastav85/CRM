'use server'

import { and, eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { crmActivity, crmApproval, crmDeal, user } from '@/lib/db/schema'
import { needsAdminApproval, needsApproval } from '@/lib/rbac'
import { canMutateOwned } from '@/lib/queries'
import { getWorkflowRules, requireUser } from '@/lib/session'

async function log(
  actorId: string,
  entityId: number,
  action: string,
  detail?: string,
) {
  await db
    .insert(crmActivity)
    .values({ actorId, entityType: 'approval', entityId, action, detail })
}

function revalidateAll() {
  revalidatePath('/')
  revalidatePath('/deals')
  revalidatePath('/approvals')
}

/** Sales executive (or anyone owning the deal) raises a discount request. */
export async function requestApproval(dealId: number, formData: FormData) {
  const current = await requireUser()
  const [deal] = await db.select().from(crmDeal).where(eq(crmDeal.id, dealId))
  if (!deal) return { error: 'Deal not found.' }
  if (!(await canMutateOwned(current, deal.ownerId))) {
    return { error: 'You cannot raise a request on this deal.' }
  }

  const discountPercent = Number(formData.get('discountPercent') ?? 0) || 0
  const justification = String(formData.get('justification') ?? '').trim()
  const rules = await getWorkflowRules()

  if (!needsApproval(discountPercent, rules)) {
    // Auto-approved: within the executive's own authority.
    await db
      .update(crmDeal)
      .set({ discountPercent, approvalState: 'approved', updatedAt: new Date() })
      .where(eq(crmDeal.id, dealId))
    await log(
      current.id,
      dealId,
      'auto-approved',
      `${discountPercent}% is within the ${rules.managerDiscountThreshold}% self-approval limit`,
    )
    revalidateAll()
    return { ok: true, autoApproved: true }
  }

  const [existing] = await db
    .select()
    .from(crmApproval)
    .where(
      and(
        eq(crmApproval.dealId, dealId),
        inArray(crmApproval.status, ['pending_manager', 'pending_admin']),
      ),
    )
    .limit(1)

  if (existing) {
    return { error: 'This deal already has a request in flight.' }
  }

  const [owner] = await db
    .select({ managerId: user.managerId })
    .from(user)
    .where(eq(user.id, deal.ownerId))

  const [row] = await db
    .insert(crmApproval)
    .values({
      dealId,
      type: 'discount',
      requestedById: current.id,
      requestedAmount: deal.amount,
      discountPercent,
      justification: justification || null,
      status: 'pending_manager',
      currentApproverRole: 'sales_manager',
      managerId: owner?.managerId ?? null,
    })
    .returning()

  await db
    .update(crmDeal)
    .set({ discountPercent, approvalState: 'pending', updatedAt: new Date() })
    .where(eq(crmDeal.id, dealId))

  await log(
    current.id,
    row.id,
    'requested',
    `${discountPercent}% discount requested on ${deal.name}`,
  )
  revalidateAll()
  return { ok: true }
}

/** Manager or super admin decides. Managers can escalate implicitly by threshold. */
export async function decideApproval(
  approvalId: number,
  decision: 'approve' | 'reject',
  comment: string,
) {
  const current = await requireUser()
  if (current.role === 'sales_executive') {
    return { error: 'Sales executives cannot approve requests.' }
  }

  const [approval] = await db
    .select()
    .from(crmApproval)
    .where(eq(crmApproval.id, approvalId))
  if (!approval) return { error: 'Request not found.' }
  if (approval.status === 'approved' || approval.status === 'rejected') {
    return { error: 'This request has already been decided.' }
  }
  if (approval.requestedById === current.id && current.role !== 'super_admin') {
    return { error: 'You cannot approve your own request.' }
  }

  const [deal] = await db
    .select()
    .from(crmDeal)
    .where(eq(crmDeal.id, approval.dealId))
  if (!deal) return { error: 'Linked deal not found.' }

  const rules = await getWorkflowRules()
  const now = new Date()

  if (decision === 'reject') {
    const patch =
      current.role === 'super_admin'
        ? {
            adminId: current.id,
            adminDecision: 'rejected',
            adminComment: comment || null,
            adminDecidedAt: now,
          }
        : {
            managerId: current.id,
            managerDecision: 'rejected',
            managerComment: comment || null,
            managerDecidedAt: now,
          }

    await db
      .update(crmApproval)
      .set({
        ...patch,
        status: 'rejected',
        currentApproverRole: 'none',
        updatedAt: now,
      })
      .where(eq(crmApproval.id, approvalId))

    await db
      .update(crmDeal)
      .set({ approvalState: 'rejected', updatedAt: now })
      .where(eq(crmDeal.id, approval.dealId))

    await log(
      current.id,
      approvalId,
      'rejected',
      `${deal.name}: rejected${comment ? ` — ${comment}` : ''}`,
    )
    revalidateAll()
    return { ok: true }
  }

  // Approve path
  if (approval.status === 'pending_manager' && current.role === 'sales_manager') {
    const escalate = needsAdminApproval(
      approval.discountPercent,
      approval.requestedAmount,
      rules,
    )

    await db
      .update(crmApproval)
      .set({
        managerId: current.id,
        managerDecision: 'approved',
        managerComment: comment || null,
        managerDecidedAt: now,
        status: escalate ? 'pending_admin' : 'approved',
        currentApproverRole: escalate ? 'super_admin' : 'none',
        updatedAt: now,
      })
      .where(eq(crmApproval.id, approvalId))

    if (!escalate) {
      await db
        .update(crmDeal)
        .set({ approvalState: 'approved', updatedAt: now })
        .where(eq(crmDeal.id, approval.dealId))
    }

    await log(
      current.id,
      approvalId,
      escalate ? 'escalated' : 'approved',
      escalate
        ? `${deal.name}: manager approved, escalated to super admin`
        : `${deal.name}: approved by manager`,
    )
    revalidateAll()
    return { ok: true, escalated: escalate }
  }

  // Super admin: final say at either step.
  await db
    .update(crmApproval)
    .set({
      ...(approval.status === 'pending_manager'
        ? {
            managerId: current.id,
            managerDecision: 'approved',
            managerComment: 'Approved by super admin',
            managerDecidedAt: now,
          }
        : {}),
      adminId: current.id,
      adminDecision: 'approved',
      adminComment: comment || null,
      adminDecidedAt: now,
      status: 'approved',
      currentApproverRole: 'none',
      updatedAt: now,
    })
    .where(eq(crmApproval.id, approvalId))

  await db
    .update(crmDeal)
    .set({ approvalState: 'approved', updatedAt: now })
    .where(eq(crmDeal.id, approval.dealId))

  await log(
    current.id,
    approvalId,
    'approved',
    `${deal.name}: approved by super admin`,
  )
  revalidateAll()
  return { ok: true }
}
