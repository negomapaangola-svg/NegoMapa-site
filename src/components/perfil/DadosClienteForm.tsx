'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { actualizarPerfilPessoal } from '@/lib/actions/perfil-pessoal'

type Props = {
  nomeInicial: string
  telefoneInicial: string
  whatsappInicial: string
  avatarInicial: string
  onGuardado?: () => void
}

// Nome e telefone são obrigatórios no cadastro de cliente. WhatsApp e avatar
// são reenviados tal como estão, porque a ação os limpa quando chegam vazios.
export function DadosClienteForm({ nomeInicial, telefoneInicial, whatsappInicial, avatarInicial, onGuardado }: Props) {
  const [nome, setNome] = useState(nomeInicial)
  const [telefone, setTelefone] = useState(telefoneInicial)
  const [mensagem, setMensagem] = useState('')
  const [pendente, startTransition] = useTransition()

  function submeter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMensagem('')
    if (!nome.trim() || !telefone.trim()) {
      setMensagem('Indique o nome e o telefone.')
      return
    }
    startTransition(async () => {
      const resultado = await actualizarPerfilPessoal({ nome, telefone, whatsapp: whatsappInicial, avatar_url: avatarInicial })
      setMensagem(resultado.message)
      if (resultado.ok) onGuardado?.()
    })
  }

  return (
    <form onSubmit={submeter} className="space-y-4" aria-describedby="dados-cliente-mensagem">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm font-medium">Nome
          <input name="nome" value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={80} autoComplete="name" className="min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 dark:border-neutral-700 dark:bg-slate-950" />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">Telefone
          <input name="telefone" type="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} required maxLength={20} autoComplete="tel" className="min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 dark:border-neutral-700 dark:bg-slate-950" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pendente} disabled={pendente}>Guardar dados</Button>
        <p id="dados-cliente-mensagem" role="status" className="text-sm text-neutral-700 dark:text-cream-text">{mensagem}</p>
      </div>
    </form>
  )
}
