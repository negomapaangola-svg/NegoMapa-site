'use client'

import { useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase-browser'

export function MfaChallenge() {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function verificar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!/^\\d{6}$/.test(code)) {
      setError('Introduza um código de seis dígitos.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const supabase = createBrowserSupabaseClient()
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors()
      if (listError) throw listError

      const factor = factors?.totp?.find((item) => item.status === 'verified')
      if (!factor) throw new Error('No verified TOTP factor')

      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: factor.id })
      if (challengeError) throw challengeError

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: factor.id,
        challengeId: challenge.id,
        code,
      })
      if (verifyError) throw verifyError

      const { data: admin, error: adminError } = await supabase.rpc('is_admin_role')
      if (adminError) throw adminError
      window.location.replace(admin === true ? '/admin' : '/')
    } catch {
      setError('Não foi possível validar o código. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-[65vh] max-w-lg items-center px-4 py-12">
      <form onSubmit={verificar} className="w-full space-y-5 rounded-xl border border-card-border bg-white p-6 shadow-sm dark:bg-neutral-800">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-300">Verificação de segurança</p>
          <h1 className="mt-2 text-2xl font-bold text-ink dark:text-cream">Confirme a sua identidade</h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">Introduza o código temporário da sua aplicação autenticadora para continuar.</p>
        </div>
        <label htmlFor="mfa-challenge-code" className="block text-sm font-medium text-ink dark:text-cream">Código de seis dígitos</label>
        <input id="mfa-challenge-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\\D/g, '').slice(0, 6))} className="w-full rounded-lg border border-card-border px-3 py-3 text-center text-2xl tracking-[0.5em] dark:bg-neutral-700 dark:text-cream" autoFocus />
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        <button type="submit" disabled={busy || code.length !== 6} className="min-h-11 w-full rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? 'A verificar…' : 'Verificar e continuar'}</button>
      </form>
    </main>
  )
}
