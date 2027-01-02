'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { atualizarDadosEmpresa, type DadosEditaveisEmpresa } from '@/lib/actions/empresa-dados'

const campo = 'min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-base text-ink outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-cream'
const rotulo = 'block space-y-1.5 text-sm font-medium text-ink dark:text-cream'

export function EditarDadosEmpresaForm({ empresaId, dados }: { empresaId: string; dados: DadosEditaveisEmpresa }) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [mensagem, setMensagem] = React.useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)

  function guardar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const form = new FormData(evento.currentTarget)
    const valores = Object.fromEntries(form.entries())
    setMensagem(null)
    startTransition(async () => {
      const resultado = await atualizarDadosEmpresa(empresaId, valores)
      setMensagem({ tipo: resultado.ok ? 'ok' : 'erro', texto: resultado.message })
      if (resultado.ok) router.refresh()
    })
  }

  return (
    <form onSubmit={guardar} className="space-y-4" aria-label="Editar dados da empresa">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={rotulo}>Nome da empresa<input name="name" defaultValue={dados.name} required minLength={2} maxLength={120} className={campo} /></label>
        <label className={rotulo}>Setor<input name="sector" defaultValue={dados.sector ?? ''} required maxLength={80} className={campo} /></label>
        <label className={rotulo}>Província<input name="province" defaultValue={dados.province ?? ''} required maxLength={80} className={campo} /></label>
        <label className={rotulo}>Município<input name="city" defaultValue={dados.city ?? ''} required maxLength={80} className={campo} /></label>
        <label className={rotulo}>Email<input name="email" type="email" defaultValue={dados.email ?? ''} maxLength={120} autoComplete="email" className={campo} /></label>
        <label className={rotulo}>Telefone<input name="phone" type="tel" defaultValue={dados.phone ?? ''} maxLength={30} autoComplete="tel" className={campo} /></label>
        <label className={rotulo}>WhatsApp<input name="whatsapp" type="tel" defaultValue={dados.whatsapp ?? ''} maxLength={30} className={campo} /></label>
        <label className={rotulo}>Website<input name="website" type="url" defaultValue={dados.website ?? ''} maxLength={200} className={campo} /></label>
      </div>
      <label className={rotulo}>Descrição<textarea name="description" defaultValue={dados.description ?? ''} maxLength={2000} rows={4} className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base text-ink outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-cream" /></label>
      {mensagem && <p role={mensagem.tipo === 'erro' ? 'alert' : 'status'} className={mensagem.tipo === 'erro' ? 'rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200' : 'rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'}>{mensagem.texto}</p>}
      <Button type="submit" loading={pending} className="w-full sm:w-auto">Guardar dados da empresa</Button>
    </form>
  )
}
