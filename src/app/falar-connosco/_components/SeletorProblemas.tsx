'use client'

import { useState } from 'react'
import { linkWhatsAppAdmin } from '@/lib/contacto-admin'

export const PROBLEMAS_POSSIVEIS = [
  'Não consigo criar conta ou entrar',
  'Problema com o meu perfil',
  'Problema ao cadastrar empresa ou serviço',
  'Problema ao publicar vaga',
  'Problema com uma candidatura ou mensagem',
  'Erro ou página que não abre',
  'Denúncia de conteúdo',
  'Outro',
] as const

const SAUDACAO = 'Olá! Vim através do NegóMapa e gostaria de falar com a equipa.'

export function SeletorProblemas() {
  const [selecionados, setSelecionados] = useState<string[]>([])

  function alternar(problema: string, marcado: boolean) {
    setSelecionados((atuais) =>
      marcado ? [...atuais, problema] : atuais.filter((p) => p !== problema),
    )
  }

  const mensagem =
    selecionados.length > 0
      ? `${SAUDACAO}\n\nProblema(s):\n${selecionados.map((p) => `- ${p}`).join('\n')}`
      : SAUDACAO

  return (
    <div className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium text-ink dark:text-cream">
          Tem algum destes problemas? <span className="text-neutral-500 dark:text-cream-text/70">(opcional)</span>
        </legend>
        {PROBLEMAS_POSSIVEIS.map((problema) => {
          const marcado = selecionados.includes(problema)
          return (
            <label
              key={problema}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${
                marcado
                  ? 'border-orange-500 bg-orange-50 dark:bg-neutral-800'
                  : 'border-card-border hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              <input
                type="checkbox"
                checked={marcado}
                onChange={(e) => alternar(problema, e.target.checked)}
                className="h-5 w-5 shrink-0 accent-orange-500"
              />
              <span className="text-sm font-medium text-ink dark:text-cream">{problema}</span>
            </label>
          )
        })}
      </fieldset>

      <a
        href={linkWhatsAppAdmin(mensagem)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-3 text-base font-semibold text-white transition-all duration-200 ease-out hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 active:scale-[0.97] dark:focus-visible:ring-offset-neutral-950"
      >
        {selecionados.length > 0 ? 'Enviar no WhatsApp' : 'Abrir conversa no WhatsApp'}
      </a>
    </div>
  )
}
