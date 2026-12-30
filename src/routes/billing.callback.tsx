import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import * as React from 'react'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { Alert } from '../components/ui/alert'
import { buttonVariants } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { verifyPesapalPaymentFn } from '../server/billing'

export const Route = createFileRoute('/billing/callback')({
  validateSearch: (search: Record<string, unknown>) => ({
    OrderTrackingId: typeof search.OrderTrackingId === 'string' ? search.OrderTrackingId : undefined,
    OrderMerchantReference:
      typeof search.OrderMerchantReference === 'string' ? search.OrderMerchantReference : undefined,
  }),
  component: BillingCallbackPage,
})

function BillingCallbackPage() {
  const search = Route.useSearch()
  const router = useRouter()
  const [state, setState] = React.useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = React.useState('Confirming your Pesapal payment…')
  const ran = React.useRef(false)

  React.useEffect(() => {
    if (ran.current) return
    ran.current = true
    async function run() {
      if (!search.OrderTrackingId) {
        setState('error')
        setMessage('Missing payment reference from Pesapal.')
        return
      }
      try {
        const res = await verifyPesapalPaymentFn({
          data: {
            orderTrackingId: search.OrderTrackingId,
            merchantReference: search.OrderMerchantReference ?? '',
          },
        })
        if (res.ok && res.completed) {
          setState('success')
          setMessage(res.message || 'Payment confirmed — Pro is active.')
          await router.invalidate()
        } else {
          setState('error')
          setMessage(res.message || 'We could not confirm the payment yet.')
        }
      } catch (err) {
        setState('error')
        setMessage(err instanceof Error ? err.message : 'Could not verify the payment.')
      }
    }
    run()
  }, [router, search.OrderMerchantReference, search.OrderTrackingId])

  return (
    <div className="mx-auto flex max-w-lg flex-col px-4 py-16 sm:px-0">
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-full bg-muted">
            {state === 'loading' ? (
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            ) : state === 'success' ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            ) : (
              <XCircle className="h-6 w-6 text-red-500" />
            )}
          </div>
          <CardTitle className="text-2xl">
            {state === 'loading'
              ? 'Confirming payment'
              : state === 'success'
                ? "You're on Pro"
                : 'Payment not confirmed'}
          </CardTitle>
          <CardDescription>
            {state === 'success'
              ? 'Your recruiter emails, execution plan and 1-click apply are unlocked.'
              : state === 'error'
                ? 'If you were charged and see this, refresh or contact support — Pesapal may still be processing.'
                : 'Talking to Pesapal…'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {state !== 'loading' ? (
            <Alert tone={state === 'success' ? 'success' : 'error'}>{message}</Alert>
          ) : null}
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/jobs" search={{}} className={buttonVariants()}>
              Browse jobs
            </Link>
            <Link to="/upgrade" className={buttonVariants({ variant: 'outline' })}>
              Back to pricing
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
