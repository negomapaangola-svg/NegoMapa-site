'use client'

import { useState } from 'react'
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import { TurnstileWidget, TURNSTILE_ATIVO } from '@/components/auth/TurnstileWidget'

type Props = {
  status: string
  desativarAction: (formData: FormData) => Promise<void>
  eliminarAction: (formData: FormData) => Promise<void>
}

export function AcoesConta({ status, desativarAction, eliminarAction }: Props) {
  const [modal, setModal] = useState<'desativar' | 'eliminar' | null>(null)
  const [confirmacao, setConfirmacao] = useState('')
  const [palavraPasse, setPalavraPasse] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)

  if (status === 'deleted') return <p className="text-sm text-red-700">Esta conta foi eliminada.</p>
  if (status === 'deactivated' || status === 'pending_deletion') {
    return <p className="text-sm text-amber-700">A conta encontra-se desactivada ou com eliminação pendente. Contacte o suporte para assistência.</p>
  }

  return <>
    <div className="flex flex-wrap gap-3">
      <button type="button" onClick={() => setModal('desativar')} className="min-h-11 rounded-xl border border-amber-500 px-4 text-sm font-semibold text-amber-800">Desactivar conta</button>
      <button type="button" onClick={() => { setConfirmacao(''); setPalavraPasse(''); setCaptchaToken(null); setModal('eliminar') }} className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white">Eliminar conta</button>
    </div>
    {modal && <div role="presentation" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null) }}>
      <section role="dialog" aria-modal="true" aria-labelledby="confirmar-acao-conta" className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <h2 id="confirmar-acao-conta" className="text-lg font-semibold">{modal === 'desativar' ? 'Desactivar a conta?' : 'Eliminar a conta permanentemente?'}</h2>
        {modal === 'desativar' ? <>
          <p className="text-sm text-slate-600 dark:text-slate-300">A desactivação bloqueia temporariamente o acesso. Os dados da conta são mantidos e a conta poderá ser reactivada.</p>
          <form action={desativarAction} className="flex flex-wrap justify-end gap-2">
            <input type="hidden" name="confirmacao" value="DESACTIVAR" />
            <button type="button" onClick={() => setModal(null)} className="min-h-11 rounded-xl border px-4 text-sm">Cancelar</button>
            <FormSubmitButton pendingText="A desactivar…" className="min-h-11 rounded-xl bg-amber-700 px-4 text-sm font-semibold text-white">Confirmar desactivação</FormSubmitButton>
          </form>
        </> : <>
          <p className="text-sm text-slate-600 dark:text-slate-300">Esta operação é irreversível. O perfil, conteúdos, mensagens e restantes dados associados serão removidos. Os dados administrativos e a conta de administrador não são afectados.</p>
          <form action={eliminarAction} className="space-y-3">
            <label className="block space-y-1.5 text-sm font-medium">Escreva ELIMINAR para confirmar
              <input name="confirmacao" value={confirmacao} onChange={e => setConfirmacao(e.target.value)} required autoComplete="off" className="min-h-11 w-full rounded-xl border border-red-300 bg-white px-3 dark:bg-slate-950" />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">Palavra-passe actual
              <input name="palavra_passe" type="password" value={palavraPasse} onChange={e => setPalavraPasse(e.target.value)} required autoComplete="current-password" className="min-h-11 w-full rounded-xl border border-red-300 bg-white px-3 dark:bg-slate-950" />
            </label>
            <input type="hidden" name="captchaToken" value={captchaToken ?? ''} />
            <TurnstileWidget onToken={setCaptchaToken} />
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="min-h-11 rounded-xl border px-4 text-sm">Cancelar</button>
              <FormSubmitButton pendingText="A eliminar…" disabled={confirmacao !== 'ELIMINAR' || !palavraPasse || (TURNSTILE_ATIVO && !captchaToken)} className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white">Eliminar permanentemente</FormSubmitButton>
            </div>
          </form>
        </>}
      </section>
    </div>}
  </>
}
