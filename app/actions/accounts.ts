'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { crmAccount, crmActivity, crmContact } from '@/lib/db/schema'
import { canMutateOwned } from '@/lib/queries'
import { requireUser } from '@/lib/session'

export async function createAccount(formData: FormData) {
  const current = await requireUser()
  const name = String(formData.get('name') ?? '').trim()
  if (!name) return { error: 'Account name is required.' }

  const requestedOwner = String(formData.get('ownerId') ?? '') || current.id
  const ownerId =
    current.role === 'sales_executive'
      ? current.id
      : (await canMutateOwned(current, requestedOwner))
        ? requestedOwner
        : current.id

  const [row] = await db
    .insert(crmAccount)
    .values({
      name,
      industry: String(formData.get('industry') ?? '') || null,
      website: String(formData.get('website') ?? '') || null,
      city: String(formData.get('city') ?? '') || null,
      country: String(formData.get('country') ?? '') || null,
      employees: Number(formData.get('employees') ?? 0) || null,
      annualRevenue: Number(formData.get('annualRevenue') ?? 0) || null,
      ownerId,
    })
    .returning()

  await db.insert(crmActivity).values({
    actorId: current.id,
    entityType: 'account',
    entityId: row.id,
    action: 'created',
    detail: `Account "${name}" created`,
  })

  revalidatePath('/accounts')
  revalidatePath('/')
  return { ok: true, id: row.id }
}

export async function createContact(formData: FormData) {
  const current = await requireUser()
  const firstName = String(formData.get('firstName') ?? '').trim()
  const lastName = String(formData.get('lastName') ?? '').trim()
  if (!firstName || !lastName) {
    return { error: 'First and last name are required.' }
  }

  const accountIdRaw = String(formData.get('accountId') ?? '')
  const accountId = accountIdRaw ? Number(accountIdRaw) : null

  if (accountId) {
    const [acct] = await db
      .select()
      .from(crmAccount)
      .where(eq(crmAccount.id, accountId))
    if (acct && !(await canMutateOwned(current, acct.ownerId))) {
      return { error: 'That account is outside your team.' }
    }
  }

  await db.insert(crmContact).values({
    accountId,
    firstName,
    lastName,
    email: String(formData.get('email') ?? '') || null,
    phone: String(formData.get('phone') ?? '') || null,
    title: String(formData.get('title') ?? '') || null,
    isPrimary: String(formData.get('isPrimary') ?? '') === 'on',
    ownerId: current.id,
  })

  revalidatePath('/accounts')
  return { ok: true }
}

export async function deleteAccount(id: number) {
  const current = await requireUser()
  const [acct] = await db.select().from(crmAccount).where(eq(crmAccount.id, id))
  if (!acct) return { error: 'Account not found.' }
  if (current.role !== 'super_admin' && acct.ownerId !== current.id) {
    return { error: 'Only the owner or a super admin can delete an account.' }
  }
  await db.delete(crmContact).where(eq(crmContact.accountId, id))
  await db.delete(crmAccount).where(eq(crmAccount.id, id))
  revalidatePath('/accounts')
  return { ok: true }
}
