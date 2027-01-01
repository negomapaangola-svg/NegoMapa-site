"use client"

import * as React from "react"
import type { User } from "@supabase/supabase-js"
import Link from "next/link"
import { createBrowserSupabaseClient } from "@/lib/supabase-browser"
import { MainLayout } from "@/components/layout/MainLayout"
import { MultiStepForm, limparRascunho } from "@/components/forms/multi-step/MultiStepForm"
import { buildEtapas, dadosVazios, type CategoriaOpcao, type DadosEmpresa } from "./_components/etapas"
import { criarEmpresaPendente, verificarPodeCriarEmpresa } from "@/lib/actions/conversao-conta"
import { mensagemErroSupabase } from "@/lib/erros-supabase"

// Limites e tipos dos ficheiros (alinhados com src/lib/actions/upload.ts)
const LOGOTIPO = {
  nome: "O logótipo",
  tipos: ["image/png", "image/jpeg", "image/webp"],
  maxBytes: 2 * 1024 * 1024,
}
const COMPROVATIVO = {
  nome: "O comprovativo",
  tipos: ["application/pdf", "image/png", "image/jpeg"],
  maxBytes: 10 * 1024 * 1024,
}

function validarFicheiro(file: File, regra: typeof LOGOTIPO): string | null {
  if (!regra.tipos.includes(file.type)) {
    return `${regra.nome} tem um tipo de ficheiro não permitido.`
  }
  if (file.size > regra.maxBytes) {
    return `${regra.nome} excede ${regra.maxBytes / (1024 * 1024)} MB.`
  }
  return null
}

function extensaoDe(file: File): string {
  const partes = file.name.split(".")
  return partes.length > 1 ? partes.pop()!.toLowerCase().replace(/[^a-z0-9]/g, "") : "bin"
}

export default function CadastrarEmpresaPage() {
  const [loading, setLoading] = React.useState(true)
  const [user, setUser] = React.useState<User | null>(null)
  const [existingCompany, setExistingCompany] = React.useState<{ id: string; name: string; slug: string; is_approved: boolean | null } | null>(null)
  const [acessoBloqueado, setAcessoBloqueado] = React.useState<string | null>(null)
  const [categorias, setCategorias] = React.useState<CategoriaOpcao[]>([])
  const [submitting, setSubmitting] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [submitted, setSubmitted] = React.useState(false)

  // Uma candidatura empresarial usa uma identidade sem tipo de conta.
  const prepararContaCandidatura = async (currentUser: User): Promise<boolean> => {
    const permissao = await verificarPodeCriarEmpresa()
    if (!permissao.success) {
      setAcessoBloqueado(permissao.error ?? "Esta conta não pode criar uma empresa.")
      return false
    }

    const { data: cats } = await createBrowserSupabaseClient()
      .from("categorias")
      .select("id, nome")
      .eq("ativo", true)
      .order("nome")
    setCategorias((cats as CategoriaOpcao[]) ?? [])
    setUser(currentUser)
    return true
  }

  React.useEffect(() => {
    async function fetchUser() {
      const supabase = createBrowserSupabaseClient()
      const { data } = await supabase.auth.getUser()
      const current = data.user ?? null
      setUser(current)
      if (current) {
        // Evita duplicados: se já existe empresa para este utilizador, não mostra o formulário.
        const { data: empresa } = await supabase
          .from("companies")
          .select("id, name, slug, is_approved")
          .eq("user_id", current.id)
          .maybeSingle()
        setExistingCompany(empresa ?? null)

        if (empresa) {
          setUser(current)
        } else {
          await prepararContaCandidatura(current)
        }
      } else {
        window.location.replace("/registar?tipo=empresa")
        return
      }
      setLoading(false)
    }
    fetchUser()
  }, [])

  const handleSubmit = async (d: DadosEmpresa) => {
    setSubmitError(null)
    if (!user) {
      setSubmitError('Inicie sessão para concluir o registo da empresa.')
      return
    }

    if (d.logotipo) {
      const erro = validarFicheiro(d.logotipo, LOGOTIPO)
      if (erro) return setSubmitError(erro)
    }
    if (d.legalizada === "sim" && d.comprovativo) {
      const erro = validarFicheiro(d.comprovativo, COMPROVATIVO)
      if (erro) return setSubmitError(erro)
    }

    setSubmitting(true)
    const supabase = createBrowserSupabaseClient()
    let logoPath: string | null = null
    let docPath: string | null = null
    let empresaCriada = false

    const limparUploadsOrfaos = async () => {
      try {
        const resultados = await Promise.all([
          ...(logoPath ? [supabase.storage.from("empresas-logos").remove([logoPath])] : []),
          ...(docPath ? [supabase.storage.from("documentos-privados").remove([docPath])] : []),
        ])
        if (resultados.some((resultado) => resultado.error)) {
          console.error("Não foi possível remover todos os uploads órfãos do cadastro empresarial.")
        }
      } catch {
        console.error("Ocorreu um erro ao limpar uploads órfãos do cadastro empresarial.")
      }
    }

    try {
      // Pré-validação no servidor antes de qualquer upload; a criação volta a validar.
      const elegibilidade = await verificarPodeCriarEmpresa()
      if (!elegibilidade.success) {
        setSubmitError(elegibilidade.error ?? "Esta conta não pode criar uma empresa.")
        return
      }
      const slug = d.nome.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 180) || 'empresa'

      if (d.logotipo) {
        const path = `${user.id}/logotipo-${Date.now()}.${extensaoDe(d.logotipo)}`
        logoPath = path
        const { error: upErr } = await supabase.storage
          .from("empresas-logos")
          .upload(path, d.logotipo, { contentType: d.logotipo.type, upsert: false })
        if (upErr) {
          await limparUploadsOrfaos()
          logoPath = null
          setSubmitError(`Não foi possível enviar o logótipo: ${mensagemErroSupabase(upErr, 'erro no envio do ficheiro')}. Os seus dados foram mantidos.`)
          return
        }
      }

      const legalizada = d.legalizada === "sim"
      if (legalizada && d.comprovativo) {
        const path = `${user.id}/legalizacao-${Date.now()}.${extensaoDe(d.comprovativo)}`
        docPath = path
        const { error: upErr } = await supabase.storage
          .from("documentos-privados")
          .upload(path, d.comprovativo, { contentType: d.comprovativo.type, upsert: false })
        if (upErr) {
          await limparUploadsOrfaos()
          logoPath = null
          docPath = null
          setSubmitError(`Não foi possível enviar o comprovativo: ${mensagemErroSupabase(upErr, 'erro no envio do ficheiro')}. Os seus dados foram mantidos.`)
          return
        }
      }

      const resultado = await criarEmpresaPendente({
        nome: d.nome,
        slug,
        setor: d.setor,
        provincia: d.provincia,
        municipio: d.municipio,
        bairro: d.bairro || null,
        latitudeAproximada: d.latitudeAproximada,
        longitudeAproximada: d.longitudeAproximada,
        descricao: d.descricao || null,
        telefone: d.telefone,
        whatsapp: d.mesmoNumeroWhatsapp ? d.telefone : d.whatsapp,
        email: d.email,
        website: d.website || null,
        logoPath,
        nif: legalizada ? d.nif : null,
        legalizada,
        documentoPath: docPath,
        categorias: d.categorias,
        faixaPreco: d.faixaPreco ? Number(d.faixaPreco) : null,
        tipoDocumento: legalizada ? (d.tipoDocumento || null) : null,
        estadoLegalizacao:
          d.legalizada === "ainda_nao"
            ? "ainda_nao"
            : d.legalizada === "sim"
              ? "sim"
              : "nao",
      })
      if (!resultado.success) {
        await limparUploadsOrfaos()
        logoPath = null
        docPath = null
        setSubmitError(resultado.error ?? "Não foi possível registar a empresa. Tente novamente.")
        return
      }
      empresaCriada = true
      limparRascunho(`cadastro-empresa-${user.id}`)
      setSubmitted(true)
    } catch {
      if (!empresaCriada) await limparUploadsOrfaos()
      console.error("Erro inesperado ao concluir o cadastro empresarial.")
      setSubmitError("Não foi possível concluir o cadastro. Os dados do formulário foram mantidos; tente novamente.")
    } finally {
      setSubmitting(false)
    }
  }

  const draftKey = user ? `cadastro-empresa-${user.id}` : "cadastro-empresa-indisponivel"

  if (loading) {
    return (
      <MainLayout>
        <div className="min-h-screen px-2 py-4 sm:px-4 bg-white dark:bg-navy-dark">
          <p className="text-center text-neutral-600 dark:text-cream-text">A carregar...</p>
        </div>
      </MainLayout>
    )
  }

  if (acessoBloqueado) {
    return <MainLayout><section className="min-h-[60vh] px-2 py-4 sm:px-4"><div className="w-full rounded-lg border border-neutral-200 bg-white p-4 text-center dark:border-neutral-800 dark:bg-neutral-900"><h1 className="text-xl font-semibold text-ink dark:text-cream">Cadastro indisponível</h1><p role="alert" className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">{acessoBloqueado}</p><Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-orange-700 underline dark:text-orange-300">Voltar ao início</Link></div></section></MainLayout>
  }

  // Já existe empresa para esta conta: não mostra formulário (evita duplicados)
  if (existingCompany) {
    return (
      <MainLayout>
        <div className="min-h-screen px-2 py-4 sm:px-4 sm:py-6 bg-white dark:bg-navy-dark">
          <div className="w-full space-y-4 bg-white dark:bg-navy-dark">
            <h1 className="text-2xl font-semibold text-ink dark:text-cream text-center">Empresa já registada</h1>
            <p className="text-neutral-600 dark:text-cream-text">
              A empresa <strong>{existingCompany.name}</strong> já está registada na sua conta.
            </p>
            {existingCompany.is_approved ? (
              <p className="text-neutral-600 dark:text-cream-text">
                Está aprovada.{" "}
                <a href={`/empresa/${existingCompany.slug}`} className="text-orange-700 dark:text-orange-400 hover:underline">Ver página da empresa</a>
              </p>
            ) : (
              <>
                <p className="text-neutral-600 dark:text-cream-text">Aguarda aprovação pela equipa NegóMapa.</p>
                <Link href="/estado-candidatura" className="text-sm font-medium text-orange-700 hover:underline dark:text-orange-400">Consultar estado da candidatura</Link>
              </>
            )}
          </div>
        </div>
      </MainLayout>
    )
  }

  // Envio concluído: aguarda aprovação
  if (submitted) {
    return (
      <MainLayout>
        <div className="min-h-screen px-2 py-4 sm:px-4 sm:py-6 bg-white dark:bg-navy-dark">
          <div className="w-full space-y-4 bg-white dark:bg-navy-dark">
            <h1 className="text-2xl font-semibold text-ink dark:text-cream text-center">Registo enviado</h1>
            <p className="text-neutral-600 dark:text-cream-text">
              A candidatura foi recebida. Ainda não existe uma conta empresarial activa; a conta só será criada após aprovação pela equipa NegóMapa.
            </p>
            <p className="text-center">
              <Link href="/estado-candidatura" className="font-medium text-orange-700 dark:text-orange-400 hover:underline">Consultar estado da candidatura</Link>
            </p>
          </div>
        </div>
      </MainLayout>
    )
  }

  const etapas = buildEtapas(categorias)

  return (
    <MainLayout>
      <div className="min-h-screen px-2 py-4 sm:px-4 sm:py-6 bg-white dark:bg-navy-dark">
        <div className="w-full space-y-4">
          <h1 className="text-xl font-semibold text-ink dark:text-cream text-center">
            Cadastro de Empresa
          </h1>

          {submitError && (
            <div role="alert" className="p-3 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 rounded-lg text-sm">
              {submitError}
            </div>
          )}

          <MultiStepForm<DadosEmpresa>
            steps={etapas}
            initialData={{ ...dadosVazios, email: user?.email ?? "" }}
            draftKey={draftKey}
            onSubmit={handleSubmit}
            submitLabel="Enviar para aprovação"
            submitting={submitting}
          />
        </div>
      </div>
    </MainLayout>
  )
}
