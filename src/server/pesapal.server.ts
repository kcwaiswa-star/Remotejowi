import { getSupabaseAdminClient } from '../lib/supabase.server'

export const PRO_AMOUNT = 10
export const PRO_CURRENCY = 'USD'
const PRO_DESCRIPTION = 'Remotejowi Pro — 1 month'

type PesapalConfig = {
  baseUrl: string
  consumerKey: string
  consumerSecret: string
  ipnUrl: string
}

export function getPesapalConfig(): PesapalConfig | null {
  const consumerKey = (process.env.PESAPAL_CONSUMER_KEY || '').trim()
  const consumerSecret = (process.env.PESAPAL_CONSUMER_SECRET || '').trim()
  if (!consumerKey || !consumerSecret) return null
  const baseUrl = (process.env.PESAPAL_BASE_URL || 'https://pay.pesapal.com/v3').replace(/\/+$/, '')
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://remotejowi.vercel.app').replace(/\/+$/, '')
  const ipnUrl = (process.env.PESAPAL_IPN_URL || `${appUrl}/api/pesapal/ipn`).trim()
  return { baseUrl, consumerKey, consumerSecret, ipnUrl }
}

export function isPesapalConfigured(): boolean {
  return getPesapalConfig() !== null
}

let tokenCache: { token: string; expiresAt: number } | null = null
let ipnCache: { id: string; url: string; at: number } | null = null

async function pesapalToken(cfg: PesapalConfig): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expiresAt - 60_000) return tokenCache.token
  const res = await fetch(`${cfg.baseUrl}/api/Auth/RequestToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ consumer_key: cfg.consumerKey, consumer_secret: cfg.consumerSecret }),
    signal: AbortSignal.timeout(30_000),
  })
  const data = (await res.json().catch(() => ({}))) as {
    token?: string
    expiryDate?: string
    error?: string
    error_description?: string
  }
  if (!res.ok || !data.token) {
    throw new Error(data.error_description || data.error || `Pesapal auth failed (${res.status})`)
  }
  const expiresAt = data.expiryDate ? new Date(data.expiryDate).getTime() : Date.now() + 5 * 60_000
  tokenCache = { token: data.token, expiresAt: Number.isNaN(expiresAt) ? Date.now() + 5 * 60_000 : expiresAt }
  return data.token
}

async function ensureIpnId(cfg: PesapalConfig, token: string): Promise<string> {
  if (ipnCache && ipnCache.url === cfg.ipnUrl && Date.now() - ipnCache.at < 6 * 3600_000) {
    return ipnCache.id
  }
  const res = await fetch(`${cfg.baseUrl}/api/URLSetup/RegisterIPN`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url: cfg.ipnUrl, ipn_notification_type: 'GET' }),
    signal: AbortSignal.timeout(30_000),
  })
  const data = (await res.json().catch(() => ({}))) as {
    ipn_id?: string
    error?: { message?: string } | string
    status?: string
  }
  if (!res.ok || !data.ipn_id) {
    const msg = typeof data.error === 'string' ? data.error : data.error?.message
    throw new Error(msg || `Pesapal IPN registration failed (${res.status})`)
  }
  ipnCache = { id: data.ipn_id, url: cfg.ipnUrl, at: Date.now() }
  return data.ipn_id
}

type OrderResponse = {
  order_tracking_id?: string
  merchant_reference?: string
  redirect_url?: string
  error?: { message?: string } | string
  status?: string
}

async function submitOrder(
  cfg: PesapalConfig,
  token: string,
  ipnId: string,
  input: {
    merchantReference: string
    callbackUrl: string
    email: string
    firstName: string
    lastName: string
  },
): Promise<{ orderTrackingId: string; redirectUrl: string }> {
  const res = await fetch(`${cfg.baseUrl}/api/Transactions/SubmitOrderRequest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      id: input.merchantReference,
      currency: PRO_CURRENCY,
      amount: PRO_AMOUNT,
      description: PRO_DESCRIPTION,
      callback_url: input.callbackUrl,
      notification_id: ipnId,
      billing_address: {
        email_address: input.email,
        phone_number: '',
        country_code: 'UG',
        first_name: input.firstName || 'Remotejowi',
        last_name: input.lastName || 'Member',
        line_1: '',
        line_2: '',
        city: '',
        state: '',
        postal_code: '',
        zip_code: '',
      },
    }),
    signal: AbortSignal.timeout(30_000),
  })
  const data = (await res.json().catch(() => ({}))) as OrderResponse
  if (!res.ok || !data.order_tracking_id || !data.redirect_url) {
    const msg = typeof data.error === 'string' ? data.error : data.error?.message
    throw new Error(msg || `Pesapal order failed (${res.status})`)
  }
  return { orderTrackingId: data.order_tracking_id, redirectUrl: data.redirect_url }
}

type StatusResponse = {
  payment_status_description?: string
  status_code?: number
  order_tracking_id?: string
  merchant_reference?: string
  amount?: number
  currency?: string
}

async function getTransactionStatus(cfg: PesapalConfig, token: string, orderTrackingId: string) {
  const res = await fetch(
    `${cfg.baseUrl}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(orderTrackingId)}`,
    {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    },
  )
  const data = (await res.json().catch(() => ({}))) as StatusResponse & {
    error?: { message?: string } | string
  }
  if (!res.ok) {
    const msg = typeof data.error === 'string' ? data.error : data.error?.message
    throw new Error(msg || `Pesapal status check failed (${res.status})`)
  }
  return data
}

export async function activatePro(userId: string, orderTrackingId: string | null) {
  const admin = getSupabaseAdminClient()
  const { data: sub } = await admin
    .from('subscriptions')
    .select('current_period_end, plan, status')
    .eq('user_id', userId)
    .maybeSingle()
  const now = Date.now()
  const existingEnd = sub?.current_period_end ? new Date(sub.current_period_end).getTime() : 0
  const base = existingEnd > now && sub?.plan === 'pro' && sub?.status === 'active' ? existingEnd : now
  const periodEnd = new Date(base + 30 * 24 * 3600_000).toISOString()
  const { error } = await admin.from('subscriptions').upsert(
    {
      user_id: userId,
      plan: 'pro',
      status: 'active',
      current_period_end: periodEnd,
      ...(orderTrackingId ? { pesapal_order_tracking_id: orderTrackingId } : {}),
    },
    { onConflict: 'user_id' },
  )
  if (error) throw new Error(`Could not activate subscription: ${error.message}`)
  return periodEnd
}

export async function createPesapalOrder(input: {
  userId: string
  email: string
  fullName: string
  origin: string
}): Promise<{ merchantReference: string; orderTrackingId: string; redirectUrl: string }> {
  const cfg = getPesapalConfig()
  if (!cfg) throw new Error('Pesapal is not configured on this deployment.')
  const token = await pesapalToken(cfg)
  const ipnId = await ensureIpnId(cfg, token)
  const merchantReference = `${input.userId.slice(0, 8)}-${Date.now()}`
  const parts = input.fullName.trim().split(/\s+/)
  const order = await submitOrder(cfg, token, ipnId, {
    merchantReference,
    callbackUrl: `${input.origin}/billing/callback`,
    email: input.email,
    firstName: parts[0] || 'Remotejowi',
    lastName: parts.slice(1).join(' ') || 'Member',
  })
  return { merchantReference, ...order }
}

/**
 * Verifies a Pesapal payment and, when completed, upgrades the owning user.
 * Used by both the browser callback and the server-to-server IPN.
 */
export async function fulfillPesapalOrder(input: {
  orderTrackingId: string
  merchantReference?: string | null
}): Promise<{ ok: boolean; completed: boolean; message: string; userId?: string }> {
  const cfg = getPesapalConfig()
  if (!cfg) return { ok: false, completed: false, message: 'Pesapal is not configured.' }
  const admin = getSupabaseAdminClient()
  const { data: order } = await admin
    .from('pesapal_orders')
    .select('user_id, merchant_reference, order_tracking_id, status')
    .eq('order_tracking_id', input.orderTrackingId)
    .maybeSingle()
  let userId = order?.user_id as string | undefined
  if (!userId && input.merchantReference) {
    const { data: byRef } = await admin
      .from('pesapal_orders')
      .select('user_id, merchant_reference, order_tracking_id, status')
      .eq('merchant_reference', input.merchantReference)
      .maybeSingle()
    userId = byRef?.user_id as string | undefined
  }
  if (!userId) return { ok: false, completed: false, message: 'Order not found.' }

  try {
    const token = await pesapalToken(cfg)
    const status = await getTransactionStatus(cfg, token, input.orderTrackingId)
    const paid = Number(status.status_code) === 1
    if (paid) {
      await activatePro(userId, input.orderTrackingId)
      await admin
        .from('pesapal_orders')
        .update({ status: 'completed', updated_at: new Date().toISOString() })
        .eq('order_tracking_id', input.orderTrackingId)
      return { ok: true, completed: true, message: 'Payment confirmed — Pro is active.', userId }
    }
    return {
      ok: true,
      completed: false,
      message: `Payment status: ${status.payment_status_description || 'pending'}.`,
      userId,
    }
  } catch (err: any) {
    console.error('fulfillPesapalOrder error:', err)
    return { ok: false, completed: false, message: err?.message || 'Could not verify payment.' }
  }
}
