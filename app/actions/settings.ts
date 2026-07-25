'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { crmSetting } from '@/lib/db/schema'
import { DEFAULT_RULES, type WorkflowRules } from '@/lib/rbac'
import { requireRole } from '@/lib/session'

const KEYS: (keyof WorkflowRules)[] = [
  'managerDiscountThreshold',
  'adminDiscountThreshold',
  'adminAmountThreshold',
]

export async function updateWorkflowRules(formData: FormData) {
  await requireRole('super_admin')

  const next: WorkflowRules = {
    managerDiscountThreshold:
      Number(formData.get('managerDiscountThreshold')) ||
      DEFAULT_RULES.managerDiscountThreshold,
    adminDiscountThreshold:
      Number(formData.get('adminDiscountThreshold')) ||
      DEFAULT_RULES.adminDiscountThreshold,
    adminAmountThreshold:
      Number(formData.get('adminAmountThreshold')) ||
      DEFAULT_RULES.adminAmountThreshold,
  }

  if (next.adminDiscountThreshold < next.managerDiscountThreshold) {
    return {
      error:
        'The super admin threshold must be greater than or equal to the manager threshold.',
    }
  }

  for (const key of KEYS) {
    await db
      .insert(crmSetting)
      .values({ key, value: String(next[key]) })
      .onConflictDoUpdate({
        target: crmSetting.key,
        set: { value: String(next[key]), updatedAt: new Date() },
      })
  }

  revalidatePath('/settings')
  revalidatePath('/deals')
  revalidatePath('/approvals')
  return { ok: true }
}
