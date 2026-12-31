import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MainLayout } from '@/components/layout/MainLayout'
import { isAdmin } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata: Metadata = {
  title: 'Registos incompletos | NegóMapa',
  robots: { index: false, follow: false },
}

const HORAS_LIMITE = 24

type ProdutoPendente = {
  id: string
  titulo: string | null
  criado_em: string
  company_id: string
  produto_imagens: { id: string }[] | null
}

const formatarData = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Luanda' })

/** Marca os produtos sem foto ou pendentes há mais de HORAS_LIMITE, em relação ao momento do pedido. */
function sinalizarRegistos(produtos: ProdutoPendente[]) {
  const limite = Date.now() - HORAS_LIMITE * 60 * 60 * 1000
  return produtos
    .map((p) => ({
      ...p,
      semImagem: !p.produto_imagens || p.produto_imagens.length === 0,
      antigo: new Date(p.criado_em).getTime() < limite,
    }))
    .filter((p) => p.semImagem || p.antigo)
}

/**
 * Lista só de leitura: produtos ainda pendentes que ficaram sem foto ou que estão pendentes há mais
 * de 24 horas. Serve para a equipa decidir o que fazer; não apaga nem altera nada.
 */
export default async function RegistosIncompletosPage() {
  if (!(await isAdmin())) notFound()

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('produtos')
    .select('id,titulo,criado_em,company_id,produto_imagens(id)')
    .eq('estado_aprovacao', 'pendente')
    .order('criado_em', { ascending: true })
    .limit(500)

  const registos = sinalizarRegistos((data ?? []) as ProdutoPendente[])

  return (
    <MainLayout>
      <section className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Registos incompletos</h1>
          <p className="text-sm text-slate-500">
            Produtos pendentes sem foto ou pendentes há mais de {HORAS_LIMITE} horas. Esta lista é só de consulta: nada é apagado daqui.
          </p>
        </header>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            Não foi possível carregar os registos. Tente novamente mais tarde.
          </p>
        )}

        {!error && registos.length === 0 && (
          <p className="rounded-lg border border-slate-200 p-4 text-sm text-slate-600">Não há registos incompletos.</p>
        )}

        {registos.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th scope="col" className="px-3 py-2">Produto</th>
                  <th scope="col" className="px-3 py-2">Criado em</th>
                  <th scope="col" className="px-3 py-2">Motivo</th>
                  <th scope="col" className="px-3 py-2">Referência</th>
                </tr>
              </thead>
              <tbody>
                {registos.map((p) => (
                  <tr key={p.id} className="border-t border-slate-200">
                    <td className="px-3 py-2">{p.titulo || 'Sem título'}</td>
                    <td className="px-3 py-2">{formatarData.format(new Date(p.criado_em))}</td>
                    <td className="px-3 py-2">
                      {[p.semImagem && 'Sem foto', p.antigo && `Pendente há mais de ${HORAS_LIMITE} h`].filter(Boolean).join(' · ')}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-slate-500">{p.id.slice(0, 8)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </MainLayout>
  )
}
