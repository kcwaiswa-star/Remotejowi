import { createServerFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'
import { loadSession } from '../lib/session.server'
import { getSupabaseAdminClient, isSupabaseConfigured } from '../lib/supabase.server'
import {
  activatePro,
  createPesapalOrder,
  fulfillPesapalOrder,
  getPesapalConfig,
  PRO_AMOUNT,
  PRO_CURRENCY,
} from './pesapal.server'

export const startPesapalCheckoutFn = createServerFn({ method: 'POST' }).handler(async () => {
  if (!isSupabaseConfigured()) return { ok: false as const, message: 'Supabase is not configured.' }
  const session = await loadSession()
  if (!session.user) return { ok: false as const, message: 'Sign in to upgrade.' }
  if (session.plan === 'pro') return { ok: true as const, alreadyPro: true as boolean, redirectUrl: '' as string }
  if (!getPesapalConfig()) {
    return {
      ok: false as const,
      message: 'Pesapal is not configured on this deployment (missing consumer key/secret).',
    }
  }
  try {
    const origin = getRequestUrl().origin
    const order = await createPesapalOrder({
      userId: session.user.id,
      email: session.user.email,
      fullName: session.profile?.fullName || '',
      origin,
    })
    const admin = getSupabaseAdminClient()
    await admin.from('pesapal_orders').insert({
      user_id: session.user.id,
      merchant_reference: order.merchantReference,
      order_tracking_id: order.orderTrackingId,
      amount: PRO_AMOUNT,
      currency: PRO_CURRENCY,
      status: 'pending',
    })
    return { ok: true as const, alreadyPro: false as boolean, redirectUrl: order.redirectUrl }
  } catch (err: any) {
    console.error('startPesapalCheckoutFn:', err)
    return {
      ok: false as const,
      message: err?.message || 'Could not start Pesapal checkout. Try again.',
    }
  }
})

export const verifyPesapalPaymentFn = createServerFn({ method: 'POST' })
  .validator((data: { orderTrackingId: string; merchantReference: string }) => ({
    orderTrackingId: String(data?.orderTrackingId ?? ''),
    merchantReference: String(data?.merchantReference ?? ''),
  }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return { ok: false as const, message: 'Supabase is not configured.' }
    const session = await loadSession()
    if (!session.user) return { ok: false as const, message: 'Sign in to confirm the payment.' }
    const admin = getSupabaseAdminClient()
    const { data: order } = await admin
      .from('pesapal_orders')
      .select('user_id, order_tracking_id, merchant_reference')
      .eq('order_tracking_id', data.orderTrackingId)
      .eq('user_id', session.user.id)
      .maybeSingle()
    if (!order) {
      return { ok: false as const, message: 'That payment order was not found for your account.' }
    }
    const res = await fulfillPesapalOrder({
      orderTrackingId: data.orderTrackingId,
      merchantReference: data.merchantReference || (order.merchant_reference as string),
    })
    return res.ok
      ? { ok: true as const, completed: res.completed, message: res.message }
      : { ok: false as const, message: res.message }
  })

/** Developer/QA bypass: redeem a code instead of paying. */
export const redeemDevBypassFn = createServerFn({ method: 'POST' })
  .validator((data: { code: string }) => ({ code: String(data?.code ?? '').trim() }))
  .handler(async ({ data }) => {
    const expected = (process.env.DEV_BYPASS_CODE || '').trim()
    if (!expected) return { ok: false as const, message: 'Bypass is disabled.' }
    if (!data.code || data.code !== expected) return { ok: false as const, message: 'That code is not valid.' }
    const session = await loadSession()
    if (!session.user) return { ok: false as const, message: 'Sign in first.' }
    try {
      const periodEnd = await activatePro(session.user.id, null)
      return { ok: true as const, periodEnd }
    } catch (err: any) {
      return { ok: false as const, message: err?.message || 'Could not activate Pro.' }
    }
  })
