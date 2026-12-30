import { createFileRoute } from '@tanstack/react-router'
import { fulfillPesapalOrder } from '../server/pesapal.server'

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url)
  let orderTrackingId =
    url.searchParams.get('OrderTrackingId') || url.searchParams.get('orderTrackingId') || ''
  let merchantReference =
    url.searchParams.get('OrderMerchantReference') || url.searchParams.get('merchantReference') || ''

  if (!orderTrackingId && request.method === 'POST') {
    try {
      const body = (await request.json()) as Record<string, unknown>
      orderTrackingId = String(body.OrderTrackingId ?? body.orderTrackingId ?? '')
      merchantReference = String(body.OrderMerchantReference ?? body.merchantReference ?? '')
    } catch {
      // ignore malformed body
    }
  }

  if (!orderTrackingId) {
    return Response.json({ ok: false, message: 'Missing OrderTrackingId' }, { status: 400 })
  }

  const result = await fulfillPesapalOrder({ orderTrackingId, merchantReference })
  return Response.json(
    { ok: result.ok, completed: result.completed, message: result.message },
    { status: result.ok ? 200 : 400 },
  )
}

export const Route = createFileRoute('/api/pesapal/ipn')({
  server: {
    handlers: {
      GET: async ({ request }) => handle(request),
      POST: async ({ request }) => handle(request),
    },
  },
})
