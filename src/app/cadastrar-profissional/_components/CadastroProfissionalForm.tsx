"use client"

import * as React from "react"
import Link from "next/link"
import { Card } from "@/components/ui/Card"
import { MultiStepForm, limparRascunho } from "@/components/forms/multi-step/MultiStepForm"
import { criarPerfilProfissional } from "@/lib/actions/profissional-painel"
import {
  buildEtapasProfissional,
  dadosVazios,
  type CategoriaOpcao,
  type DadosProfissional,
} from "./etapas"

export function CadastroProfissionalForm({ categorias, userId }: { categorias: ReadonlyArray<CategoriaOpcao>; userId: string }) {
  // O rascunho fica ligado ao utilizador: outra conta no mesmo separador não o vê.
  const chaveRascunho = `cadastro-profissional:${userId}`
  const [enviado, setEnviado] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)
  const [submitting, startTransition] = React.useTransition()
  const etapas = React.useMemo(() => buildEtapasProfissional(categorias), [categorias])

  if (enviado) {
    return (
      <Card padding="lg" className="sucesso-enter w-full max-w-2xl mx-auto">
        <h2 className="font-heading text-2xl font-bold text-neutral-900 dark:text-neutral-50">
          Cadastro enviado
        </h2>
        <p className="mt-3 text-neutral-600 dark:text-cream-text">
          O seu cadastro foi gravado e enviado para aprovação. A sua conta continua como cliente até a equipa NegóMapa aprovar o perfil profissional.
        </p>
        <ol aria-label="Estado do cadastro" className="mt-6 space-y-3">
          {[
            { rotulo: "Enviado", detalhe: "Recebemos os seus dados.", estado: "feito" },
            { rotulo: "Em análise", detalhe: "A equipa NegóMapa revê o seu perfil.", estado: "atual" },
            { rotulo: "Aprovado", detalhe: "O seu perfil fica público e passa a receber pedidos.", estado: "pendente" },
          ].map((passo) => (
            <li key={passo.rotulo} className="flex items-start gap-3" aria-current={passo.estado === "atual" ? "step" : undefined}>
              <span
                aria-hidden="true"
                className={
                  passo.estado === "feito"
                    ? "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-700 text-sm font-bold text-white"
                    : passo.estado === "atual"
                      ? "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-orange-700 text-xs font-bold text-orange-700 dark:border-orange-300 dark:text-orange-300"
                      : "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-neutral-300 text-xs text-neutral-500 dark:border-neutral-600"
                }
              >
                {passo.estado === "feito" ? "✓" : passo.estado === "atual" ? "•" : ""}
              </span>
              <span>
                <span className="block font-semibold text-neutral-900 dark:text-neutral-50">
                  {passo.rotulo}
                  <span className="sr-only">{passo.estado === "feito" ? " (concluído)" : passo.estado === "atual" ? " (em curso)" : " (por fazer)"}</span>
                </span>
                <span className="block text-sm text-neutral-600 dark:text-cream-text">{passo.detalhe}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-neutral-600 dark:text-cream-text">
         X
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/perfil"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-orange-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-orange-800"
          >
            Completar perfil
          </Link>
          <Link
            href="/profissionais"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-card-border px-5 text-sm font-semibold text-neutral-900 transition-colors hover:border-orange-500 dark:text-cream"
          >
            Ver profissionais
          </Link>
        </div>
      </Card>
    )
  }

  return (
    <>
      <h1 className="mb-6 font-heading text-3xl font-bold text-neutral-900 dark:text-neutral-50">
        Cadastro de Profissional
      </h1>
      {erro && <p role="alert" className="mb-4 rounded-[4px] border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300">{erro}</p>}
      <MultiStepForm<DadosProfissional>
        steps={etapas}
        initialData={dadosVazios}
        draftKey={chaveRascunho}
        submitting={submitting}
        onSubmit={(data) => {
          setErro(null)
          startTransition(async () => {
            const resultado = await criarPerfilProfissional({
              nome: data.nome,
              provincia: data.provincia,
              municipio: data.municipio,
              bairro: data.bairro,
              latitudeAproximada: data.latitudeAproximada,
              longitudeAproximada: data.longitudeAproximada,
              categoriaId: data.categoriaId,
              especialidades: data.especialidades,
              descricao: data.descricao,
              experiencia: data.experiencia,
              precoFaixa: data.precoFaixa,
              disponibilidade: data.disponibilidade,
              telefone: data.telefone,
              whatsapp: data.mesmoNumeroWhatsapp ? data.telefone : data.whatsapp,
            })
            if (resultado.success) {
              limparRascunho(chaveRascunho)
              setEnviado(true)
            }
            else setErro(resultado.error ?? "Não foi possível guardar o cadastro. Tente novamente.")
          })
        }}
        submitLabel="Enviar para aprovação"
      />
    </>
  )
}
