'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { crmActivity, crmDeal } from '@/lib/db/schema'
import {
  DEAL_STAGE_PROBABILITY,
  needsApproval,
  type DealStage,
} from '@/lib/rbac'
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
    .values({ actorId, entityType: 'deal', entityId, action, detail })
}

function revalidateAll() {
  revalidatePath('/')
  revalidatePath('/deals')
  revalidatePath('/approvals')
  revalidatePath('/accounts')
}

export async function createDeal(formData: FormData) {
  const current = await requireUser()
  const name = String(formData.get('name') ?? '').trim()
  if (!name) return { error: 'Deal name is required.' }

  const requestedOwner = String(formData.get('ownerId') ?? '') || current.id
  const ownerId =
    current.role === 'sales_executive'
      ? current.id
      : (await canMutateOwned(current, requestedOwner))
        ? requestedOwner
        : current.id

  const accountIdRaw = String(formData.get('accountId') ?? '')
  const closeDateRaw = String(formData.get('closeDate') ?? '')

  const [row] = await db
    .insert(crmDeal)
    .values({
      name,
      accountId: accountIdRaw ? Number(accountIdRaw) : null,
      amount: Number(formData.get('amount') ?? 0) || 0,
      discountPercent: Number(formData.get('discountPercent') ?? 0) || 0,
      stage: 'qualified',
      probability: DEAL_STAGE_PROBABILITY.qualified,
      closeDate: closeDateRaw ? new Date(closeDateRaw) : null,
      ownerId,
    })
    .returning()

  await log(current.id, row.id, 'created', `Deal "${name}" created`)
  revalidateAll()
  return { ok: true, id: row.id }
}

export async function updateDeal(id: number, formData: FormData) {
  const current = await requireUser()
  const [deal] = await db.select().from(crmDeal).where(eq(crmDeal.id, id))
  if (!deal) return { error: 'Deal not found.' }
  if (!(await canMutateOwned(current, deal.ownerId))) {
    return { error: 'You cannot edit this deal.' }
  }

  const amount = Number(formData.get('amount') ?? deal.amount) || 0
  const discountPercent =
    Number(formData.get('discountPercent') ?? deal.discountPercent) || 0
  const rules = await getWorkflowRules()

  // Changing the commercials invalidates a previously granted approval.
  const commercialsChanged =
    amount !== deal.amount || discountPercent !== deal.discountPercent
  const approvalState =
    commercialsChanged && needsApproval(discountPercent, rules)
      ? 'none'
      : deal.approvalState

  await db
    .update(crmDeal)
    .set({
      name: String(formData.get('name') ?? deal.name),
      amount,
      discountPercent,
      approvalState,
      updatedAt: new Date(),
    })
    .where(eq(crmDeal.id, id))

  await log(current.id, id, 'updated', `${deal.name} updated`)
  revalidateAll()
  return { ok: true }
}

export async function advanceDealStage(id: number, next: DealStage) {
  const current = await requireUser()
  const [deal] = await db.select().from(crmDeal).where(eq(crmDeal.id, id))
  if (!deal) return { error: 'Deal not found.' }
  if (!(await canMutateOwned(current, deal.ownerId))) {
    return { error: 'You cannot change this deal.' }
  }

  const rules = await getWorkflowRules()
  const gated =
    next === 'won' &&
    needsApproval(deal.discountPercent, rules) &&
    deal.approvalState !== 'approved'

  if (gated) {
    return {
      error: `A ${deal.discountPercent}% discount needs approval before this deal can be marked won.`,
    }
  }

  await db
    .update(crmDeal)
    .set({
      stage: next,
      probability: DEAL_STAGE_PROBABILITY[next],
      updatedAt: new Date(),
    })
    .where(eq(crmDeal.id, id))

  await log(
    current.id,
    id,
    'stage-change',
    `${deal.name}: ${deal.stage} → ${next}`,
  )
  revalidateAll()
  return { ok: true }
}

export async function reassignDeal(id: number, ownerId: string) {
  const current = await requireUser()
  if (current.role === 'sales_executive') {
    return { error: 'Only managers and admins can reassign deals.' }
  }
  const [deal] = await db.select().from(crmDeal).where(eq(crmDeal.id, id))
  if (!deal) return { error: 'Deal not found.' }
  if (!(await canMutateOwned(current, deal.ownerId))) {
    return { error: 'This deal is outside your team.' }
  }
  if (!(await canMutateOwned(current, ownerId))) {
    return { error: 'You can only assign to your own team.' }
  }

  await db
    .update(crmDeal)
    .set({ ownerId, updatedAt: new Date() })
    .where(eq(crmDeal.id, id))
  await log(current.id, id, 'reassigned', `${deal.name} reassigned`)
  revalidateAll()
  return { ok: true }
}

export async function deleteDeal(id: number) {
  const current = await requireUser()
  const [deal] = await db.select().from(crmDeal).where(eq(crmDeal.id, id))
  if (!deal) return { error: 'Deal not found.' }
  if (current.role !== 'super_admin' && deal.ownerId !== current.id) {
    return { error: 'Only the owner or a super admin can delete a deal.' }
  }
  await db.delete(crmDeal).where(eq(crmDeal.id, id))
  await log(current.id, id, 'deleted', `${deal.name} deleted`)
  revalidateAll()
  return { ok: true }
}
