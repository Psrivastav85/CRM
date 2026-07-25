'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Body1,
  Button,
  Caption1,
  Card,
  Divider,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Subtitle2,
  Title2,
  makeStyles,
  tokens,
  typographyStyles,
} from '@fluentui/react-components'
import { authClient } from '@/lib/auth-client'
import { DEMO_PASSWORD } from '@/lib/demo'

const useStyles = makeStyles({
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.colorNeutralBackground2,
    paddingTop: tokens.spacingVerticalXXL,
    paddingBottom: tokens.spacingVerticalXXL,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
  },
  shell: {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: tokens.spacingHorizontalXXL,
    width: '100%',
    maxWidth: '960px',
    alignItems: 'center',
    '@media (min-width: 900px)': {
      gridTemplateColumns: '1fr 1fr',
    },
  },
  pitch: {
    display: 'none',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    '@media (min-width: 900px)': { display: 'flex' },
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
  },
  brandMark: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '36px',
    height: '36px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
    ...typographyStyles.subtitle2,
  },
  bullets: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    color: tokens.colorNeutralForeground2,
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalXL,
    paddingBottom: tokens.spacingVerticalXL,
    paddingLeft: tokens.spacingHorizontalXL,
    paddingRight: tokens.spacingHorizontalXL,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  footerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS,
  },
  demoBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
  },
  demoRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalS,
    flexWrap: 'wrap',
  },
})

const DEMO_LOGINS = [
  { label: 'Sales manager', email: 'manager@northwind.test' },
  { label: 'Sales executive', email: 'alex@northwind.test' },
  { label: 'Sales executive', email: 'priya@northwind.test' },
]

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const styles = useStyles()
  const router = useRouter()
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)

  const isSignUp = mode === 'sign-up'

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setPending(true)
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ email, password, name })
        : await authClient.signIn.email({ email, password })

      if (result.error) {
        setError(result.error.message ?? 'Authentication failed.')
        return
      }
      router.push('/')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setPending(false)
    }
  }

  const useDemo = (demoEmail: string) => {
    setEmail(demoEmail)
    setPassword(DEMO_PASSWORD)
    setError(null)
  }

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.pitch}>
          <div className={styles.brand}>
            <span className={styles.brandMark} aria-hidden>
              N
            </span>
            <Title2>Northwind CRM</Title2>
          </div>
          <Body1>
            Pipeline, approvals and team performance in one workspace, with
            role-aware access for super admins, sales managers and sales
            executives.
          </Body1>
          <div className={styles.bullets}>
            <Body1>• Lead lifecycle from new to converted</Body1>
            <Body1>• Discount approvals routed manager → super admin</Body1>
            <Body1>• Visibility scoped to each persona&apos;s team</Body1>
          </div>
        </div>

        <Card className={styles.card}>
          <div>
            <Subtitle2>{isSignUp ? 'Create your account' : 'Sign in'}</Subtitle2>
            <Caption1>
              {isSignUp
                ? 'The first account in a fresh workspace can claim the super admin seat.'
                : 'Use your work email and password.'}
            </Caption1>
          </div>

          {error ? (
            <MessageBar intent="error">
              <MessageBarBody>{error}</MessageBarBody>
            </MessageBar>
          ) : null}

          <form className={styles.form} onSubmit={submit}>
            {isSignUp ? (
              <Field label="Full name" required>
                <Input
                  value={name}
                  onChange={(_, data) => setName(data.value)}
                  autoComplete="name"
                  placeholder="Jordan Blake"
                />
              </Field>
            ) : null}
            <Field label="Work email" required>
              <Input
                type="email"
                value={email}
                onChange={(_, data) => setEmail(data.value)}
                autoComplete="email"
                placeholder="you@company.com"
              />
            </Field>
            <Field
              label="Password"
              required
              hint={isSignUp ? 'At least 8 characters.' : undefined}
            >
              <Input
                type="password"
                value={password}
                onChange={(_, data) => setPassword(data.value)}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
              />
            </Field>
            <Button appearance="primary" type="submit" disabled={pending}>
              {pending
                ? 'Please wait…'
                : isSignUp
                  ? 'Create account'
                  : 'Sign in'}
            </Button>
          </form>

          <div className={styles.footerRow}>
            <Caption1>
              {isSignUp ? 'Already have an account?' : 'Need an account?'}
            </Caption1>
            <Link href={isSignUp ? '/sign-in' : '/sign-up'}>
              {isSignUp ? 'Sign in' : 'Create one'}
            </Link>
          </div>

          {!isSignUp ? (
            <>
              <Divider>Demo personas</Divider>
              <div className={styles.demoBlock}>
                <Caption1>
                  Available after a super admin seeds the demo workspace.
                  Password: {DEMO_PASSWORD}
                </Caption1>
                {DEMO_LOGINS.map((demo) => (
                  <div key={demo.email} className={styles.demoRow}>
                    <Caption1>
                      {demo.label} — {demo.email}
                    </Caption1>
                    <Button
                      size="small"
                      appearance="subtle"
                      onClick={() => useDemo(demo.email)}
                    >
                      Use
                    </Button>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </Card>
      </div>
    </div>
  )
}
