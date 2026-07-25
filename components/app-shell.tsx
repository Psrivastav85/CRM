'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Avatar,
  Badge,
  Button,
  Caption1,
  CounterBadge,
  Divider,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  OverlayDrawer,
  DrawerBody,
  DrawerHeader,
  DrawerHeaderTitle,
  Text,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
  typographyStyles,
} from '@fluentui/react-components'
import {
  Board24Regular,
  BuildingMultiple24Regular,
  CheckmarkStarburst24Regular,
  Dismiss24Regular,
  Home24Regular,
  Navigation24Regular,
  PeopleTeam24Regular,
  Settings24Regular,
  SignOut24Regular,
  TargetArrow24Regular,
  WeatherMoon24Regular,
  WeatherSunny24Regular,
} from '@fluentui/react-icons'
import { authClient } from '@/lib/auth-client'
import { ROLE_LABEL, type Role } from '@/lib/rbac'
import { useThemeMode } from '@/app/providers'

const useStyles = makeStyles({
  root: {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: tokens.colorNeutralBackground2,
  },
  sidebar: {
    display: 'none',
    width: '256px',
    flexShrink: 0,
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    borderRightWidth: tokens.strokeWidthThin,
    borderRightStyle: 'solid',
    borderRightColor: tokens.colorNeutralStroke2,
    backgroundColor: tokens.colorNeutralBackground1,
    paddingTop: tokens.spacingVerticalL,
    paddingBottom: tokens.spacingVerticalL,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    position: 'sticky',
    top: 0,
    height: '100vh',
    overflowY: 'auto',
    '@media (min-width: 900px)': {
      display: 'flex',
    },
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
    paddingBottom: tokens.spacingVerticalM,
  },
  brandMark: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
    ...typographyStyles.body1Strong,
  },
  brandText: { ...typographyStyles.subtitle2 },
  navGroupLabel: {
    ...typographyStyles.caption1Strong,
    color: tokens.colorNeutralForeground3,
    paddingLeft: tokens.spacingHorizontalS,
    paddingTop: tokens.spacingVerticalM,
    paddingBottom: tokens.spacingVerticalXS,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
    borderRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForeground1,
    textDecorationLine: 'none',
    ...typographyStyles.body1,
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  navItemActive: {
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2,
    ...typographyStyles.body1Strong,
  },
  navIcon: { display: 'flex', flexShrink: 0 },
  navSpacer: { flexGrow: 1 },
  main: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
  },
  topbar: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    flexWrap: 'wrap',
    borderBottomWidth: tokens.strokeWidthThin,
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.colorNeutralStroke2,
    backgroundColor: tokens.colorNeutralBackground1,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
    position: 'sticky',
    top: 0,
    zIndex: 10,
  },
  menuButton: {
    '@media (min-width: 900px)': { display: 'none' },
  },
  topbarTitle: {
    ...typographyStyles.subtitle2,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: '1240px',
    marginLeft: 'auto',
    marginRight: 'auto',
    paddingTop: tokens.spacingVerticalXL,
    paddingBottom: tokens.spacingVerticalXXXL,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
  },
  userBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
    paddingTop: tokens.spacingVerticalS,
  },
  userRow: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    minWidth: 0,
  },
  userName: {
    ...typographyStyles.body1Strong,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
})

export type NavItem = {
  href: string
  label: string
  icon: React.ReactNode
  badge?: number
}

function buildNav(role: Role, pendingCount: number): NavItem[] {
  const items: NavItem[] = [
    { href: '/', label: 'Dashboard', icon: <Home24Regular /> },
    { href: '/leads', label: 'Leads', icon: <TargetArrow24Regular /> },
    { href: '/deals', label: 'Deals', icon: <Board24Regular /> },
    {
      href: '/accounts',
      label: 'Accounts',
      icon: <BuildingMultiple24Regular />,
    },
    {
      href: '/approvals',
      label: 'Approvals',
      icon: <CheckmarkStarburst24Regular />,
      badge: pendingCount,
    },
    { href: '/team', label: 'Team', icon: <PeopleTeam24Regular /> },
  ]
  if (role === 'super_admin') {
    items.push({
      href: '/settings',
      label: 'Admin settings',
      icon: <Settings24Regular />,
    })
  }
  return items
}

export function AppShell({
  children,
  user,
  pendingApprovals,
}: {
  children: React.ReactNode
  user: { name: string; email: string; role: Role; jobTitle: string | null }
  pendingApprovals: number
}) {
  const styles = useStyles()
  const pathname = usePathname()
  const router = useRouter()
  const { mode, setMode } = useThemeMode()
  const [drawerOpen, setDrawerOpen] = React.useState(false)

  const nav = buildNav(user.role, pendingApprovals)
  const activeItem =
    nav.find((item) => item.href !== '/' && pathname.startsWith(item.href)) ??
    nav[0]

  const onSignOut = async () => {
    await authClient.signOut()
    router.push('/sign-in')
    router.refresh()
  }

  const navList = (onNavigate?: () => void) => (
    <>
      <div className={styles.navGroupLabel}>Workspace</div>
      {nav.map((item) => {
        const active =
          item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={mergeClasses(
              styles.navItem,
              active && styles.navItemActive,
            )}
            aria-current={active ? 'page' : undefined}
          >
            <span className={styles.navIcon} aria-hidden>
              {item.icon}
            </span>
            <span>{item.label}</span>
            {item.badge ? (
              <>
                <span className={styles.navSpacer} />
                <CounterBadge
                  count={item.badge}
                  color="danger"
                  size="small"
                  aria-label={`${item.badge} awaiting action`}
                />
              </>
            ) : null}
          </Link>
        )
      })}
    </>
  )

  return (
    <div className={styles.root}>
      <nav className={styles.sidebar} aria-label="Primary">
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden>
            N
          </span>
          <span className={styles.brandText}>Northwind CRM</span>
        </div>
        {navList()}
        <div className={styles.navSpacer} />
        <Divider />
        <div className={styles.userBlock}>
          <div className={styles.userRow}>
            <Avatar name={user.name} color="colorful" size={32} />
            <div style={{ minWidth: 0 }}>
              <div className={styles.userName}>{user.name}</div>
              <Caption1>{ROLE_LABEL[user.role]}</Caption1>
            </div>
          </div>
          <Button
            appearance="subtle"
            icon={<SignOut24Regular />}
            onClick={onSignOut}
          >
            Sign out
          </Button>
        </div>
      </nav>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <Button
            className={styles.menuButton}
            appearance="subtle"
            icon={<Navigation24Regular />}
            aria-label="Open navigation"
            onClick={() => setDrawerOpen(true)}
          />
          <Text className={styles.topbarTitle}>{activeItem.label}</Text>
          <span className={styles.navSpacer} />
          <Badge appearance="tint" color="brand">
            {ROLE_LABEL[user.role]}
          </Badge>
          <Tooltip
            content={mode === 'light' ? 'Dark theme' : 'Light theme'}
            relationship="label"
          >
            <Button
              appearance="subtle"
              icon={
                mode === 'light' ? (
                  <WeatherMoon24Regular />
                ) : (
                  <WeatherSunny24Regular />
                )
              }
              onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}
              aria-label="Toggle theme"
            />
          </Tooltip>
          <Menu>
            <MenuTrigger disableButtonEnhancement>
              <Button appearance="subtle" aria-label="Account menu">
                <Avatar name={user.name} color="colorful" size={24} />
              </Button>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem disabled>{user.email}</MenuItem>
                <MenuItem
                  icon={<SignOut24Regular />}
                  onClick={onSignOut}
                >
                  Sign out
                </MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </header>

        <main className={styles.content}>{children}</main>
      </div>

      <OverlayDrawer
        open={drawerOpen}
        onOpenChange={(_, data) => setDrawerOpen(data.open)}
        position="start"
      >
        <DrawerHeader>
          <DrawerHeaderTitle
            action={
              <Button
                appearance="subtle"
                icon={<Dismiss24Regular />}
                aria-label="Close navigation"
                onClick={() => setDrawerOpen(false)}
              />
            }
          >
            Northwind CRM
          </DrawerHeaderTitle>
        </DrawerHeader>
        <DrawerBody>
          <nav aria-label="Primary mobile">
            {navList(() => setDrawerOpen(false))}
          </nav>
          <Divider />
          <div className={styles.userBlock}>
            <div className={styles.userRow}>
              <Avatar name={user.name} color="colorful" size={32} />
              <div style={{ minWidth: 0 }}>
                <div className={styles.userName}>{user.name}</div>
                <Caption1>{ROLE_LABEL[user.role]}</Caption1>
              </div>
            </div>
            <Button
              appearance="subtle"
              icon={<SignOut24Regular />}
              onClick={onSignOut}
            >
              Sign out
            </Button>
          </div>
        </DrawerBody>
      </OverlayDrawer>
    </div>
  )
}
