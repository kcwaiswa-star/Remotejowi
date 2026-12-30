import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import * as React from 'react'
import { Loader2, Lock, Mail } from 'lucide-react'
import { GoogleButton } from '../components/GoogleButton'
import { Alert } from '../components/ui/alert'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { safeRedirectPath } from '../lib/utils'
import { loginFn } from '../server/auth'

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  beforeLoad: ({ context, search }) => {
    if (context.session.user) {
      throw redirect({ href: safeRedirectPath(search.redirect) })
    }
  },
  component: LoginPage,
})

function LoginPage() {
  const search = Route.useSearch()
  const { session } = Route.useRouteContext()
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setPending(true)
    setError(null)
    const res = await loginFn({
      data: {
        email: String(form.get('email') ?? ''),
        password: String(form.get('password') ?? ''),
      },
    })
    if (!res.ok) {
      setError(res.message)
      setPending(false)
      return
    }
    window.location.assign(safeRedirectPath(search.redirect))
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-0">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>Log in to run checks and reach your shortlist.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!session.configured ? (
            <Alert tone="error">
              Supabase isn&apos;t configured on this deployment yet. Set SUPABASE_URL and
              SUPABASE_ANON_KEY in the environment, then restart the app.
            </Alert>
          ) : null}

          <GoogleButton />

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or with email
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pl-9"
                />
              </div>
            </div>

            {error ? <Alert tone="error">{error}</Alert> : null}

            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Log in
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            New to Remotejowi?{' '}
            <Link
              to="/signup"
              search={{ redirect: search.redirect }}
              className="font-medium text-primary hover:underline"
            >
              Create a free account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
