"use client"

import * as React from 'react'
import { TurnstileWidget, TURNSTILE_ATIVO } from '@/components/auth/TurnstileWidget'
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'

type Props = { action: (form: FormData) => Promise<void> }

// A reautenticação chama signInWithPassword, que exige o token do captcha quando está activo.
export function FormularioPalavraPasse({ action }: Props) {
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null)
  const [semCaptcha, setSemCaptcha] = React.useState(false)

  return <form
    action={action}
    onSubmit={(evento) => {
      if (TURNSTILE_ATIVO && !captchaToken) {
        evento.preventDefault()
        setSemCaptcha(true)
        return
      }
      setSemCaptcha(false)
    }}
    className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
  >
    <label className="block space-y-1.5 text-sm font-medium">Palavra-passe actual<input name="current_password" type="password" autoComplete="current-password" required className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
    <label className="block space-y-1.5 text-sm font-medium">Nova palavra-passe<input name="password" type="password" autoComplete="new-password" required minLength={10} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
    <label className="block space-y-1.5 text-sm font-medium">Confirmar palavra-passe<input name="confirmation" type="password" autoComplete="new-password" required minLength={10} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
    <input type="hidden" name="captchaToken" value={captchaToken ?? ''} />
    <TurnstileWidget onToken={setCaptchaToken} />
    {semCaptcha && <p role="alert" className="text-sm text-red-800 dark:text-red-300">Confirme a verificação de segurança antes de actualizar a palavra-passe.</p>}
    <FormSubmitButton pendingText="A actualizar…" className="inline-flex min-h-11 items-center rounded-xl bg-orange-700 px-4 text-sm font-semibold text-white">Actualizar palavra-passe</FormSubmitButton>
  </form>
}
