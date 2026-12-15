'use client'

import { useEffect, useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase-browser'

type Factor = { id: string; friendly_name?: string | null }

export function MfaChallenge() {
  const [factors, setFactors] = useState<Factor[]>([])
  const [factorId, setFactorId] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const supabase = createBrowserSupabaseClient()
    void supabase.auth.mfa.listFactors().then(({ data, error: listError }) => {
      if (!active) return
      if (listError) {
        setError('Não foi possível consultar os autenticadores desta conta.')
        setBusy(false)
        return
      }
      const verified = (data?.totp ?? []).filter((item) => item.status === 'verified')
      setFactors(verified)
      setFactorId(verified[0]?.id ?? '')
      if (verified.length === 0) setError('Esta conta não tem um autenticador verificado.')
      setBusy(false)
    }).catch(() => {
      if (active) {
        setError('Não foi possível consultar os autenticadores desta conta.')
        setBusy(false)
      }
    })
    return () => { active = false }
  }, [])

  async function verificar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!/^\d{6}$/.test(code) || !factorId) {
      setError('Escolha um autenticador e introduza o código de seis dígitos.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const supabase = createBrowserSupabaseClient()
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId })
      if (challengeError) throw challengeError

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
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
        {factors.length > 1 && (
          <div className="space-y-1">
            <label htmlFor="mfa-factor" className="block text-sm font-medium text-ink dark:text-cream">Autenticador</label>
            <select id="mfa-factor" value={factorId} onChange={(event) => setFactorId(event.target.value)} className="w-full rounded-lg border border-card-border px-3 py-2 dark:bg-neutral-700 dark:text-cream">
              {factors.map((item) => <option key={item.id} value={item.id}>{item.friendly_name || 'Aplicação autenticadora'}</option>)}
            </select>
          </div>
        )}
        <label htmlFor="mfa-challenge-code" className="block text-sm font-medium text-ink dark:text-cream">Código de seis dígitos</label>
        <input id="mfa-challenge-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="w-full rounded-lg border border-card-border px-3 py-3 text-center text-2xl tracking-[0.5em] dark:bg-neutral-700 dark:text-cream" autoFocus />
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        <button type="submit" disabled={busy || code.length !== 6 || !factorId} className="min-h-11 w-full rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? 'A verificar…' : 'Verificar e continuar'}</button>
      </form>
    </main>
  )
}
