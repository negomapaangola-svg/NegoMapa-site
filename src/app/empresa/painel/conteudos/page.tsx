import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { EliminarConteudoButton } from './_components/EliminarConteudoButton'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'Serviços e produtos | Painel da Empresa | NegóMapa',
  description: 'Gerencie os serviços e produtos da sua empresa.',
}

export default async function ConteudosEmpresaPage({ searchParams }: { searchParams: Promise<{ empresa?: string; enviado?: string }> }) {
  const { empresa, enviado } = await searchParams
  const company = await getUserCompany(empresa)

  if (!company) {
    redirect('/login?redirectTo=/empresa/painel/conteudos')
  }

  const supabase = await createSupabaseServerClient()
  const [servicosResult, produtosResult] = await Promise.all([
    supabase
      .from('servicos')
      .select('id, titulo, estado, created_at')
      .eq('company_id', company.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('produtos')
      .select('id, titulo, estado_aprovacao, motivo_rejeicao, criado_em')
      .eq('company_id', company.id)
      .order('criado_em', { ascending: false }),
  ])

  const servicos = servicosResult.data ?? []
  const produtos = produtosResult.data ?? []

  return (
    <MainLayout>
      <div className="p-4 md:p-8 bg-white dark:bg-navy-dark">
        <div className="mx-auto max-w-4xl space-y-6">
          <div>
            <h1 className="text-2xl font-semibold text-ink dark:text-cream">Serviços e produtos</h1>
            {enviado === 'servico' && <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Serviço criado e publicado com sucesso.</p>}
            <div className="mt-3 flex flex-wrap gap-2"><Link href="/empresa/painel/pedidos"><Button variant="outline">Ver pedidos recebidos</Button></Link></div>
            <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">Empresa: {company.name}</p>
          </div>

          <Card variant="liquid" padding="lg">
            <CardHeader>
              <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <CardTitle as="h2">Serviços</CardTitle>
              {company.is_approved && company.estado === 'aprovado' && <Link href={'/cadastrar-servico?empresa=' + encodeURIComponent(company.id)}><Button>Adicionar serviço</Button></Link>}
            </div>
            </CardHeader>
            <CardContent>
              {servicos.length === 0 ? (
                <p className="text-sm text-neutral-600 dark:text-cream-text">Ainda não existem serviços registados.</p>
              ) : (
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {servicos.map((servico) => (
                    <li key={servico.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink dark:text-cream">{servico.titulo}</p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">Estado: {servico.estado === 'aprovado' ? 'Publicado' : servico.estado === 'pendente' ? 'Em análise' : servico.estado === 'rejeitado' ? 'Rejeitado' : servico.estado === 'suspenso' ? 'Suspenso' : servico.estado}</p>
                      </div>
                      <EliminarConteudoButton tipo="servico" id={servico.id} empresaId={company.id} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card variant="liquid" padding="lg">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle as="h2">Produtos</CardTitle>
              {company.is_approved && company.estado === 'aprovado' && <Link href={'/empresa/painel/produtos/novo?empresa=' + encodeURIComponent(company.id)}><Button>Adicionar produto</Button></Link>}
            </CardHeader>
            <CardContent>
              {produtos.length === 0 ? (
                <p className="text-sm text-neutral-600 dark:text-cream-text">Ainda não existem produtos registados.</p>
              ) : (
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {produtos.map((produto) => (
                    <li key={produto.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink dark:text-cream">{produto.titulo}</p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">Estado: {produto.estado_aprovacao === "aprovado" ? "Publicado" : produto.estado_aprovacao === "pendente" ? "Em análise" : produto.estado_aprovacao === "rejeitado" ? "Rejeitado" : produto.estado_aprovacao}</p>{produto.estado_aprovacao === "rejeitado" && produto.motivo_rejeicao && <p className="mt-1 text-xs text-red-700 dark:text-red-300">Motivo: {produto.motivo_rejeicao}</p>}
                      </div>
                      <EliminarConteudoButton tipo="produto" id={produto.id} empresaId={company.id} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  )
}
