import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { EliminarConteudoButton } from './_components/EliminarConteudoButton'

export const metadata: Metadata = {
  title: 'Serviços e produtos | Painel da Empresa | NegóMapa',
  description: 'Gerencie os serviços e produtos da sua empresa.',
}

export default async function ConteudosEmpresaPage({ searchParams }: { searchParams: Promise<{ empresa?: string; produto?: string }> }) {
  const { empresa, produto } = await searchParams
  const company = await getUserCompany(empresa)

  if (!company) redirect('/login?redirectTo=/empresa/painel/conteudos')

  const supabase = await createSupabaseServerClient()
  const [servicosResult, produtosResult] = await Promise.all([
    supabase.from('servicos').select('id, titulo, estado, created_at').eq('company_id', company.id).order('created_at', { ascending: false }),
    supabase.from('produtos').select('id, titulo, estado_aprovacao, motivo_rejeicao, criado_em').eq('company_id', company.id).order('criado_em', { ascending: false }),
  ])

  const servicos = servicosResult.data ?? []
  const produtos = produtosResult.data ?? []

  return (
    <MainLayout>
      <div className="min-h-screen bg-cream p-4 dark:bg-navy-dark md:p-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-ink dark:text-cream">Serviços e produtos</h1>
              <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">Empresa: {company.name}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/empresa/painel/pedidos" className="inline-flex min-h-11 items-center rounded-xl border border-card-border px-4 text-sm font-semibold text-ink hover:bg-white dark:text-cream dark:hover:bg-neutral-800">Pedidos recebidos</Link>
              <Link href={"/empresa/painel/produtos/novo?empresa=" + encodeURIComponent(company.id)} className="inline-flex min-h-11 items-center rounded-xl bg-orange-700 px-4 text-sm font-semibold text-white hover:bg-orange-800">＋ Adicionar produto</Link>
            </div>
          </div>

          {produto === 'criado' && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-200">Produto registado com sucesso. O estado de publicação pode ser acompanhado na lista abaixo.</p>}

          <Card variant="liquid" padding="lg">
            <CardHeader><CardTitle as="h2">Serviços</CardTitle></CardHeader>
            <CardContent>
              {servicos.length === 0 ? <p className="text-sm text-neutral-600 dark:text-cream-text">Ainda não existem serviços registados.</p> : (
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {servicos.map(servico => <li key={servico.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-ink dark:text-cream">{servico.titulo}</p><p className="text-xs text-neutral-500 dark:text-neutral-400">Estado: {servico.estado}</p></div><EliminarConteudoButton tipo="servico" id={servico.id} empresaId={company.id} /></li>)}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card variant="liquid" padding="lg">
            <CardHeader><CardTitle as="h2">Produtos</CardTitle></CardHeader>
            <CardContent>
              {produtos.length === 0 ? <p className="text-sm text-neutral-600 dark:text-cream-text">Ainda não existem produtos registados.</p> : (
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {produtos.map(item => <li key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-medium text-ink dark:text-cream">{item.titulo}</p><p className="text-xs text-neutral-500 dark:text-neutral-400">Estado: {item.estado_aprovacao}</p>{item.estado_aprovacao === 'rejeitado' && item.motivo_rejeicao && <p className="mt-1 text-xs text-red-700 dark:text-red-300">Motivo: {item.motivo_rejeicao}</p>}</div><EliminarConteudoButton tipo="produto" id={item.id} empresaId={company.id} /></li>)}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  )
}
