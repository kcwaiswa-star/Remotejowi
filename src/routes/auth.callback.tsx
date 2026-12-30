import { createFileRoute, redirect } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { safeRedirectPath } from '../lib/utils'
import { exchangeCodeFn } from '../server/auth'

export const Route = createFileRoute('/auth/callback')({
  validateSearch: (search: Record<string, unknown>) => ({
    code: typeof search.code === 'string' ? search.code : undefined,
    next: typeof search.next === 'string' ? search.next : undefined,
    error_description:
      typeof search.error_description === 'string' ? search.error_description : undefined,
  }),
  loader: async ({ location }) => {
    const search = location.search as {
      code?: string
      next?: string
      error_description?: string
    }
    if (search.code) {
      const res = await exchangeCodeFn({ data: { code: search.code } })
      if (res.ok) {
        throw redirect({ href: safeRedirectPath(search.next, '/jobs') })
      }
    }
    throw redirect({ to: '/login', search: { redirect: '/jobs' } })
  },
  component: CallbackPage,
})

function CallbackPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-32 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin" />
      <p className="text-sm">Finishing sign-in…</p>
    </div>
  )
}
