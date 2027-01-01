"use client"

import { SENHA_MAXIMA, SENHA_MINIMA } from '@/lib/senha'

import * as React from "react"
import type { User } from "@supabase/supabase-js"
import Link from "next/link"
import { createBrowserSupabaseClient } from "@/lib/supabase-browser"
import { Button } from "@/components/ui/Button"
import { MainLayout } from "@/components/layout/MainLayout"
import { MultiStepForm, limparRascunho } from "@/components/forms/multi-step/MultiStepForm"
import { buildEtapas, dadosVazios, type CategoriaOpcao, type DadosEmpresa } from "./_components/etapas"
import { criarEmpresaPendente, verificarPodeCriarEmpresa } from "@/lib/actions/conversao-conta"
import { useToast } from "@/components/ui/ToastProvider"
import { TurnstileWidget, TURNSTILE_ATIVO } from "@/components/auth/TurnstileWidget"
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

  // Criação de conta (visitante anónimo): mantida como antes, antes da etapa 1
  const [account, setAccount] = React.useState({ email: "", password: "", confirm: "" })
  const [accountError, setAccountError] = React.useState<string | null>(null)
  const [accountStatus, setAccountStatus] = React.useState<"idle" | "submitting">("idle")
  const [pendingEmail, setPendingEmail] = React.useState<string | null>(null)
  const [captchaToken, setCaptchaToken] = React.useState<string | null>(null)
  const [captchaReset, setCaptchaReset] = React.useState(0)
  const { toast } = useToast()

  React.useEffect(() => {
    if (accountError) toast({ type: "error", title: "Não foi possível criar a conta", description: accountError })
  }, [accountError, toast])

  React.useEffect(() => {
    if (submitError) toast({ type: "error", title: "Não foi possível concluir o cadastro", description: submitError })
  }, [submitError, toast])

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

  const handleAccountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setAccount(prev => ({ ...prev, [name]: value }))
  }

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAccountError(null)

    if (account.password.length < SENHA_MINIMA || account.password.length > SENHA_MAXIMA) {
      setAccountError(`A palavra-passe deve ter entre ${SENHA_MINIMA} e ${SENHA_MAXIMA} caracteres.`)
      return
    }
    if (account.password !== account.confirm) {
      setAccountError("As palavras-passe não coincidem.")
      return
    }

    if (TURNSTILE_ATIVO && !captchaToken) {
      setAccountError("Confirme a verificação de segurança antes de criar a conta.")
      return
    }

    setAccountStatus("submitting")
    const email = account.email.trim().toLowerCase()
    const supabase = createBrowserSupabaseClient()
    const { data, error } = await supabase.auth.signUp({
      email,
      password: account.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/cadastrar-empresa`,
        captchaToken: captchaToken ?? undefined,
        data: { registration_type: "empresa" },
      },
    })
    setAccountStatus("idle")

    if (error) {
      setAccountError(mensagemErroSupabase(error, 'Não foi possível criar a conta. Tente novamente.'))
      setCaptchaReset((valor) => valor + 1)
      return
    }
    // Email já registado: o Supabase não devolve utilizador novo
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setAccountError("Já existe uma conta com este email. Entre na sua conta.")
      return
    }
    // Confirmação de email desactivada: a sessão já existe e segue para o formulário
    if (data.session) {
      await prepararContaCandidatura(data.session.user)
      return
    }
    // Confirmação de email activa: mostrar "Confirme o seu endereço de email"
    setPendingEmail(email)
  }

  const gerarSlugUnico = async (nome: string, supabase: ReturnType<typeof createBrowserSupabaseClient>) => {
    const baseSlug = nome
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")

    let slug = baseSlug
    let counter = 2
    while (true) {
      const { data: existing, error: findError } = await supabase
        .from("companies")
        .select("slug")
        .eq("slug", slug)
        .single()

      if (findError && findError.code === "PGRST116") break
      if (existing) {
        slug = `${baseSlug}-${counter}`
        counter++
        continue
      }
      break
    }
    return slug
  }

  // Envio final (etapa 6). Os dados ficam no formulário se algo falhar.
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
      const slug = await gerarSlugUnico(d.nome, supabase)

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
      limparRascunho("cadastro-empresa")
      setSubmitted(true)
    } catch {
      if (!empresaCriada) await limparUploadsOrfaos()
      console.error("Erro inesperado ao concluir o cadastro empresarial.")
      setSubmitError("Não foi possível concluir o cadastro. Os dados do formulário foram mantidos; tente novamente.")
    } finally {
      setSubmitting(false)
    }
  }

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

  // Visitante anónimo: confirmação de email enviada
  if (!user && pendingEmail) {
    return (
      <MainLayout>
        <div className="min-h-screen px-2 py-4 sm:px-4 sm:py-6 bg-white dark:bg-navy-dark">
          <div className="w-full space-y-4 bg-white dark:bg-navy-dark">
            <h1 className="text-2xl font-semibold text-ink dark:text-cream text-center">Verifique o seu email</h1>
            <p className="text-neutral-600 dark:text-cream-text">
              Enviámos um link de confirmação para <strong>{pendingEmail}</strong>.
            </p>
            <ol className="list-decimal pl-5 space-y-2 text-neutral-600 dark:text-cream-text">
              <li>Abra o email e clique no link de confirmação.</li>
              <li>Será levado de volta a este cadastro, já com a sessão iniciada.</li>
              <li>
                Se já confirmou e a sessão não abrir, entre em{" "}
                <a href="/login" className="text-orange-700 dark:text-orange-400 hover:underline">Entrar</a>.
              </li>
            </ol>
            <p className="text-sm text-neutral-500 dark:text-cream-text/70">Não recebeu o email? Verifique a pasta de spam.</p>
          </div>
        </div>
      </MainLayout>
    )
  }

  // Visitante anónimo: criação de conta
  if (!user) {
    return (
      <MainLayout>
        <div className="min-h-screen px-2 py-4 sm:px-4 sm:py-6 bg-white dark:bg-navy-dark">
          <div className="w-full space-y-4">
            <h1 className="text-xl font-semibold text-ink dark:text-cream text-center">
              Cadastro de Empresa
            </h1>
            <p className="text-neutral-600 dark:text-cream-text text-center">
              Será encaminhado para o registo seguro da NegóMapa. A candidatura empresarial não cria uma conta de cliente.
            </p>

            <form onSubmit={handleAccountSubmit} className="space-y-4 bg-white rounded-lg p-6 dark:bg-neutral-800">
              <div>
                <label htmlFor="empresa-email" className="block text-sm font-medium text-ink dark:text-cream mb-2">Email</label>
                <input
                  type="email"
                  id="empresa-email"
                  name="email"
                  value={account.email}
                  onChange={handleAccountChange}
                  className="w-full px-3 py-2 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-700 dark:text-cream"
                  required
                />
              </div>
              <div>
                <label htmlFor="empresa-senha" className="block text-sm font-medium text-ink dark:text-cream mb-2">Senha</label>
                <input
                  type="password"
                  id="empresa-senha"
                  name="password"
                  value={account.password}
                  onChange={handleAccountChange}
                  minLength={SENHA_MINIMA}
                  className="w-full px-3 py-2 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-700 dark:text-cream"
                  required
                />
              </div>
              <div>
                <label htmlFor="empresa-confirmar" className="block text-sm font-medium text-ink dark:text-cream mb-2">Confirmar palavra-passe</label>
                <input
                  type="password"
                  id="empresa-confirmar"
                  name="confirm"
                  value={account.confirm}
                  onChange={handleAccountChange}
                  minLength={SENHA_MINIMA}
                  className="w-full px-3 py-2 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-700 dark:text-cream"
                  required
                />
              </div>
              {accountError && (
                <p className="text-sm text-red-600 dark:text-red-400">{accountError}</p>
              )}
              <TurnstileWidget onToken={setCaptchaToken} resetSignal={captchaReset} />

              <Button type="submit" className="w-full" loading={accountStatus === "submitting"} disabled={accountStatus === "submitting"}>
                {accountStatus === "submitting" ? "A criar conta..." : "Criar conta"}
              </Button>
            </form>

            <p className="text-center text-sm text-neutral-600 dark:text-cream-text">
              Já tem conta?{" "}
              <a href="/login" className="font-medium text-orange-700 dark:text-orange-400 hover:underline">Entrar</a>
            </p>
          </div>
        </div>
      </MainLayout>
    )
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
            initialData={{ ...dadosVazios, email: user.email ?? "" }}
            draftKey="cadastro-empresa"
            onSubmit={handleSubmit}
            submitLabel="Enviar para aprovação"
            submitting={submitting}
          />
        </div>
      </div>
    </MainLayout>
  )
}
