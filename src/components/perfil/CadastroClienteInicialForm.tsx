'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { finalizarCadastroClienteInicial } from '@/lib/actions/perfil-pessoal'

export function CadastroClienteInicialForm({ nomeInicial = '', moradaInicial = '', telefoneInicial = '' }: {
  nomeInicial?: string
  moradaInicial?: string
  telefoneInicial?: string
}) {
  const [nome,setNome]=useState(nomeInicial)
  const [morada,setMorada]=useState(moradaInicial)
  const [telefone,setTelefone]=useState(telefoneInicial)
  const [erro,setErro]=useState('')
  const [pending,startTransition]=useTransition()
  const router=useRouter()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro('')
    startTransition(async()=>{
      const result=await finalizarCadastroClienteInicial({nome,morada,telefone})
      if(!result.ok){setErro(result.message);return}
      router.replace('/conta')
      router.refresh()
    })
  }

  const input='min-h-11 w-full rounded-lg border border-card-border bg-white px-3 text-base text-ink focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-900 dark:text-cream'
  return <form onSubmit={submit} className="space-y-4 rounded-lg border border-card-border bg-white p-6 dark:bg-neutral-800">
    <label className="block space-y-2 text-sm font-medium text-ink dark:text-cream">Nome completo
      <input value={nome} onChange={e=>setNome(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" className={input}/>
    </label>
    <label className="block space-y-2 text-sm font-medium text-ink dark:text-cream">Morada
      <input value={morada} onChange={e=>setMorada(e.target.value)} required minLength={5} maxLength={240} autoComplete="street-address" className={input}/>
    </label>
    <label className="block space-y-2 text-sm font-medium text-ink dark:text-cream">Telefone
      <input type="tel" value={telefone} onChange={e=>setTelefone(e.target.value)} required minLength={7} maxLength={20} autoComplete="tel" className={input}/>
    </label>
    {erro&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{erro}</p>}
    <Button type="submit" fullWidth loading={pending} disabled={pending}>Concluir cadastro de cliente</Button>
  </form>
}
