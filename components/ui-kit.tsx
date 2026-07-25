'use client'

import * as React from 'react'
import {
  Badge,
  Body1,
  Caption1,
  Card,
  CardHeader,
  Subtitle2,
  Title3,
  makeStyles,
  tokens,
  typographyStyles,
} from '@fluentui/react-components'
import {
  APPROVAL_STATUS_LABEL,
  DEAL_STAGE_LABEL,
  LEAD_STATUS_LABEL,
  type ApprovalStatus,
  type DealStage,
  type LeadStatus,
} from '@/lib/rbac'

const useStyles = makeStyles({
  pageHeader: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalM,
    marginBottom: tokens.spacingVerticalL,
  },
  headerText: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
    minWidth: 0,
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS,
  },
  statGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: tokens.spacingHorizontalM,
  },
  statCard: {
    paddingTop: tokens.spacingVerticalM,
    paddingBottom: tokens.spacingVerticalM,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
  },
  statValue: { ...typographyStyles.title2, overflowWrap: 'anywhere' },
  statLabel: {
    ...typographyStyles.caption1Strong,
    color: tokens.colorNeutralForeground3,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalM,
    paddingBottom: tokens.spacingVerticalM,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
  },
  sectionBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    minWidth: 0,
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacingVerticalS,
    textAlign: 'center',
    paddingTop: tokens.spacingVerticalXXXL,
    paddingBottom: tokens.spacingVerticalXXXL,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
    color: tokens.colorNeutralForeground3,
  },
  scroll: {
    overflowX: 'auto',
    width: '100%',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS,
  },
})

export function useKitStyles() {
  return useStyles()
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  const styles = useStyles()
  return (
    <div className={styles.pageHeader}>
      <div className={styles.headerText}>
        <Title3>{title}</Title3>
        {description ? <Caption1>{description}</Caption1> : null}
      </div>
      {actions ? <div className={styles.headerActions}>{actions}</div> : null}
    </div>
  )
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  const styles = useStyles()
  return <div className={styles.statGrid}>{children}</div>
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint?: string
}) {
  const styles = useStyles()
  return (
    <Card className={styles.statCard} appearance="filled">
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
      {hint ? <Caption1>{hint}</Caption1> : null}
    </Card>
  )
}

export function SectionCard({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  const styles = useStyles()
  return (
    <Card className={styles.section}>
      <CardHeader
        header={<Subtitle2>{title}</Subtitle2>}
        description={description ? <Caption1>{description}</Caption1> : undefined}
        action={action}
      />
      <div className={styles.sectionBody}>{children}</div>
    </Card>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  const styles = useStyles()
  return (
    <div className={styles.empty}>
      <Subtitle2>{title}</Subtitle2>
      {description ? <Body1>{description}</Body1> : null}
      {action}
    </div>
  )
}

export function ScrollArea({ children }: { children: React.ReactNode }) {
  const styles = useStyles()
  return <div className={styles.scroll}>{children}</div>
}

export function Stack({ children }: { children: React.ReactNode }) {
  const styles = useStyles()
  return <div className={styles.stack}>{children}</div>
}

export function Row({ children }: { children: React.ReactNode }) {
  const styles = useStyles()
  return <div className={styles.row}>{children}</div>
}

const LEAD_COLOR: Record<LeadStatus, 'brand' | 'informative' | 'success' | 'severe' | 'subtle'> = {
  new: 'informative',
  contacted: 'brand',
  qualified: 'success',
  converted: 'success',
  disqualified: 'subtle',
}

export function LeadStatusBadge({ status }: { status: string }) {
  const key = (status as LeadStatus) ?? 'new'
  return (
    <Badge appearance="tint" color={LEAD_COLOR[key] ?? 'informative'}>
      {LEAD_STATUS_LABEL[key] ?? status}
    </Badge>
  )
}

const STAGE_COLOR: Record<
  DealStage,
  'informative' | 'brand' | 'warning' | 'success' | 'danger'
> = {
  qualified: 'informative',
  proposal: 'brand',
  negotiation: 'warning',
  won: 'success',
  lost: 'danger',
}

export function DealStageBadge({ stage }: { stage: string }) {
  const key = (stage as DealStage) ?? 'qualified'
  return (
    <Badge appearance="tint" color={STAGE_COLOR[key] ?? 'informative'}>
      {DEAL_STAGE_LABEL[key] ?? stage}
    </Badge>
  )
}

const APPROVAL_COLOR: Record<
  ApprovalStatus,
  'warning' | 'severe' | 'success' | 'danger'
> = {
  pending_manager: 'warning',
  pending_admin: 'severe',
  approved: 'success',
  rejected: 'danger',
}

export function ApprovalStatusBadge({ status }: { status: string }) {
  const key = (status as ApprovalStatus) ?? 'pending_manager'
  return (
    <Badge appearance="tint" color={APPROVAL_COLOR[key] ?? 'warning'}>
      {APPROVAL_STATUS_LABEL[key] ?? status}
    </Badge>
  )
}
