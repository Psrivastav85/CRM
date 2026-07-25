'use client'

import * as React from 'react'
import {
  Toast,
  ToastBody,
  ToastTitle,
  useToastController,
} from '@fluentui/react-components'
import { useRouter } from 'next/navigation'
import { TOASTER_ID } from '@/app/providers'

type ActionResult = { ok?: boolean; error?: string } | void

/**
 * Runs a server action, surfaces the result as a toast and refreshes the route
 * so server-rendered lists pick up the change.
 */
export function useCrmAction() {
  const { dispatchToast } = useToastController(TOASTER_ID)
  const router = useRouter()
  const [pending, setPending] = React.useState(false)

  const notify = React.useCallback(
    (title: string, body: string, intent: 'success' | 'error' | 'info') => {
      dispatchToast(
        <Toast>
          <ToastTitle>{title}</ToastTitle>
          {body ? <ToastBody>{body}</ToastBody> : null}
        </Toast>,
        { intent },
      )
    },
    [dispatchToast],
  )

  const run = React.useCallback(
    async (
      fn: () => Promise<ActionResult>,
      options: { success?: string; onSuccess?: () => void } = {},
    ) => {
      setPending(true)
      try {
        const result = await fn()
        if (result && 'error' in result && result.error) {
          notify('Action blocked', result.error, 'error')
          return false
        }
        if (options.success) notify(options.success, '', 'success')
        options.onSuccess?.()
        router.refresh()
        return true
      } catch (error) {
        notify(
          'Something went wrong',
          error instanceof Error ? error.message : 'Please try again.',
          'error',
        )
        return false
      } finally {
        setPending(false)
      }
    },
    [notify, router],
  )

  return { run, pending, notify }
}
