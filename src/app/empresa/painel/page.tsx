import { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser, isAdmin } from '@/lib/auth'
import { obterContextoUtilizador } from '@/lib/permissoes'
import { getUserCompanies, getUserCompany, getUserVagas } from '@/lib/actions/vagas'
import { listarCandidaturasDaEmpresa } from '@/lib/actions/candidaturas'
import { listarConversas } from '@/lib/actions/conversas'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { LocalizacaoPrestadorForm } from '@/components/localizacao/LocalizacaoPrestadorForm'
import { DashboardMetric } from '@/components/ui/DashboardMetric'
import { EliminarEmpresaButton } from './_components/EliminarEmpresaButton'
import { FolhaInferior } from '@/components/ui/FolhaInferior'
import { EditarDadosEmpresaForm } from './_components/EditarDadosEmpresaForm'
import { obterDadosEditaveisEmpresa } from '@/lib/actions/empresa-dados'
import { Icone } from '@/components/ui/Icone'
import { MosaicoSelect } from '@/components/ui/MosaicoSelect'
const CTA_BASE = 'inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 '

export const metadata: Metadata = { title: 'Painel da Empresa | NegóMapa', description: 'Resumo da empresa, vagas, candidaturas e mensagens.' }
function dataLegivel(valor: string) {
  const data = new Date(valor)
  return Number.isNaN(data.getTime()) ? 'Data não disponível' : new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium' }).format(data)
}

export default async function EmpresaPainelPage({ searchParams }: { searchParams: Promise<{ empresa?: string }> }) {
  if (await isAdmin()) redirect('/admin')
  const contexto = await obterContextoUtilizador()
  if (contexto.profissional) redirect('/profissional/painel')
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/empresa/painel')
  const empresas = await getUserCompanies()
  if (empresas === null) redirect('/login?redirectTo=/empresa/painel')
  if (empresas.length === 0) return <MainLayout><section className="bg-white px-4 py-12 dark:bg-navy-dark"><div className="mx-auto max-w-3xl"><Card variant="liquid" padding="lg"><CardHeader><CardTitle as="h1">Painel empresarial</CardTitle><p className="text-sm text-neutral-600 dark:text-cream-text">{user.email ?? 'Conta autenticada'}</p></CardHeader><CardContent className="space-y-4"><p className="text-sm text-neutral-700 dark:text-neutral-300">Esta conta ainda não tem empresas registadas.</p><Link href="/cadastrar-empresa" className="inline-flex min-h-11 items-center rounded-lg bg-orange-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">Cadastrar empresa</Link></CardContent></Card></div></section></MainLayout>

  const { empresa: empresaSolicitada } = await searchParams
  const company = await getUserCompany(empresaSolicitada)
  if (!company) redirect('/empresa/painel')
  const dadosEmpresa = await obterDadosEditaveisEmpresa(company.id)
  const [vagas, candidaturas, resultadoConversas] = await Promise.all([getUserVagas(company.id), listarCandidaturasDaEmpresa(company.id), listarConversas()])
  const queryEmpresa = '?empresa=' + encodeURIComponent(company.id)
  const conversasEmpresa = resultadoConversas.success ? resultadoConversas.data.filter((conversa) => conversa.papel === 'empresa' && conversa.empresa_id === company.id) : []
  const mensagensPorLer = resultadoConversas.success ? conversasEmpresa.reduce((total, conversa) => total + conversa.nao_lidas, 0) : null
  const vagasActivas = vagas.filter((vaga) => vaga.estado === 'aprovado').length
  const vagasEmAnalise = vagas.filter((vaga) => vaga.estado === 'pendente').length
  const candidaturasRecentes = candidaturas.success ? candidaturas.data.slice(0, 3) : []
  const vagasRecentes = vagas.slice(0, 3)

  const atalhos = [
    { href: '/empresa/painel/vagas' + queryEmpresa, nome: 'briefcase', rotulo: 'Vagas' },
    { href: '/empresa/painel/conteudos' + queryEmpresa, nome: 'box', rotulo: 'Serviços e produtos' },
    { href: '/empresa/painel/pedidos?empresa=' + encodeURIComponent(company.id), nome: 'truck', rotulo: 'Pedidos' },
    { href: '/empresa/painel/candidaturas' + queryEmpresa, nome: 'users', rotulo: 'Candidaturas' },
    { href: '/empresa/painel/mensagens' + queryEmpresa, nome: 'chat', rotulo: 'Mensagens' },
    { href: '/perfil', nome: 'building', rotulo: 'Perfil da conta' },
  ] as const
  const BOTAO_ENTRAR = 'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500'
  return <MainLayout>
    <main id="main-content" className="min-h-[60vh] bg-white px-2 py-4 dark:bg-navy-dark sm:px-4 sm:py-6">
      <div className="mx-auto w-full space-y-3">
        <section className="rounded-lg border border-card-border p-3 sm:p-4" aria-labelledby="estado-empresa">
          <div className="flex items-center gap-3">
            <Avatar name={company.name} alt={'Logótipo de ' + company.name} width={48} height={48} className="h-12 w-12 shrink-0" />
            <div className="min-w-0 flex-1">
              <h1 id="estado-empresa" className="truncate text-xl font-semibold text-ink dark:text-cream">{company.name}</h1>
              <p className="truncate text-sm text-neutral-700 dark:text-neutral-300">{[company.sector, company.province].filter(Boolean).join(' · ') || 'Localização por indicar'}</p>
            </div>
            <span className={'shrink-0 rounded-full px-3 py-1 text-xs font-semibold ' + (company.is_approved ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300')}>{company.is_approved ? 'Aprovada' : 'Em aprovação'}</span>
          </div>
          {empresas.length > 1 && <form method="get" className="mt-3 flex flex-col gap-3 border-t border-neutral-200 pt-3 dark:border-neutral-800"><MosaicoSelect id="empresa-activa" name="empresa" label="Empresa activa" defaultValue={company.id} options={empresas.map((empresa) => ({ value: empresa.id, label: `${empresa.name}${empresa.is_approved ? ' — aprovada' : ' — não aprovada'}` }))} /><Button type="submit" size="sm" variant="secondary" className="self-end">Seleccionar</Button></form>}
          {!company.is_approved && <p role="status" className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">A aprovação é necessária para publicar vagas.</p>}
        </section>

        <Link href={'/empresa/painel/vagas/nova' + queryEmpresa} aria-disabled={!company.is_approved} className={CTA_BASE + (company.is_approved ? 'bg-orange-700 hover:bg-orange-800' : 'pointer-events-none bg-neutral-600')}>
          <Icone nome="plus" className="h-5 w-5 shrink-0" />Publicar vaga
        </Link>

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <DashboardMetric label="Vagas activas" value={vagasActivas} />
          <DashboardMetric label="Candidaturas" value={candidaturas.success ? candidaturas.data.length : '—'} />
          <DashboardMetric label="Mensagens por ler" value={mensagensPorLer ?? '—'} />
          <DashboardMetric label="Vagas em análise" value={vagasEmAnalise} />
        </dl>

        <nav aria-label="Acções da empresa" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {atalhos.map((a) => (
            <Link key={a.rotulo} href={a.href} className="flex min-h-14 items-center gap-2 rounded-lg border border-card-border px-3 py-2 text-sm font-semibold text-ink hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-cream dark:hover:bg-neutral-800">
              <Icone nome={a.nome} className="h-5 w-5 shrink-0 text-navy dark:text-cream" />{a.rotulo}
            </Link>
          ))}
        </nav>

        <section className="rounded-lg border border-card-border p-3 sm:p-4" aria-labelledby="vagas-recentes">
          <h2 id="vagas-recentes" className="text-base font-semibold text-ink dark:text-cream">Vagas recentes</h2>
          {vagasRecentes.length ? <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">{vagasRecentes.map((vaga) => <li key={vaga.id} className="flex items-center justify-between gap-3 py-2.5"><p className="min-w-0 truncate text-sm font-medium text-ink dark:text-neutral-100">{vaga.titulo}</p><span className="shrink-0 text-xs text-neutral-700 dark:text-neutral-300">{vaga.estado.replaceAll('_', ' ')}</span></li>)}</ul> : <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">Ainda não existem vagas.</p>}
          <Link href={'/empresa/painel/vagas' + queryEmpresa} className={'mt-3 ' + BOTAO_ENTRAR}>Ver todas as vagas</Link>
        </section>

        <section className="rounded-lg border border-card-border p-3 sm:p-4" aria-labelledby="candidaturas-recentes">
          <h2 id="candidaturas-recentes" className="text-base font-semibold text-ink dark:text-cream">Candidaturas recentes</h2>
          {candidaturas.success ? candidaturasRecentes.length ? <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">{candidaturasRecentes.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2.5"><div className="min-w-0"><p className="truncate text-sm font-medium text-ink dark:text-neutral-100">{item.nome_candidato}</p><p className="truncate text-xs text-neutral-700 dark:text-neutral-300">{item.vaga?.titulo ?? 'Vaga'}</p></div><span className="shrink-0 text-xs text-neutral-700 dark:text-neutral-300">{dataLegivel(item.criada_em)}</span></li>)}</ul> : <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">Ainda não existem candidaturas.</p> : <p role="status" className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">Não foi possível carregar as candidaturas.</p>}
          <Link href={'/empresa/painel/candidaturas' + queryEmpresa} className={'mt-3 ' + BOTAO_ENTRAR}>Ver candidaturas</Link>
        </section>

        <FolhaInferior icone="user" rotulo="Dados e configurações" resumo="Editar dados da empresa e conta">
          {dadosEmpresa ? <EditarDadosEmpresaForm empresaId={company.id} dados={dadosEmpresa} /> : <p className="text-sm text-neutral-700 dark:text-neutral-300">Não foi possível carregar os dados da empresa.</p>}
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-neutral-700 dark:text-neutral-300">Sector</dt><dd className="font-medium text-ink dark:text-neutral-100">{company.sector ?? 'Não indicado'}</dd></div>
            <div><dt className="text-xs text-neutral-700 dark:text-neutral-300">Localização</dt><dd className="font-medium text-ink dark:text-neutral-100">{[company.province, company.city].filter(Boolean).join(' · ') || 'Não indicada'}</dd></div>
            <div><dt className="text-xs text-neutral-700 dark:text-neutral-300">Empresas na conta</dt><dd className="font-medium text-ink dark:text-neutral-100">{empresas.length}</dd></div>
          </dl>
          <Link href="/conta/configuracoes" className={BOTAO_ENTRAR}>Abrir configurações</Link>
          <div className="border-t border-neutral-200 pt-4 dark:border-neutral-800"><EliminarEmpresaButton empresaId={company.id} /></div>
        </FolhaInferior>

        <FolhaInferior id="localizacao-empresa" icone="pin" rotulo="Localização da empresa">
          <LocalizacaoPrestadorForm tipo="empresa" entidadeId={company.id} />
        </FolhaInferior>
      </div>
    </main>
  </MainLayout>
}
