'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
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
import { DEAL_STAGE_PROBABILITY } from '@/lib/rbac'
import { requireRole } from '@/lib/session'

export const DEMO_PASSWORD = 'demo12345'

export const DEMO_USERS = [
  {
    email: 'manager@northwind.test',
    name: 'Dana Whitfield',
    role: 'sales_manager' as const,
    jobTitle: 'Regional sales manager',
    quota: 2400000,
  },
  {
    email: 'alex@northwind.test',
    name: 'Alex Moreau',
    role: 'sales_executive' as const,
    jobTitle: 'Account executive',
    quota: 750000,
  },
  {
    email: 'priya@northwind.test',
    name: 'Priya Raman',
    role: 'sales_executive' as const,
    jobTitle: 'Account executive',
    quota: 900000,
  },
]

async function ensureUser(
  spec: (typeof DEMO_USERS)[number],
  managerId: string | null,
) {
  const [existing] = await db
    .select()
    .from(user)
    .where(eq(user.email, spec.email))

  if (!existing) {
    const response = await auth.api.signUpEmail({
      body: { name: spec.name, email: spec.email, password: DEMO_PASSWORD },
      asResponse: true,
    })
    if (!response.ok) return null
  }

  await db
    .update(user)
    .set({
      name: spec.name,
      role: spec.role,
      managerId,
      jobTitle: spec.jobTitle,
      quota: spec.quota,
      active: true,
      updatedAt: new Date(),
    })
    .where(eq(user.email, spec.email))

  const [row] = await db.select().from(user).where(eq(user.email, spec.email))
  return row ?? null
}

const days = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000)

export async function seedDemoWorkspace() {
  const admin = await requireRole('super_admin')

  const manager = await ensureUser(DEMO_USERS[0], null)
  if (!manager) return { error: 'Could not create the demo sales manager.' }

  const alex = await ensureUser(DEMO_USERS[1], manager.id)
  const priya = await ensureUser(DEMO_USERS[2], manager.id)
  if (!alex || !priya) return { error: 'Could not create the demo executives.' }

  await db
    .update(user)
    .set({ managerId: null, updatedAt: new Date() })
    .where(eq(user.id, admin.id))

  // Point the manager at the super admin so escalation has a clean chain.
  await db
    .update(user)
    .set({ managerId: admin.id, updatedAt: new Date() })
    .where(eq(user.id, manager.id))

  const accountSpecs = [
    {
      name: 'Helios Manufacturing',
      industry: 'Industrial',
      city: 'Detroit',
      country: 'USA',
      employees: 4200,
      annualRevenue: 890000000,
      ownerId: alex.id,
    },
    {
      name: 'Brightline Health',
      industry: 'Healthcare',
      city: 'Boston',
      country: 'USA',
      employees: 1800,
      annualRevenue: 410000000,
      ownerId: priya.id,
    },
    {
      name: 'Northwind Logistics',
      industry: 'Transportation',
      city: 'Rotterdam',
      country: 'Netherlands',
      employees: 950,
      annualRevenue: 260000000,
      ownerId: alex.id,
    },
    {
      name: 'Vertex Fintech',
      industry: 'Financial services',
      city: 'Singapore',
      country: 'Singapore',
      employees: 320,
      annualRevenue: 95000000,
      ownerId: priya.id,
    },
  ]

  const accounts: { id: number; name: string; ownerId: string }[] = []
  for (const spec of accountSpecs) {
    const [existing] = await db
      .select()
      .from(crmAccount)
      .where(eq(crmAccount.name, spec.name))
      .limit(1)
    if (existing) {
      accounts.push(existing)
      continue
    }
    const [row] = await db.insert(crmAccount).values(spec).returning()
    accounts.push(row)
  }

  const contactSpecs = [
    {
      accountId: accounts[0].id,
      firstName: 'Marta',
      lastName: 'Kaur',
      title: 'VP Operations',
      email: 'marta.kaur@helios.test',
      isPrimary: true,
      ownerId: alex.id,
    },
    {
      accountId: accounts[1].id,
      firstName: 'Ted',
      lastName: 'Okafor',
      title: 'Director of IT',
      email: 'ted.okafor@brightline.test',
      isPrimary: true,
      ownerId: priya.id,
    },
    {
      accountId: accounts[2].id,
      firstName: 'Jonas',
      lastName: 'Bakker',
      title: 'Head of Fleet',
      email: 'jonas.bakker@northwind.test',
      isPrimary: true,
      ownerId: alex.id,
    },
    {
      accountId: accounts[3].id,
      firstName: 'Lena',
      lastName: 'Cho',
      title: 'CFO',
      email: 'lena.cho@vertex.test',
      isPrimary: true,
      ownerId: priya.id,
    },
  ]

  const existingContacts = await db.select().from(crmContact)
  if (existingContacts.length === 0) {
    await db.insert(crmContact).values(contactSpecs)
  }

  const leadSpecs = [
    {
      company: 'Cobalt Robotics',
      contactName: 'Ravi Menon',
      email: 'ravi@cobalt.test',
      source: 'website',
      status: 'new',
      rating: 'hot',
      estimatedValue: 145000,
      ownerId: alex.id,
      createdById: alex.id,
      notes: 'Inbound demo request for the automation suite.',
    },
    {
      company: 'Summit Retail Group',
      contactName: 'Erin Doyle',
      email: 'erin@summit.test',
      source: 'referral',
      status: 'contacted',
      rating: 'warm',
      estimatedValue: 82000,
      ownerId: priya.id,
      createdById: priya.id,
      notes: 'Referred by Brightline Health. Budget cycle starts in Q3.',
    },
    {
      company: 'Lakeside Energy',
      contactName: 'Tom Iverson',
      email: 'tom@lakeside.test',
      source: 'outbound',
      status: 'qualified',
      rating: 'hot',
      estimatedValue: 320000,
      ownerId: alex.id,
      createdById: alex.id,
      notes: 'Ready for proposal, wants a multi-site rollout.',
    },
    {
      company: 'Bluepeak Media',
      contactName: 'Nadia Farrell',
      email: 'nadia@bluepeak.test',
      source: 'event',
      status: 'qualified',
      rating: 'warm',
      estimatedValue: 64000,
      ownerId: priya.id,
      createdById: priya.id,
      notes: 'Met at SaaSConf, evaluating two vendors.',
    },
    {
      company: 'Ironclad Security',
      contactName: 'Owen Pratt',
      email: 'owen@ironclad.test',
      source: 'partner',
      status: 'disqualified',
      rating: 'cold',
      estimatedValue: 28000,
      ownerId: priya.id,
      createdById: priya.id,
      notes: 'No budget this year.',
    },
  ]

  const existingLeads = await db.select().from(crmLead)
  if (existingLeads.length === 0) {
    await db.insert(crmLead).values(leadSpecs)
  }

  const dealSpecs = [
    {
      name: 'Helios Manufacturing — platform rollout',
      accountId: accounts[0].id,
      stage: 'negotiation',
      amount: 420000,
      discountPercent: 18,
      probability: DEAL_STAGE_PROBABILITY.negotiation,
      closeDate: days(21),
      ownerId: alex.id,
      approvalState: 'pending',
    },
    {
      name: 'Brightline Health — compliance module',
      accountId: accounts[1].id,
      stage: 'proposal',
      amount: 165000,
      discountPercent: 8,
      probability: DEAL_STAGE_PROBABILITY.proposal,
      closeDate: days(34),
      ownerId: priya.id,
      approvalState: 'none',
    },
    {
      name: 'Northwind Logistics — fleet analytics',
      accountId: accounts[2].id,
      stage: 'qualified',
      amount: 96000,
      discountPercent: 0,
      probability: DEAL_STAGE_PROBABILITY.qualified,
      closeDate: days(52),
      ownerId: alex.id,
      approvalState: 'none',
    },
    {
      name: 'Vertex Fintech — enterprise expansion',
      accountId: accounts[3].id,
      stage: 'won',
      amount: 288000,
      discountPercent: 12,
      probability: 100,
      closeDate: days(-9),
      ownerId: priya.id,
      approvalState: 'approved',
    },
    {
      name: 'Vertex Fintech — data residency add-on',
      accountId: accounts[3].id,
      stage: 'lost',
      amount: 54000,
      discountPercent: 5,
      probability: 0,
      closeDate: days(-24),
      ownerId: priya.id,
      approvalState: 'none',
    },
  ]

  const existingDeals = await db.select().from(crmDeal)
  let deals = existingDeals
  if (existingDeals.length === 0) {
    deals = await db.insert(crmDeal).values(dealSpecs).returning()
  }

  const existingApprovals = await db.select().from(crmApproval)
  if (existingApprovals.length === 0) {
    const helios = deals.find((d) => d.approvalState === 'pending')
    const vertex = deals.find((d) => d.stage === 'won')

    if (helios) {
      await db.insert(crmApproval).values({
        dealId: helios.id,
        type: 'discount',
        requestedById: alex.id,
        requestedAmount: helios.amount,
        discountPercent: helios.discountPercent,
        justification:
          'Competitor undercut us by 15%. Discount protects a three-year term.',
        status: 'pending_manager',
        currentApproverRole: 'sales_manager',
        managerId: manager.id,
      })
    }

    if (vertex) {
      await db.insert(crmApproval).values({
        dealId: vertex.id,
        type: 'discount',
        requestedById: priya.id,
        requestedAmount: vertex.amount,
        discountPercent: vertex.discountPercent,
        justification: 'Expansion pricing agreed with procurement.',
        status: 'approved',
        currentApproverRole: 'none',
        managerId: manager.id,
        managerDecision: 'approved',
        managerComment: 'Within band, signed off.',
        managerDecidedAt: days(-12),
      })
    }
  }

  const existingActivity = await db.select().from(crmActivity)
  if (existingActivity.length === 0 && deals.length > 0) {
    await db.insert(crmActivity).values([
      {
        actorId: alex.id,
        entityType: 'deal',
        entityId: deals[0].id,
        action: 'stage-change',
        detail: `${deals[0].name}: proposal → negotiation`,
      },
      {
        actorId: priya.id,
        entityType: 'deal',
        entityId: deals[3]?.id ?? deals[0].id,
        action: 'stage-change',
        detail: 'Vertex Fintech — enterprise expansion: negotiation → won',
      },
      {
        actorId: manager.id,
        entityType: 'approval',
        entityId: deals[3]?.id ?? deals[0].id,
        action: 'approved',
        detail: 'Vertex Fintech expansion discount approved',
      },
    ])
  }

  revalidatePath('/')
  revalidatePath('/leads')
  revalidatePath('/deals')
  revalidatePath('/accounts')
  revalidatePath('/approvals')
  revalidatePath('/team')
  return { ok: true }
}
