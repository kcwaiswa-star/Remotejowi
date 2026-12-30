import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import * as React from 'react'
import { Loader2, Lock, Mail, UserRound } from 'lucide-react'
import { GoogleButton } from '../components/GoogleButton'
import { Alert } from '../components/ui/alert'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { safeRedirectPath } from '../lib/utils'
import { signupFn } from '../server/auth'

export const Route = createFileRoute('/signup')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  beforeLoad: ({ context, search }) => {
    if (context.session.user) {
      throw redirect({ href: safeRedirectPath(search.redirect) })
    }
  },
  component: SignupPage,
})

function SignupPage() {
  const search = Route.useSearch()
  const { session } = Route.useRouteContext()
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [needsConfirmation, setNeedsConfirmation] = React.useState(false)
  const [emailSentTo, setEmailSentTo] = React.useState('')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const email = String(form.get('email') ?? '')
    setPending(true)
    setError(null)
    const res = await signupFn({
      data: {
        fullName: String(form.get('fullName') ?? ''),
        email,
        password: String(form.get('password') ?? ''),
      },
    })
    if (!res.ok) {
      setError(res.message)
      setPending(false)
      return
    }
    if (res.needsConfirmation) {
      setEmailSentTo(email)
      setNeedsConfirmation(true)
      setPending(false)
      return
    }
    window.location.assign(safeRedirectPath(search.redirect, '/profile'))
  }

  if (needsConfirmation) {
    return (
      <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-0">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Check your email</CardTitle>
            <CardDescription>
              We sent a confirmation link to <span className="font-medium text-foreground">{emailSentTo}</span>.
              Click it to finish creating your account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert tone="info">
              The link opens Remotejowi and signs you in. If it doesn&apos;t arrive in a minute,
              check spam or try signing up again.
            </Alert>
            <Link to="/login" className="block text-center text-sm font-medium text-primary hover:underline" search={{}}>
              Back to log in
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-0">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Create your free account</CardTitle>
          <CardDescription>
            Unlimited CV readiness checks, the Winner Blueprint, 20 saved jobs — no card needed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!session.configured ? (
            <Alert tone="error">
              Supabase isn&apos;t configured on this deployment yet. Set SUPABASE_URL and
              SUPABASE_ANON_KEY in the environment, then restart the app.
            </Alert>
          ) : null}

          <GoogleButton label="Sign up with Google" />

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or with email
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Ada Okafor"
                  className="pl-9"
                />
              </div>
            </div>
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
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="pl-9"
                />
              </div>
            </div>

            {error ? <Alert tone="error">{error}</Alert> : null}

            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Create free account
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link
              to="/login"
              search={{ redirect: search.redirect }}
              className="font-medium text-primary hover:underline"
            >
              Log in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
