import { redirect } from 'next/navigation'
import Link from 'next/link'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import { PedidosProdutoEmpresa } from './_components/PedidosProdutoEmpresa'

export const metadata = { title: 'Pedidos de produtos | Painel da Empresa | NegóMapa' }

export default async function PedidosProdutoPage({ searchParams }: { searchParams: Promise<{ empresa?: string }> }) {
  const { empresa } = await searchParams
  const company = await getUserCompany(empresa)
  if (!company) redirect('/login?redirectTo=/empresa/painel/pedidos')

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.from('pedidos_produto')
    .select('id,numero_pedido,produto_id,nome_cliente,telefone,quantidade,modo_recebimento,endereco,bairro,ponto_referencia,preferencia_pagamento,observacoes,subtotal,taxa_entrega,total,estado,criado_em,produto:produtos(titulo)')
    .eq('empresa_id', company.id).order('criado_em', { ascending: false })

  return (
    <MainLayout>
      <section className="min-h-screen bg-cream px-4 py-8 dark:bg-navy-dark sm:px-6">
        <div className="mx-auto max-w-5xl space-y-5">
          <Link href="/empresa/painel" className="text-sm font-medium text-orange-700 hover:underline dark:text-orange-300">← Painel da empresa</Link>
          <Card variant="liquid" padding="lg">
            <CardHeader><CardTitle as="h1" className="text-2xl">Pedidos recebidos</CardTitle><p className="text-sm text-neutral-600 dark:text-cream-text">{company.name}</p></CardHeader>
            <CardContent>
              {error ? <p role="alert" className="text-sm text-red-700">Não foi possível carregar os pedidos.</p> : <PedidosProdutoEmpresa pedidos={(data ?? []) as never[]} empresaId={company.id} />}
            </CardContent>
          </Card>
        </div>
      </section>
    </MainLayout>
  )
}
