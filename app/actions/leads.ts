'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { crmAccount, crmActivity, crmDeal, crmLead } from '@/lib/db/schema'
import { DEAL_STAGE_PROBABILITY, type LeadStatus } from '@/lib/rbac'
import { canMutateOwned } from '@/lib/queries'
import { requireUser } from '@/lib/session'

async function log(
  actorId: string,
  entityType: string,
  entityId: number,
  action: string,
  detail?: string,
) {
  await db
    .insert(crmActivity)
    .values({ actorId, entityType, entityId, action, detail })
}

function revalidateAll() {
  revalidatePath('/')
  revalidatePath('/leads')
  revalidatePath('/deals')
  revalidatePath('/accounts')
  revalidatePath('/approvals')
}

export async function createLead(formData: FormData) {
  const current = await requireUser()
  const company = String(formData.get('company') ?? '').trim()
  const contactName = String(formData.get('contactName') ?? '').trim()
  if (!company || !contactName) {
    return { error: 'Company and contact name are required.' }
  }

  const requestedOwner = String(formData.get('ownerId') ?? '') || current.id
  const ownerId =
    current.role === 'sales_executive'
      ? current.id
      : (await canMutateOwned(current, requestedOwner))
        ? requestedOwner
        : current.id

  const [row] = await db
    .insert(crmLead)
    .values({
      company,
      contactName,
      email: String(formData.get('email') ?? '') || null,
      phone: String(formData.get('phone') ?? '') || null,
      source: String(formData.get('source') ?? 'website'),
      rating: String(formData.get('rating') ?? 'warm'),
      estimatedValue: Number(formData.get('estimatedValue') ?? 0) || 0,
      notes: String(formData.get('notes') ?? '') || null,
      status: 'new',
      ownerId,
      createdById: current.id,
    })
    .returning()

  await log(current.id, 'lead', row.id, 'created', `Lead "${company}" created`)
  revalidateAll()
  return { ok: true, id: row.id }
}

export async function advanceLead(id: number, next: LeadStatus) {
  const current = await requireUser()
  const [lead] = await db.select().from(crmLead).where(eq(crmLead.id, id))
  if (!lead) return { error: 'Lead not found.' }
  if (!(await canMutateOwned(current, lead.ownerId))) {
    return { error: 'You cannot change this lead.' }
  }

  await db
    .update(crmLead)
    .set({ status: next, updatedAt: new Date() })
    .where(eq(crmLead.id, id))

  await log(
    current.id,
    'lead',
    id,
    'stage-change',
    `${lead.company}: ${lead.status} → ${next}`,
  )
  revalidateAll()
  return { ok: true }
}

export async function reassignLead(id: number, ownerId: string) {
  const current = await requireUser()
  if (current.role === 'sales_executive') {
    return { error: 'Only managers and admins can reassign leads.' }
  }
  const [lead] = await db.select().from(crmLead).where(eq(crmLead.id, id))
  if (!lead) return { error: 'Lead not found.' }
  if (!(await canMutateOwned(current, lead.ownerId))) {
    return { error: 'This lead is outside your team.' }
  }
  if (!(await canMutateOwned(current, ownerId))) {
    return { error: 'You can only assign to your own team.' }
  }

  await db
    .update(crmLead)
    .set({ ownerId, updatedAt: new Date() })
    .where(eq(crmLead.id, id))
  await log(current.id, 'lead', id, 'reassigned', `${lead.company} reassigned`)
  revalidateAll()
  return { ok: true }
}

/** Qualified lead → account + deal, and marks the lead converted. */
export async function convertLead(id: number, amount: number) {
  const current = await requireUser()
  const [lead] = await db.select().from(crmLead).where(eq(crmLead.id, id))
  if (!lead) return { error: 'Lead not found.' }
  if (lead.status !== 'qualified') {
    return { error: 'Only qualified leads can be converted.' }
  }
  if (!(await canMutateOwned(current, lead.ownerId))) {
    return { error: 'You cannot convert this lead.' }
  }

  let [existing] = await db
    .select()
    .from(crmAccount)
    .where(and(eq(crmAccount.name, lead.company), eq(crmAccount.ownerId, lead.ownerId)))
    .limit(1)

  if (!existing) {
    const [created] = await db
      .insert(crmAccount)
      .values({ name: lead.company, ownerId: lead.ownerId })
      .returning()
    existing = created
  }

  const dealAmount = amount > 0 ? amount : lead.estimatedValue

  const [deal] = await db
    .insert(crmDeal)
    .values({
      name: `${lead.company} — new business`,
      accountId: existing.id,
      leadId: lead.id,
      stage: 'qualified',
      amount: dealAmount,
      probability: DEAL_STAGE_PROBABILITY.qualified,
      ownerId: lead.ownerId,
      closeDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 45),
    })
    .returning()

  await db
    .update(crmLead)
    .set({ status: 'converted', convertedDealId: deal.id, updatedAt: new Date() })
    .where(eq(crmLead.id, id))

  await log(
    current.id,
    'lead',
    id,
    'converted',
    `${lead.company} converted to deal #${deal.id}`,
  )
  revalidateAll()
  return { ok: true, dealId: deal.id }
}

export async function deleteLead(id: number) {
  const current = await requireUser()
  const [lead] = await db.select().from(crmLead).where(eq(crmLead.id, id))
  if (!lead) return { error: 'Lead not found.' }
  if (current.role !== 'super_admin' && lead.ownerId !== current.id) {
    return { error: 'Only the owner or a super admin can delete a lead.' }
  }
  await db.delete(crmLead).where(eq(crmLead.id, id))
  await log(current.id, 'lead', id, 'deleted', `${lead.company} deleted`)
  revalidateAll()
  return { ok: true }
}
