import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import * as React from 'react'
import { Check, Loader2, Sparkles } from 'lucide-react'
import { PricingCards } from '../../components/PricingCards'
import { Alert } from '../../components/ui/alert'
import { Button, buttonVariants } from '../../components/ui/button'
import { Card } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'
import { redeemDevBypassFn, startPesapalCheckoutFn } from '../../server/billing'

export const Route = createFileRoute('/_authed/upgrade')({
  component: UpgradePage,
})

function UpgradePage() {
  const { session } = Route.useRouteContext()
  const router = useRouter()
  const [busy, setBusy] = React.useState(false)
  const [codeBusy, setCodeBusy] = React.useState(false)
  const [code, setCode] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [justUpgraded, setJustUpgraded] = React.useState(false)

  async function upgrade() {
    setBusy(true)
    setError(null)
    const res = await startPesapalCheckoutFn()
    if (res.ok) {
      if (res.alreadyPro) {
        setJustUpgraded(true)
        await router.invalidate()
        setBusy(false)
        return
      }
      if ('redirectUrl' in res && res.redirectUrl) {
        window.location.assign(res.redirectUrl)
        return
      }
    }
    if (!res.ok) setError(res.message || 'Could not start Pesapal checkout.')
    setBusy(false)
  }

  async function redeemBypass(e: React.FormEvent) {
    e.preventDefault()
    if (!code.trim()) return
    setCodeBusy(true)
    setError(null)
    const res = await redeemDevBypassFn({ data: { code } })
    if (res.ok) {
      setJustUpgraded(true)
      setCode('')
      await router.invalidate()
    } else {
      setError(res.message)
    }
    setCodeBusy(false)
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Pricing</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Unlock the execution plan and the direct line to the hiring manager
        </h1>
        <p className="mt-3 text-muted-foreground">
          Campaign-ready for $10/month: the Step-by-Step Execution Plan plus 1-Click Apply to the
          verified hiring manager. Readiness checks are free forever.
        </p>
      </div>

      {justUpgraded ? (
        <Alert tone="success" className="mt-8">
          <span className="font-medium">You&apos;re on Pro.</span> Execution plans and the 1-Click
          Apply contact are now unlocked on every job page.{' '}
          <Link to="/jobs" search={{}} className="font-medium underline">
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
                <span
                  className={buttonVariants({
                    variant: 'secondary',
                    className: 'pointer-events-none w-full opacity-70',
                  })}
                >
                  <Check className="h-4 w-4" />
                  Current plan
                </span>
              ) : (
                <Link
                  to="/jobs"
                  search={{}}
                  className={buttonVariants({ variant: 'outline', className: 'w-full' })}
                >
                  Browse jobs
                </Link>
              )
            }
            if (session.plan === 'pro') {
              return (
                <span
                  className={buttonVariants({
                    className: 'pointer-events-none w-full bg-emerald-600 hover:bg-emerald-600',
                  })}
                >
                  <Check className="h-4 w-4" />
                  You&apos;re on Pro
                </span>
              )
            }
            return (
              <Button type="button" className="w-full" onClick={upgrade} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {busy ? 'Opening Pesapal…' : 'Upgrade to Pro — $10/month'}
              </Button>
            )
          }}
        />
      </div>

      <div className="mx-auto mt-8 max-w-3xl space-y-3 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Pesapal checkout.</span> You&apos;ll be
          redirected to Pesapal to pay $10 by Mobile Money or card. Your subscription activates the
          moment Pesapal confirms the payment, and renews monthly until cancelled.
        </p>
        <p>
          Every upgrade is verified server-side before the Execution Plan or hiring-manager contact
          is returned — the Pro data is never sent to a free account.
        </p>
      </div>

      {session.plan === 'free' ? (
        <Card className="mx-auto mt-6 max-w-3xl p-5">
          <p className="text-sm font-semibold">Have a developer/QA code?</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Redeem instead of paying (development bypass).
          </p>
          <form onSubmit={redeemBypass} className="mt-3 flex gap-2">
            <Label htmlFor="bypass-code" className="sr-only">
              Developer code
            </Label>
            <Input
              id="bypass-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter code"
              className="max-w-xs"
              autoComplete="off"
            />
            <Button type="submit" variant="outline" disabled={codeBusy || !code.trim()}>
              {codeBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Apply code
            </Button>
          </form>
        </Card>
      ) : null}
    </div>
  )
}
