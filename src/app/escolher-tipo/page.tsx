import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser, isAdminPapel } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { EscolhaTipoConta } from '@/components/perfil/EscolhaTipoConta'
import { cadastroClienteCompleto } from '@/lib/cadastro-cliente'

type PedidoPendente = { tipo: 'profissional' | 'empresa'; pedido_em: string }

async function lerPedidoPendente(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>): Promise<PedidoPendente | null> {
  const { data, error } = await supabase.rpc('pedido_tipo_conta_pendente')
  if (error) {
    console.error('Erro ao ler pedido de tipo de conta. Código:', error.code)
    return null
  }
  return (data as PedidoPendente | null) ?? null
}

export const metadata: Metadata = {
  title: 'Tipo de conta | NegóMapa',
  description: 'Veja os tipos de conta da NegóMapa e como mudar de cliente para profissional ou empresa.',
  robots: { index: false, follow: false },
}

const opcoes = [
  {
    tipo: 'cliente' as const,
    sigla: 'CL',
    titulo: 'Cliente',
    descricao: 'Cria conta directamente.',
    detalhe: 'Sem aprovação. Encontre serviços, profissionais, empresas e vagas.',
    cor: 'border-sky-200 bg-sky-50/60 dark:border-sky-900 dark:bg-sky-950/20',
  },
  {
    tipo: 'profissional' as const,
    sigla: 'PR',
    titulo: 'Profissional',
    descricao: 'Cadastro + aprovação administrativa.',
    detalhe: 'Apresente o seu trabalho, publique serviços e receba pedidos depois de aprovado.',
    cor: 'border-teal-200 bg-teal-50/60 dark:border-teal-900 dark:bg-teal-950/20',
  },
  {
    tipo: 'empresa' as const,
    sigla: 'EM',
    titulo: 'Empresa',
    descricao: 'Cadastro + aprovação administrativa.',
    detalhe: 'Crie o perfil público da empresa, publique vagas e produtos depois de aprovada.',
    cor: 'border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20',
  },
]

export default async function EscolherTipoPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams
  // O papel administrativo deve ser reconhecido antes do MFA; isAdmin() exige aal2 e
  // faria o administrador cair indevidamente no fluxo de escolha de conta.
  if (await isAdminPapel()) redirect('/admin')
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=' + encodeURIComponent('/escolher-tipo?tipo=' + (tipo ?? '')))

  // Esta página só lê. O tipo de conta é definido apenas após o formulário completo ou aprovação.
  const supabase = await createSupabaseServerClient()
  const { data: perfil, error } = await supabase
    .from('profiles')
    .select('account_type,nome,morada,telefone')
    .eq('id', user.id)
    .maybeSingle()
  if (error) throw new Error('Não foi possível verificar o tipo de conta.')
  if (!perfil?.account_type) {
    const { data: candidatura } = await supabase.rpc('my_account_application_status')
    if (candidatura) redirect('/estado-candidatura')
  }

  // Profissional e empresa já escolhidos: a página não se aplica.
  if (perfil?.account_type && perfil.account_type !== 'cliente') redirect('/perfil')

  const temTipo = Boolean(perfil?.account_type)
  const eCliente = perfil?.account_type === 'cliente'
  const cadastroClienteConcluido = cadastroClienteCompleto(perfil)

  // Pedido de mudança em análise. A tabela não tem leitura directa: a função devolve só o pedido do próprio utilizador.
  const pedido = eCliente ? await lerPedidoPendente(supabase) : null
  const dataPedido = pedido ? new Date(pedido.pedido_em).toLocaleDateString('pt-AO', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

  return (
    <MainLayout ocultarCabecalho={!temTipo || (eCliente && !cadastroClienteConcluido)}>
      <section className="min-h-[70vh] bg-cream px-4 py-12 dark:bg-navy-dark sm:py-16">
        <div className="mx-auto max-w-5xl">
          <header className="mx-auto mb-9 max-w-2xl text-center">
            <p className="text-sm font-semibold text-orange-600 dark:text-orange-300">Tipos de conta</p>
            <h1 className="mt-3 text-2xl font-semibold text-ink dark:text-cream sm:text-3xl">
              {eCliente ? 'A sua conta é de cliente' : 'Escolha o tipo de conta'}
            </h1>
            <p className="mt-3 text-neutral-600 dark:text-cream-text">
              {eCliente
                ? 'A conta de cliente está activa. Pode consultar e actualizar apenas nome, morada e telefone.'
                : 'Escolha o tipo de registo. Cliente exige nome, morada e telefone; profissional e empresa seguem para candidatura e aprovação administrativa.'}
            </p>
          </header>

          <div className="grid gap-5 md:grid-cols-3">
            {opcoes.map((o) => (
              <Card key={o.tipo} variant="liquid" padding="md" className={'flex h-full flex-col border ' + o.cor}>
                <CardHeader>
                  <CardTitle as="h2" className="text-xl">{o.titulo}</CardTitle>
                  <CardDescription className="mt-1">{o.descricao}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto">
                  <p className="mb-5 text-sm text-neutral-700 dark:text-cream-text">{o.detalhe}</p>
                  {!temTipo && (
                    <EscolhaTipoConta tipo={o.tipo} sigla={o.sigla} />
                  )}
                  {o.tipo === 'cliente' && eCliente && (
                    <p className="text-sm font-medium text-sky-800 dark:text-sky-200">A sua conta atual.</p>
                  )}
                  {o.tipo === 'cliente' && eCliente && !cadastroClienteConcluido && (
                    <Link href="/cadastrar-cliente" className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-sky-500 bg-white px-3 py-2 font-heading text-sm font-bold text-sky-700 transition-all duration-200 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:border-sky-400 dark:bg-transparent dark:text-sky-200 dark:hover:bg-sky-950/40">
                      Completar cadastro
                    </Link>
                  )}
                  {o.tipo !== 'cliente' && eCliente && pedido?.tipo === o.tipo && (
                    <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100">
                      Pedido em análise desde {dataPedido}.
                    </p>
                  )}
                  {o.tipo !== 'cliente' && eCliente && !pedido && (
                    <Link
                      href={o.tipo === 'profissional' ? '/cadastrar-profissional' : '/cadastrar-empresa'}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-orange-500 bg-white px-3 py-2 font-heading text-sm font-bold text-orange-600 transition-all duration-200 hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 dark:border-orange-400 dark:bg-transparent dark:text-orange-300 dark:hover:bg-orange-950/40 dark:focus-visible:ring-offset-neutral-950"
                    >
                      {o.tipo === 'profissional' ? 'Tornar-me profissional' : 'Tornar-me empresa'}
                    </Link>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          <p className="mt-7 text-center text-xs text-neutral-500 dark:text-neutral-400">
            As candidaturas profissionais e empresariais são analisadas pela equipa NegóMapa.
          </p>
        </div>
      </section>
    </MainLayout>
  )
}
