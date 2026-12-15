'use client'

import { useEffect, useMemo, useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase-browser'

type Factor = { id: string; status: string; friendly_name?: string | null }

export function MfaTotpManager({ redirectAfter = '/configuracoes/conta-seguranca' }: { redirectAfter?: string }) {
  const [factors, setFactors] = useState<Factor[]>([])
  const [factor, setFactor] = useState<Factor | null>(null)
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  // Se a consulta do papel falhar, assumir o caso mais restritivo: não permitir
  // remover um factor verificado.
  const [isAdminAccount, setIsAdminAccount] = useState(true)

  const verifiedFactors = useMemo(
    () => factors.filter((item) => item.status === 'verified'),
    [factors],
  )
  const pendingFactors = useMemo(
    () => factors.filter((item) => item.status === 'unverified'),
    [factors],
  )

  useEffect(() => {
    let active = true
    const supabase = createBrowserSupabaseClient()

    void Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.rpc('is_admin_role'),
    ]).then(([factorResult, roleResult]) => {
      if (!active) return
      if (factorResult.error) {
        setError('Não foi possível consultar o estado da autenticação multifator.')
        setBusy(false)
        return
      }

      const allTotp = factorResult.data?.all?.filter((item) => item.factor_type === 'totp') ?? factorResult.data?.totp ?? []
      setFactors(allTotp)
      const pending = allTotp.find((item) => item.status === 'unverified')
      if (pending) setFactor(pending)

      if (!roleResult.error) setIsAdminAccount(roleResult.data === true)

      if (factorResult.data?.totp?.some((item) => item.status === 'verified')) {
        setMessage('A autenticação multifator está ativa. Pode registar um segundo autenticador como alternativa de acesso.')
      } else if (pending) {
        setMessage('Existe uma configuração por concluir. Se ainda não leu o QR code, pode remover o factor pendente e iniciar novamente.')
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
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const supabase = createBrowserSupabaseClient()
      const { data: listed, error: listError } = await supabase.auth.mfa.listFactors()
      if (listError) throw listError

      const allTotp = listed?.all?.filter((item) => item.factor_type === 'totp') ?? listed?.totp ?? []
      const pending = allTotp.find((item) => item.status === 'unverified')
      if (pending) {
        setFactors(allTotp)
        setFactor(pending)
        setMessage('Conclua ou remova a configuração pendente antes de adicionar outro autenticador.')
        return
      }

      const current = listed?.totp ?? []
      if (current.length >= 10) {
        setMessage('Esta conta já atingiu o limite de 10 autenticadores.')
        return
      }

      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: current.length === 0
          ? 'NegóMapa - Aplicação autenticadora'
          : `NegóMapa - Autenticador ${current.length + 1}`,
      })
      if (enrollError) throw enrollError

      const pendingFactor = { id: data.id, status: 'unverified', friendly_name: data.friendly_name }
      setFactor(pendingFactor)
      setFactors([...current, pendingFactor])
      setQrCode(data.totp.qr_code)
      setSecret(data.totp.secret)
      setMessage('Leia o QR code com a aplicação autenticadora e confirme com o código de seis dígitos.')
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

    setBusy(true)
    setError(null)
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

      setFactors((current) => current.map((item) =>
        item.id === factor.id ? { ...item, status: 'verified' } : item,
      ))
      setFactor(null)
      setQrCode(null)
      setSecret(null)
      setCode('')
      setMessage('Autenticador verificado com sucesso.')
      window.location.assign(redirectAfter)
    } catch {
      setError('O código não foi aceite. Confirme a hora do dispositivo e tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  async function remover(factorId: string) {
    const selected = factors.find((item) => item.id === factorId)
    if (!selected) return
    if (selected.status === 'verified' && isAdminAccount && verifiedFactors.length <= 1) {
      setError('A conta administrativa tem de manter pelo menos um autenticador verificado.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const supabase = createBrowserSupabaseClient()
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId })
      if (unenrollError) throw unenrollError
      if (selected.status === 'verified') {
        await supabase.auth.refreshSession()
      }

      const remaining = factors.filter((item) => item.id !== factorId)
      setFactors(remaining)
      if (factor?.id === factorId) setFactor(null)
      setQrCode(null)
      setSecret(null)
      setCode('')
      setMessage(selected.status === 'verified'
        ? 'Autenticador removido. A sessão foi actualizada.'
        : 'Configuração pendente removida. Já pode iniciar uma nova configuração.')
      if (selected.status === 'verified') window.location.assign(redirectAfter)
    } catch {
      setError('Não foi possível remover o autenticador. Verifique a sessão e tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-card-border bg-white p-5 dark:bg-neutral-800" aria-labelledby="mfa-title">
      <div>
        <h2 id="mfa-title" className="text-lg font-bold text-ink dark:text-cream">Autenticação multifator (MFA)</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">
          Use uma aplicação autenticadora TOTP. Para reduzir o risco de perda de acesso, mantenha um segundo autenticador verificado num dispositivo alternativo.
        </p>
      </div>

      {factors.length > 0 && (
        <ul className="space-y-2" aria-label="Autenticadores registados">
          {factors.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-card-border p-3 text-sm">
              <span className="text-ink dark:text-cream">
                {item.friendly_name || 'Aplicação autenticadora'}
                <span className="ml-2 text-neutral-500 dark:text-cream-text">
                  {item.status === 'verified' ? 'Verificado' : 'Pendente'}
                </span>
              </span>
              {(item.status === 'unverified' || !isAdminAccount || verifiedFactors.length > 1) && (
                <button
                  type="button"
                  onClick={() => remover(item.id)}
                  disabled={busy}
                  className="rounded-md border border-card-border px-3 py-1.5 text-xs font-semibold text-ink hover:border-red-500 hover:text-red-700 disabled:opacity-50 dark:text-cream"
                >
                  {item.status === 'verified' ? 'Remover' : 'Reiniciar configuração'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {qrCode && (
        <div className="space-y-2">
          <img src={qrCode} alt="QR code para configurar a autenticação multifator" className="h-48 w-48 rounded-lg border border-card-border bg-white p-2" />
          {secret && <p className="break-all text-sm"><strong>Chave de configuração:</strong> <code>{secret}</code></p>}
        </div>
      )}

      {factor?.status === 'unverified' && (
        <div className="space-y-2">
          <label htmlFor="mfa-code" className="block text-sm font-medium text-ink dark:text-cream">Código de verificação</label>
          <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="w-full rounded-lg border border-card-border px-3 py-2 text-lg tracking-[0.3em] dark:bg-neutral-700 dark:text-cream" />
          <button type="button" onClick={verificar} disabled={busy || code.length !== 6} className="min-h-10 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'A verificar…' : 'Verificar autenticador'}</button>
        </div>
      )}

      {!factor && factors.length < 10 && (
        <button type="button" onClick={iniciar} disabled={busy || pendingFactors.length > 0} className="min-h-10 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? 'A preparar…' : verifiedFactors.length > 0 ? 'Adicionar outro autenticador' : 'Configurar MFA'}
        </button>
      )}

      {message && <p role="status" className="text-sm text-green-700 dark:text-green-300">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    </section>
  )
}
