import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

/* ---------------------------------------------------------------------------
 * Better Auth tables (column names must stay camelCase)
 * ------------------------------------------------------------------------- */

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').default(false).notNull(),
  image: text('image'),
  // CRM additions
  role: text('role').default('sales_executive').notNull(),
  managerId: text('managerId'),
  jobTitle: text('jobTitle'),
  quota: integer('quota').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
})

/* ---------------------------------------------------------------------------
 * CRM tables
 * ------------------------------------------------------------------------- */

export const crmAccount = pgTable('crm_account', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  industry: text('industry'),
  website: text('website'),
  city: text('city'),
  country: text('country'),
  employees: integer('employees'),
  annualRevenue: integer('annualRevenue'),
  ownerId: text('ownerId').notNull(),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
})

export const crmContact = pgTable('crm_contact', {
  id: serial('id').primaryKey(),
  accountId: integer('accountId'),
  firstName: text('firstName').notNull(),
  lastName: text('lastName').notNull(),
  email: text('email'),
  phone: text('phone'),
  title: text('title'),
  isPrimary: boolean('isPrimary').default(false).notNull(),
  ownerId: text('ownerId').notNull(),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
})

export const crmLead = pgTable('crm_lead', {
  id: serial('id').primaryKey(),
  company: text('company').notNull(),
  contactName: text('contactName').notNull(),
  email: text('email'),
  phone: text('phone'),
  source: text('source').default('website').notNull(),
  status: text('status').default('new').notNull(),
  rating: text('rating').default('warm').notNull(),
  estimatedValue: integer('estimatedValue').default(0).notNull(),
  notes: text('notes'),
  ownerId: text('ownerId').notNull(),
  createdById: text('createdById').notNull(),
  convertedDealId: integer('convertedDealId'),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
})

export const crmDeal = pgTable('crm_deal', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  accountId: integer('accountId'),
  leadId: integer('leadId'),
  stage: text('stage').default('qualified').notNull(),
  amount: integer('amount').default(0).notNull(),
  discountPercent: integer('discountPercent').default(0).notNull(),
  probability: integer('probability').default(20).notNull(),
  closeDate: timestamp('closeDate'),
  ownerId: text('ownerId').notNull(),
  approvalState: text('approvalState').default('none').notNull(),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
})

export const crmApproval = pgTable('crm_approval', {
  id: serial('id').primaryKey(),
  dealId: integer('dealId').notNull(),
  type: text('type').default('discount').notNull(),
  requestedById: text('requestedById').notNull(),
  requestedAmount: integer('requestedAmount').default(0).notNull(),
  discountPercent: integer('discountPercent').default(0).notNull(),
  justification: text('justification'),
  status: text('status').default('pending_manager').notNull(),
  currentApproverRole: text('currentApproverRole')
    .default('sales_manager')
    .notNull(),
  managerId: text('managerId'),
  managerDecision: text('managerDecision'),
  managerComment: text('managerComment'),
  managerDecidedAt: timestamp('managerDecidedAt'),
  adminId: text('adminId'),
  adminDecision: text('adminDecision'),
  adminComment: text('adminComment'),
  adminDecidedAt: timestamp('adminDecidedAt'),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
})

export const crmActivity = pgTable('crm_activity', {
  id: serial('id').primaryKey(),
  entityType: text('entityType').notNull(),
  entityId: integer('entityId').notNull(),
  actorId: text('actorId').notNull(),
  action: text('action').notNull(),
  detail: text('detail'),
  createdAt: timestamp('createdAt').defaultNow().notNull(),
})

export const crmSetting = pgTable('crm_setting', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updatedAt').defaultNow().notNull(),
})
