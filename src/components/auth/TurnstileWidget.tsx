"use client"

import * as React from 'react'

// Cloudflare Turnstile (verificação anti-bot). Sem NEXT_PUBLIC_TURNSTILE_SITE_KEY, o componente não renderiza nada.
// Cada token é de uso único: depois de um envio, o pai deve incrementar resetSignal para obter um novo.

type TurnstileApi = {
  render: (elemento: HTMLElement, opcoes: Record<string, unknown>) => string
  reset: (widgetId?: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export const TURNSTILE_ATIVO = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)

type Props = {
  onToken: (token: string | null) => void
  resetSignal?: number
}

export function TurnstileWidget({ onToken, resetSignal = 0 }: Props) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const elementoRef = React.useRef<HTMLDivElement>(null)
  const widgetIdRef = React.useRef<string | null>(null)
  const onTokenRef = React.useRef(onToken)

  React.useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  React.useEffect(() => {
    if (!siteKey) return
    let cancelado = false

    const montar = () => {
      if (cancelado || !elementoRef.current || !window.turnstile || widgetIdRef.current) return
      widgetIdRef.current = window.turnstile.render(elementoRef.current, {
        sitekey: siteKey,
        callback: (token: string) => onTokenRef.current(token),
        'expired-callback': () => onTokenRef.current(null),
        'error-callback': () => onTokenRef.current(null),
      })
    }

    if (window.turnstile) {
      montar()
    } else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`)
      if (!script) {
        script = document.createElement('script')
        script.src = SCRIPT_SRC
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      script.addEventListener('load', montar)
    }

    return () => {
      cancelado = true
    }
  }, [siteKey])

  React.useEffect(() => {
    if (resetSignal === 0) return
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current)
    }
    onTokenRef.current(null)
  }, [resetSignal])

  if (!siteKey) return null

  return <div ref={elementoRef} className="min-h-[65px]" />
}
