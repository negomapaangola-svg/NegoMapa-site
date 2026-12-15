'use client'

import { useEffect, useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase-browser'

type Factor = { id: string; status: string; friendly_name?: string | null }

export function MfaTotpManager({ redirectAfter = '/configuracoes/conta-seguranca' }: { redirectAfter?: string }) {
  const [factor, setFactor] = useState<Factor | null>(null)
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const supabase = createBrowserSupabaseClient()
    void supabase.auth.mfa.listFactors().then(({ data, error: listError }) => {
      if (!active) return
      if (listError) {
        setError('Não foi possível consultar o estado da autenticação multifator.')
        setBusy(false)
        return
      }
      const existing = data?.totp?.find((item) => item.status === 'verified')
        ?? data?.totp?.find((item) => item.status === 'unverified')
      if (existing) {
        setFactor(existing)
        setMessage(existing.status === 'verified'
          ? 'A autenticação multifator está ativa nesta conta.'
          : 'Existe uma configuração MFA por concluir. Introduza o código da aplicação autenticadora.')
      }
      setBusy(false)
    }).catch(() => {
      if (active) {
        setError('Não foi possível consultar o estado da autenticação multifator.')
        setBusy(false)
      }
    })
    return () => { active = false }
  }, [])

  async function iniciar() {
    setBusy(true); setError(null); setMessage(null)
    try {
      const supabase = createBrowserSupabaseClient()
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors()
      if (listError) throw listError
      const verified = factors?.totp?.find((item) => item.status === 'verified')
      if (verified) {
        setFactor(verified)
        setMessage('A autenticação por aplicação autenticadora já está ativa nesta conta.')
        return
      }
      const pending = factors?.totp?.find((item) => item.status === 'unverified')
      if (pending) {
        setFactor(pending)
        setMessage('Se já leu o QR code anteriormente, introduza o código da aplicação autenticadora para concluir a configuração.')
        return
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'NegóMapa - Aplicação autenticadora',
      })
      if (enrollError) throw enrollError
      setFactor({ id: data.id, status: 'unverified' })
      setQrCode(data.totp.qr_code)
      setSecret(data.totp.secret)
      setMessage('Leia o QR code com uma aplicação autenticadora e introduza o código de seis dígitos.')
    } catch {
      setError('Não foi possível iniciar a configuração de MFA. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  async function verificar() {
    if (!factor || !/^\d{6}$/.test(code)) {
      setError('Introduza um código válido de seis dígitos.')
      return
    }
    setBusy(true); setError(null)
    try {
      const supabase = createBrowserSupabaseClient()
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: factor.id })
      if (challengeError) throw challengeError
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: factor.id,
        challengeId: challenge.id,
        code,
      })
      if (verifyError) throw verifyError
      setMessage('MFA ativada e verificada com sucesso.')
      setQrCode(null); setSecret(null); setCode('')
      window.location.assign(redirectAfter)
    } catch {
      setError('O código não foi aceite. Confirme a hora do dispositivo e tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-card-border bg-white p-5 dark:bg-neutral-800" aria-labelledby="mfa-title">
      <div>
        <h2 id="mfa-title" className="text-lg font-bold text-ink dark:text-cream">Autenticação multifator (MFA)</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">
          Adicione um segundo passo de verificação com uma aplicação autenticadora compatível com códigos TOTP.
        </p>
      </div>
      {qrCode && <div className="space-y-2">
        <img src={qrCode} alt="QR code para configurar a autenticação multifator" className="h-48 w-48 rounded-lg border border-card-border bg-white p-2" />
        {secret && <p className="break-all text-sm"><strong>Chave de configuração:</strong> <code>{secret}</code></p>}
      </div>}
      {factor?.status === 'unverified' && <div className="space-y-2">
        <label htmlFor="mfa-code" className="block text-sm font-medium text-ink dark:text-cream">Código de verificação</label>
        <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="w-full rounded-lg border border-card-border px-3 py-2 text-lg tracking-[0.3em] dark:bg-neutral-700 dark:text-cream" />
        <button type="button" onClick={verificar} disabled={busy || code.length !== 6} className="min-h-10 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'A verificar…' : 'Verificar e ativar MFA'}</button>
      </div>}
      {!factor && <button type="button" onClick={iniciar} disabled={busy} className="min-h-10 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'A preparar…' : 'Configurar MFA'}</button>}
      {message && <p role="status" className="text-sm text-green-700 dark:text-green-300">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    </section>
  )
}
