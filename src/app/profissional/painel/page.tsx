import { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser, isAdmin } from '@/lib/auth'
import { obterContextoUtilizador } from '@/lib/permissoes'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { MainLayout } from '@/components/layout/MainLayout'
import { Avatar } from '@/components/ui/Avatar'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { DashboardMetric } from '@/components/ui/DashboardMetric'
import { obterPerfilProfissionalDoUtilizador } from '@/lib/actions/profissional-painel'
import { listarPedidosDoProfissional } from '@/lib/actions/pedidos-profissional'
import { getMediaAvaliacoes } from '@/lib/actions/avaliacoes'
import { listarConversas } from '@/lib/actions/conversas'
import { LocalizacaoPrestadorForm } from '@/components/localizacao/LocalizacaoPrestadorForm'
import { FolhaInferior } from '@/components/ui/FolhaInferior'
import { Icone } from '@/components/ui/Icone'
const CTA_BASE = 'inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 '

export const metadata: Metadata = { title: 'Painel do Profissional | NegóMapa', description: 'Resumo do seu perfil, serviços, pedidos e mensagens.' }
const estados: Record<string, string> = { pendente: 'Pendente', aprovado: 'Aprovado', rejeitado: 'Rejeitado', suspenso: 'Suspenso' }
function dataLegivel(valor: string | null) {
  if (!valor) return 'Data não disponível'
  const data = new Date(valor)
  return Number.isNaN(data.getTime()) ? 'Data não disponível' : new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium' }).format(data)
}

export default async function ProfissionalPainelPage() {
  if (await isAdmin()) redirect('/admin')
  const contexto = await obterContextoUtilizador()
  if (contexto.empresa) redirect('/empresa/painel')
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/profissional/painel')
  const perfil = await obterPerfilProfissionalDoUtilizador()
  if (!perfil) return <MainLayout><section className="bg-white px-4 py-12 dark:bg-navy-dark"><div className="mx-auto max-w-3xl"><Card variant="liquid" padding="lg"><CardHeader><CardTitle as="h1">Painel do profissional</CardTitle><p className="text-sm text-neutral-600 dark:text-cream-text">Ainda não existe um perfil profissional associado a esta conta.</p></CardHeader><CardContent><Link href="/cadastrar-profissional" className="inline-flex min-h-11 items-center rounded-lg bg-orange-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">Concluir registo</Link></CardContent></Card></div></section></MainLayout>

  const supabase = await createSupabaseServerClient()
  let categoriaNome: string | null = null
  if (perfil.categoria_id) {
    const { data } = await supabase.from('categorias').select('nome').eq('id', perfil.categoria_id).maybeSingle()
    categoriaNome = data?.nome ?? null
  }
  const aprovado = perfil.estado === 'aprovado'
  const [pedidos, avaliacoes, conversas, servicos] = await Promise.all([
    aprovado ? listarPedidosDoProfissional() : Promise.resolve(null),
    aprovado ? getMediaAvaliacoes({ tipo: 'profissional', id: perfil.id }) : Promise.resolve(null),
    aprovado ? listarConversas() : Promise.resolve(null),
    aprovado ? supabase.from('servicos').select('id', { count: 'exact', head: true }).eq('profissional_id', perfil.id).eq('estado', 'aprovado') : Promise.resolve(null),
  ])
  const pedidosNovos = pedidos?.success ? pedidos.data.filter((pedido) => pedido.estado === 'novo').length : null
  const mensagensPorLer = conversas?.success ? conversas.data.filter((conversa) => conversa.papel === 'profissional').reduce((total, conversa) => total + conversa.nao_lidas, 0) : null
  const servicosActivos = servicos && !servicos.error ? servicos.count ?? 0 : null
  const portfolio = Array.isArray(perfil.portfolio) ? perfil.portfolio : []
  const estado = estados[perfil.estado] ?? perfil.estado
  const pedidosRecentes = pedidos?.success ? pedidos.data.slice(0, 3) : []
  const localizacao = [perfil.provincia, perfil.municipio].filter(Boolean).join(' · ') || 'Por indicar'

  const atalhos = [
    { href: '/servicos', nome: 'box', rotulo: 'Serviços' },
    { href: '/profissional/painel/pedidos', nome: 'clipboard', rotulo: 'Pedidos' },
    { href: '/profissional/painel/mensagens', nome: 'chat', rotulo: 'Mensagens' },
    { href: '/editar-perfil#portfolio', nome: 'image', rotulo: 'Portfólio' },
    { href: '/editar-perfil#disponibilidade', nome: 'calendar', rotulo: 'Disponibilidade' },
  ] as const
  const BOTAO_ENTRAR = 'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500'
  return <MainLayout>
    <main id="main-content" className="min-h-[60vh] bg-white px-2 py-4 dark:bg-navy-dark sm:px-4 sm:py-6">
      <div className="mx-auto w-full space-y-3">
        <section className="rounded-lg border border-card-border p-3 sm:p-4" aria-labelledby="estado-profissional">
          <div className="flex items-center gap-3">
            <Avatar src={perfil.avatar_url} alt={perfil.nome} name={perfil.nome} width={48} height={48} className="h-12 w-12 shrink-0" />
            <div className="min-w-0 flex-1">
              <h1 id="estado-profissional" className="truncate text-xl font-semibold text-ink dark:text-cream">{perfil.nome}</h1>
              <p className="truncate text-sm text-neutral-700 dark:text-neutral-300">{[categoriaNome, localizacao].filter(Boolean).join(' · ')}</p>
            </div>
            <span className={'shrink-0 rounded-full px-3 py-1 text-xs font-semibold ' + (aprovado ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300' : perfil.estado === 'rejeitado' || perfil.estado === 'suspenso' ? 'bg-red-100 text-red-900 dark:bg-red-950/40 dark:text-red-300' : 'bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300')}>{estado}</span>
          </div>
          {perfil.estado === 'rejeitado' && perfil.motivo_rejeicao && <p role="status" className="mt-3 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-900 dark:bg-red-950/30 dark:text-red-200"><strong>Motivo da rejeição:</strong> {perfil.motivo_rejeicao}</p>}
          {!aprovado && <p role="status" className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">A aprovação desbloqueia a publicação de serviços, pedidos e mensagens.</p>}
        </section>

        <Link href="/cadastrar-servico" aria-disabled={!aprovado} className={CTA_BASE + (aprovado ? 'bg-orange-700 hover:bg-orange-800' : 'pointer-events-none bg-neutral-600')}>
          <Icone nome="plus" className="h-5 w-5 shrink-0" />Adicionar serviço
        </Link>

        {aprovado && <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <DashboardMetric label="Pedidos novos" value={pedidosNovos ?? '—'} />
          <DashboardMetric label="Avaliações" value={avaliacoes?.total ?? '—'} />
          <DashboardMetric label="Serviços activos" value={servicosActivos ?? '—'} />
          <DashboardMetric label="Mensagens por ler" value={mensagensPorLer ?? '—'} />
        </dl>}

        <nav aria-label="Acções do profissional" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {atalhos.map((a) => (
            <Link key={a.rotulo} href={a.href} className="flex min-h-14 items-center gap-2 rounded-lg border border-card-border px-3 py-2 text-sm font-semibold text-ink hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-cream dark:hover:bg-neutral-800">
              <Icone nome={a.nome} className="h-5 w-5 shrink-0 text-navy dark:text-cream" />{a.rotulo}
            </Link>
          ))}
        </nav>

        {aprovado && <section className="rounded-lg border border-card-border p-3 sm:p-4" aria-labelledby="historico-profissional">
          <h2 id="historico-profissional" className="text-base font-semibold text-ink dark:text-cream">Pedidos recentes</h2>
          {pedidos?.success ? pedidosRecentes.length ? <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">{pedidosRecentes.map((pedido) => <li key={pedido.id} className="flex items-center justify-between gap-3 py-2.5"><p className="min-w-0 truncate text-sm font-medium text-ink dark:text-neutral-100">{pedido.titulo}</p><span className="shrink-0 text-xs text-neutral-700 dark:text-neutral-300">{dataLegivel(pedido.criada_em)}</span></li>)}</ul> : <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">Ainda não existem pedidos.</p> : <p role="status" className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">Não foi possível carregar os pedidos.</p>}
          <Link href="/profissional/painel/pedidos" className={'mt-3 ' + BOTAO_ENTRAR}>Ver todos os pedidos</Link>
        </section>}

        <FolhaInferior icone="user" rotulo="Dados e configurações" resumo="Categoria, portfólio e preferências">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-neutral-700 dark:text-neutral-300">Categoria</dt><dd className="font-medium text-ink dark:text-neutral-100">{categoriaNome ?? 'Não indicada'}</dd></div>
            <div><dt className="text-xs text-neutral-700 dark:text-neutral-300">Localização</dt><dd className="font-medium text-ink dark:text-neutral-100">{localizacao}</dd></div>
            <div><dt className="text-xs text-neutral-700 dark:text-neutral-300">Portfólio</dt><dd className="font-medium text-ink dark:text-neutral-100">{portfolio.length} {portfolio.length === 1 ? 'item' : 'itens'}</dd></div>
            <div><dt className="text-xs text-neutral-700 dark:text-neutral-300">Perfil avaliado em</dt><dd className="font-medium text-ink dark:text-neutral-100">{dataLegivel(perfil.avaliado_em)}</dd></div>
          </dl>
          <Link href="/conta/configuracoes" className={BOTAO_ENTRAR}>Abrir configurações</Link>
        </FolhaInferior>

        {aprovado && <FolhaInferior id="localizacao-profissional" icone="pin" rotulo="Localização de atendimento">
          <LocalizacaoPrestadorForm tipo="profissional" entidadeId={perfil.id} />
        </FolhaInferior>}
      </div>
    </main>
  </MainLayout>
}
