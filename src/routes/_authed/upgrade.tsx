import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import * as React from 'react'
import { Check, Loader2, Sparkles } from 'lucide-react'
import { PricingCards } from '../../components/PricingCards'
import { Alert } from '../../components/ui/alert'
import { Button, buttonVariants } from '../../components/ui/button'
import { upgradeToProFn } from '../../server/billing'

export const Route = createFileRoute('/_authed/upgrade')({
  component: UpgradePage,
})

function UpgradePage() {
  const { session } = Route.useRouteContext()
  const router = useRouter()
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [justUpgraded, setJustUpgraded] = React.useState(false)

  async function upgrade() {
    setBusy(true)
    setError(null)
    const res = await upgradeToProFn()
    if (res.ok) {
      setJustUpgraded(true)
      await router.invalidate()
    } else {
      setError(res.message)
    }
    setBusy(false)
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Pricing</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Unlock recruiter emails, unlimited kits and the outreach writer
        </h1>
        <p className="mt-3 text-muted-foreground">
          Try the whole workflow for free. Pro removes the caps and opens the part that gets you a
          reply: the actual hiring manager and recruiter emails, plus an AI outreach email written
          from your CV.
        </p>
      </div>

      {justUpgraded ? (
        <Alert tone="success" className="mt-8">
          <span className="font-medium">You&apos;re on Pro.</span> Recruiter emails and the outreach
          writer are now unlocked on every job page.{' '}
          <Link to="/jobs" className="font-medium underline" search={{}}>
            Open a job →
          </Link>
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="error" className="mt-8">
          {error}
        </Alert>
      ) : null}

      <div className="mt-10">
        <PricingCards
          currentPlan={session.plan}
          renderCta={(tier) => {
            if (tier === 'free') {
              return session.plan === 'free' ? (
                <span className={buttonVariants({ variant: 'secondary', className: 'w-full pointer-events-none opacity-70' })}>
                  <Check className="h-4 w-4" />
                  Current plan
                </span>
              ) : (
                <Link to="/jobs" className={buttonVariants({ variant: 'outline', className: 'w-full' })} search={{}}>
                  Browse jobs
                </Link>
              )
            }
            if (session.plan === 'pro') {
              return (
                <span className={buttonVariants({ className: 'w-full pointer-events-none bg-emerald-600 hover:bg-emerald-600' })}>
                  <Check className="h-4 w-4" />
                  You&apos;re on Pro
                </span>
              )
            }
            return (
              <Button type="button" className="w-full" onClick={upgrade} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {busy ? 'Upgrading…' : 'Upgrade to Pro — $9/month'}
              </Button>
            )
          }}
        />
      </div>

      <div className="mx-auto mt-8 max-w-3xl space-y-3 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Demo checkout.</span> This build switches your
          plan instantly and does not collect a card. Wire your payment provider (e.g. Stripe or
          Paddle) to the same <code className="rounded bg-muted px-1 py-0.5 text-xs">activate_pro()</code>{' '}
          server function before taking real payments.
        </p>
        <p>
          Pro simply removes the caps on Readiness Checks, Apply Kits and saved jobs, and unlocks the
          recruiter emails on every job page. The Free plan keeps its 3 checks/month, 1 Apply Kit and
          20 saved jobs.
        </p>
      </div>
    </div>
  )
}
