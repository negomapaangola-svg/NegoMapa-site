import 'server-only'

import { createClient } from '@supabase/supabase-js'

type RateLimitConfig = {
  scope: string
  identifier: string
  limit: number
  windowSeconds: number
  blockSeconds: number
}

export type RateLimitResult =
  | { status: 'allowed'; remaining: number; retryAfterSeconds: 0 }
  | { status: 'limited'; remaining: 0; retryAfterSeconds: number }
  | { status: 'unavailable'; remaining: 0; retryAfterSeconds: 60 }

type RpcResult = {
  allowed: boolean
  remaining: number
  retry_after_seconds: number
}

/**
 * Consome um limite no PostgreSQL através de uma função inacessível a anon/authenticated.
 * Só funciona no servidor e falha fechado se o segredo de serviço ou a RPC não estiverem disponíveis.
 */
export async function consumirLimite(config: RateLimitConfig): Promise<RateLimitResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const hashSecret = process.env.RATE_LIMIT_HMAC_SECRET
  if (!url || !serviceKey || !hashSecret || hashSecret.length < 32) {
    return { status: 'unavailable', remaining: 0, retryAfterSeconds: 60 }
  }

  try {
    const supabase = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data, error } = await supabase.rpc('consumir_limite_pedido', {
      p_scope: config.scope,
      p_identifier: config.identifier,
      p_hash_secret: hashSecret,
      p_limit: config.limit,
      p_window_seconds: config.windowSeconds,
      p_block_seconds: config.blockSeconds,
    })
    if (error || !data) {
      return { status: 'unavailable', remaining: 0, retryAfterSeconds: 60 }
    }

    const row = (Array.isArray(data) ? data[0] : data) as RpcResult | undefined
    if (!row || typeof row.allowed !== 'boolean') {
      return { status: 'unavailable', remaining: 0, retryAfterSeconds: 60 }
    }
    if (!row.allowed) {
      return {
        status: 'limited',
        remaining: 0,
        retryAfterSeconds: Math.max(1, Number(row.retry_after_seconds) || 60),
      }
    }
    return {
      status: 'allowed',
      remaining: Math.max(0, Number(row.remaining) || 0),
      retryAfterSeconds: 0,
    }
  } catch {
    return { status: 'unavailable', remaining: 0, retryAfterSeconds: 60 }
  }
}

/**
 * Vercel define x-real-ip no proxy de entrada. O fallback x-forwarded-for é
 * aceite para desenvolvimento/proxies confiáveis; nunca é persistido em claro.
 */
export function obterIdentificadorRede(requestHeaders: Headers): string {
  const realIp = requestHeaders.get('x-real-ip')?.trim()
  if (realIp) return realIp.slice(0, 255)

  const forwarded = requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwarded) return forwarded.slice(0, 255)

  return 'unknown'
}

export function respostaRateLimit(retryAfterSeconds: number, indisponivel = false): Response {
  const retry = Math.max(1, Math.min(86400, Math.floor(retryAfterSeconds)))
  return Response.json(
    { error: indisponivel ? 'Serviço temporariamente indisponível.' : 'Demasiados pedidos. Tente novamente mais tarde.' },
    {
      status: indisponivel ? 503 : 429,
      headers: {
        'Retry-After': String(retry),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  )
}

export async function limitarPorRede(
  requestHeaders: Headers,
  scope: string,
  limit: number,
  windowSeconds: number,
  blockSeconds = windowSeconds,
): Promise<RateLimitResult> {
  return consumirLimite({
    scope,
    identifier: obterIdentificadorRede(requestHeaders),
    limit,
    windowSeconds,
    blockSeconds,
  })
}
