import { redirect } from 'next/navigation'
import Link from 'next/link'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import { FormularioProduto } from './_components/FormularioProduto'

export const metadata = {
  title: 'Adicionar produto | Painel da Empresa | NegóMapa',
  description: 'Registe um produto e configure preço, stock e entrega.',
}

export default async function NovoProdutoPage({ searchParams }: { searchParams: Promise<{ empresa?: string }> }) {
  const { empresa } = await searchParams
  const company = await getUserCompany(empresa)
  if (!company) redirect('/login?redirectTo=/empresa/painel/produtos/novo')
  if (!company.is_approved || company.estado !== 'aprovado') {
    redirect('/empresa/painel/conteudos?erro=empresa-nao-aprovada')
  }

  const supabase = await createSupabaseServerClient()
  const { data: categorias } = await supabase.from('categorias').select('id,nome').eq('ativo', true).order('nome')

  return (
    <MainLayout>
      <section className="min-h-screen bg-cream px-4 py-8 dark:bg-navy-dark sm:px-6">
        <div className="mx-auto max-w-3xl">
          <Link href="/empresa/painel/conteudos" className="text-sm font-medium text-orange-700 hover:underline dark:text-orange-300">← Voltar aos serviços e produtos</Link>
          <Card variant="liquid" padding="lg" className="mt-5">
            <CardHeader>
              <CardTitle as="h1" className="text-2xl">Adicionar produto</CardTitle>
              <p className="text-sm text-neutral-600 dark:text-cream-text">Empresa: {company.name}</p>
            </CardHeader>
            <CardContent>
              <FormularioProduto empresaId={company.id} provinciaInicial={company.province ?? ''} municipioInicial={company.city ?? ''} categorias={categorias ?? []} />
            </CardContent>
          </Card>
        </div>
      </section>
    </MainLayout>
  )
}
