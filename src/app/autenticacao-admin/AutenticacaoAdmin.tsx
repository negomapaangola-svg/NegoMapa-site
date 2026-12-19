'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { createBrowserSupabaseClient } from '@/lib/supabase-browser'

type Props = { temFator: boolean }

export function AutenticacaoAdmin({ temFator }: Props) {
  const router = useRouter()
  const [fatorId, setFatorId] = React.useState<string | null>(null)
  const [qrCode, setQrCode] = React.useState<string | null>(null)
  const [segredo, setSegredo] = React.useState<string | null>(null)
  const [codigo, setCodigo] = React.useState('')
  const [erro, setErro] = React.useState<string | null>(null)
  const [aCarregar, setACarregar] = React.useState(false)

  const inscrito = temFator ? 'verificar' : 'inscrever'

  async function iniciarInscricao() {
    setErro(null)
    setACarregar(true)
    try {
      const supabase = createBrowserSupabaseClient()

      // Remove inscrições incompletas de tentativas anteriores.
      const { data: lista } = await supabase.auth.mfa.listFactors()
      for (const f of lista?.all ?? []) {
        if (f.factor_type === 'totp' && f.status === 'unverified') {
          await supabase.auth.mfa.unenroll({ factorId: f.id })
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'NegóMapa administração',
      })
      if (error || !data) {
        setErro('Não foi possível iniciar a configuração. Recarregue a página e tente novamente.')
        return
      }
      setFatorId(data.id)
      setQrCode(data.totp.qr_code)
      setSegredo(data.totp.secret)
    } finally {
      setACarregar(false)
    }
  }

  async function verificar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro(null)
    const limpo = codigo.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(limpo)) {
      setErro('Introduza o código de 6 dígitos da aplicação de autenticação.')
      return
    }
    setACarregar(true)
    try {
      const supabase = createBrowserSupabaseClient()

      let id = fatorId
      if (!id) {
        const { data: lista } = await supabase.auth.mfa.listFactors()
        id = lista?.totp?.[0]?.id ?? null
      }
      if (!id) {
        setErro('Não existe um método de verificação configurado. Recarregue a página.')
        return
      }

      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: limpo })
      if (error) {
        setErro('Código incorrecto ou expirado. Confirme a hora do telemóvel e tente o código seguinte.')
        return
      }

      router.replace('/admin')
      router.refresh()
    } finally {
      setACarregar(false)
    }
  }

  return (
    <div className="min-h-[70vh] bg-slate-50 px-4 py-10 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6">
      <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-semibold">Verificação em dois passos</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          A área de administração exige um código de uma aplicação de autenticação (Google Authenticator, Microsoft Authenticator ou similar).
        </p>

        {inscrito === 'inscrever' && !qrCode && (
          <div className="mt-6 space-y-4">
            <p className="text-sm">
              Esta conta ainda não tem a verificação configurada. Inicie a configuração e leia o código QR com a aplicação.
            </p>
            <Button type="button" onClick={iniciarInscricao} loading={aCarregar} disabled={aCarregar}>
              Configurar verificação
            </Button>
          </div>
        )}

        {inscrito === 'inscrever' && qrCode && (
          <div className="mt-6 space-y-4">
            <p className="text-sm">1. Leia este código QR com a aplicação de autenticação.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrCode} alt="Código QR para configurar a aplicação de autenticação" width={192} height={192} className="mx-auto rounded-lg bg-white p-2" />
            {segredo && (
              <p className="text-sm">
                Se não conseguir ler o QR, introduza manualmente esta chave:{' '}
                <code className="break-all rounded-lg bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">{segredo}</code>
              </p>
            )}
            <p className="text-sm">2. Introduza o código de 6 dígitos que a aplicação mostra.</p>
          </div>
        )}

        {(inscrito === 'verificar' || qrCode) && (
          <form onSubmit={verificar} className="mt-4 space-y-4" noValidate>
            <div>
              <label htmlFor="codigo-mfa" className="block text-sm font-medium">Código de 6 dígitos</label>
              <input
                id="codigo-mfa"
                name="codigo"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={codigo}
                onChange={e => setCodigo(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-lg tracking-widest dark:border-slate-700 dark:bg-slate-950"
                aria-describedby={erro ? 'codigo-mfa-erro' : undefined}
                aria-invalid={erro ? true : undefined}
                autoFocus
              />
            </div>
            {erro && (
              <p id="codigo-mfa-erro" role="alert" className="text-sm text-red-700 dark:text-red-400">{erro}</p>
            )}
            <Button type="submit" loading={aCarregar} disabled={aCarregar} className="w-full">
              Confirmar e entrar na administração
            </Button>
          </form>
        )}

        {erro && inscrito === 'inscrever' && !qrCode && (
          <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-400">{erro}</p>
        )}
      </div>
    </div>
  )
}
