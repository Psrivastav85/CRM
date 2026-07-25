'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { isRole, type Role } from '@/lib/rbac'
import { requireRole, requireUser } from '@/lib/session'

function revalidateAll() {
  revalidatePath('/team')
  revalidatePath('/')
  revalidatePath('/leads')
  revalidatePath('/deals')
}

/** Super admin creates a user with a role; managers can create executives under them. */
export async function createTeamMember(formData: FormData) {
  const current = await requireRole('super_admin', 'sales_manager')

  const name = String(formData.get('name') ?? '').trim()
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase()
  const password = String(formData.get('password') ?? '')
  const roleRaw = String(formData.get('role') ?? 'sales_executive')
  const role: Role = isRole(roleRaw) ? roleRaw : 'sales_executive'

  if (!name || !email || password.length < 8) {
    return { error: 'Name, email and a password of 8+ characters are required.' }
  }
  if (current.role === 'sales_manager' && role !== 'sales_executive') {
    return { error: 'Managers can only create sales executives.' }
  }

  let managerId: string | null =
    current.role === 'sales_manager'
      ? current.id
      : String(formData.get('managerId') ?? '') || null
  if (role === 'super_admin') managerId = null

  try {
    const response = await auth.api.signUpEmail({
      body: { name, email, password },
      asResponse: true,
    })
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as
        | { message?: string }
        | null
      return { error: body?.message ?? 'Could not create this user.' }
    }
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : 'Could not create this user.',
    }
  }

  await db
    .update(user)
    .set({
      role,
      managerId,
      jobTitle: String(formData.get('jobTitle') ?? '') || null,
      quota: Number(formData.get('quota') ?? 0) || 0,
      updatedAt: new Date(),
    })
    .where(eq(user.email, email))

  revalidateAll()
  return { ok: true }
}

export async function updateTeamMember(id: string, formData: FormData) {
  const current = await requireRole('super_admin', 'sales_manager')
  const [target] = await db.select().from(user).where(eq(user.id, id))
  if (!target) return { error: 'User not found.' }

  if (current.role === 'sales_manager') {
    if (target.managerId !== current.id) {
      return { error: 'You can only edit your own direct reports.' }
    }
    await db
      .update(user)
      .set({
        jobTitle: String(formData.get('jobTitle') ?? target.jobTitle) || null,
        quota: Number(formData.get('quota') ?? target.quota) || 0,
        updatedAt: new Date(),
      })
      .where(eq(user.id, id))
    revalidateAll()
    return { ok: true }
  }

  const roleRaw = String(formData.get('role') ?? target.role)
  const role: Role = isRole(roleRaw) ? roleRaw : 'sales_executive'
  const managerIdRaw = String(formData.get('managerId') ?? '')

  if (target.role === 'super_admin' && role !== 'super_admin') {
    const admins = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.role, 'super_admin'))
    if (admins.length <= 1) {
      return { error: 'At least one super admin must remain.' }
    }
  }

  await db
    .update(user)
    .set({
      name: String(formData.get('name') ?? target.name) || target.name,
      role,
      managerId: role === 'super_admin' ? null : managerIdRaw || null,
      jobTitle: String(formData.get('jobTitle') ?? '') || null,
      quota: Number(formData.get('quota') ?? target.quota) || 0,
      updatedAt: new Date(),
    })
    .where(eq(user.id, id))

  revalidateAll()
  return { ok: true }
}

export async function setMemberActive(id: string, active: boolean) {
  const current = await requireRole('super_admin')
  if (id === current.id && !active) {
    return { error: 'You cannot deactivate your own account.' }
  }
  await db
    .update(user)
    .set({ active, updatedAt: new Date() })
    .where(eq(user.id, id))
  revalidateAll()
  return { ok: true }
}

/** Lets the very first signed-up user claim the super admin seat. */
export async function claimSuperAdmin() {
  const current = await requireUser()
  const admins = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.role, 'super_admin'))
  if (admins.length > 0) {
    return { error: 'A super admin already exists for this workspace.' }
  }
  await db
    .update(user)
    .set({ role: 'super_admin', managerId: null, updatedAt: new Date() })
    .where(eq(user.id, current.id))
  revalidateAll()
  return { ok: true }
}
