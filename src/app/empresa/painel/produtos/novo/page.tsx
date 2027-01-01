import Link from 'next/link'
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import { publicarProduto } from '@/lib/actions/pedidos-produtos'
import { MainLayout } from '@/components/layout/MainLayout'
import { QuantidadeStockField } from './QuantidadeStockField'
import { FormularioRascunho } from '@/components/forms/FormularioRascunho'
import { LimparRascunho } from '@/components/forms/LimparRascunho'

export default async function NovoProdutoPage({ searchParams }: { searchParams: Promise<{ empresa?: string; publicado?: string }> }) {
  const { empresa, publicado } = await searchParams
  const company = await getUserCompany(empresa)
  if (!company) redirect('/login?redirectTo=/empresa/painel/produtos/novo')
  const supabase = await createSupabaseServerClient()
  const { data: categorias } = await supabase.from('categorias').select('id,nome').eq('ativo', true).order('nome')
  return <MainLayout>
    <section className="min-h-screen bg-white px-4 py-8 pb-28 dark:bg-navy-dark">
      <div className="mx-auto max-w-2xl">
        <Link href="/empresa/painel/conteudos" className="text-sm font-semibold text-orange-700 dark:text-orange-300">← Voltar</Link>
        <h1 className="mt-4 text-2xl font-semibold text-ink dark:text-cream">Adicionar produto</h1>
        <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">{company.name}</p>
        {publicado === '1' && <>
          <LimparRascunho chave="produto" />
          <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Produto publicado. Pode adicionar outro ou ver o produto na área de descoberta.</p>
          <Link href="/descobrir?tipo=produtos" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-orange-700 hover:underline dark:text-orange-300">Ver produtos</Link>
        </>}
        <FormularioRascunho chave="produto" action={publicarProduto} className="mt-6 space-y-5">
          <input type="hidden" name="empresa" value={company.id} />
          <label className="block rounded-lg border-2 border-dashed border-card-border bg-white p-6 text-center dark:bg-neutral-800">
            <span className="block text-sm font-semibold">Foto do produto</span>
            <input className="mt-3 block w-full text-sm" type="file" name="foto" accept="image/png,image/jpeg,image/webp" required />
            <span className="mt-2 block text-xs text-neutral-500">JPG, PNG ou WebP · máximo 5 MB. A fotografia não fica guardada no rascunho e terá de ser seleccionada novamente se a publicação falhar.</span>
          </label>
          <div><label className="mb-1 block text-sm font-semibold" htmlFor="titulo">Nome do produto</label><input id="titulo" name="titulo" required minLength={3} maxLength={150} className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div>
          <div><label className="mb-1 block text-sm font-semibold" htmlFor="resumo">Para que serve</label><input id="resumo" name="resumo" required minLength={5} maxLength={180} placeholder="Uma frase curta" className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div>
          <div><label className="mb-1 block text-sm font-semibold" htmlFor="categoria">Categoria</label><select id="categoria" name="categoria_id" required defaultValue="" className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><option value="" disabled>Seleccione</option>{(categorias ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
          <div className="grid gap-4 sm:grid-cols-2"><div><label className="mb-1 block text-sm font-semibold" htmlFor="preco">Preço (Kz)</label><input id="preco" name="preco" type="number" min="1" step="0.01" required className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div><div><label className="mb-1 block text-sm font-semibold" htmlFor="preco_promocional">Preço promocional (opcional)</label><input id="preco_promocional" name="preco_promocional" type="number" min="1" step="0.01" className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div></div>
          <div><label className="mb-1 block text-sm font-semibold" htmlFor="stock">Quantidade em stock</label><QuantidadeStockField defaultValue={1} /></div>
          <fieldset><legend className="mb-2 text-sm font-semibold">Disponibilidade</legend><div className="grid grid-cols-3 gap-2 text-center text-sm"><label className="rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><input type="radio" name="disponibilidade" value="disponivel_hoje" defaultChecked /> <span className="block">Disponível hoje</span></label><label className="rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><input type="radio" name="disponibilidade" value="por_encomenda" /> <span className="block">Por encomenda</span></label><label className="rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><input type="radio" name="disponibilidade" value="esgotado" /> <span className="block">Esgotado</span></label></div></fieldset>
          <fieldset><legend className="mb-2 text-sm font-semibold">Faz entrega deste produto?</legend><div className="flex gap-5"><label><input type="radio" name="faz_entrega" value="sim" /> Sim</label><label><input type="radio" name="faz_entrega" value="nao" defaultChecked /> Não</label></div></fieldset>
          <div className="grid gap-4 sm:grid-cols-2"><div><label className="mb-1 block text-sm font-semibold" htmlFor="custo">Custo de entrega (Kz)</label><input id="custo" name="custo_entrega" type="number" min="0" step="0.01" defaultValue="0" className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div><div><label className="mb-1 block text-sm font-semibold" htmlFor="tempo">Tempo de entrega</label><input id="tempo" name="tempo_entrega" placeholder="Ex.: no próprio dia" className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div></div>
          <div><label className="mb-1 block text-sm font-semibold" htmlFor="bairros">Bairros de entrega (separados por vírgula)</label><input id="bairros" name="bairros_entrega" className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div>
          <fieldset><legend className="mb-2 text-sm font-semibold">Permite levantamento na loja?</legend><label><input type="radio" name="permite_levantamento" value="sim" defaultChecked /> Sim</label> <label className="ml-4"><input type="radio" name="permite_levantamento" value="nao" /> Não</label></fieldset>
          <div className="grid gap-4 sm:grid-cols-2"><div><label className="mb-1 block text-sm font-semibold" htmlFor="provincia">Província</label><input id="provincia" name="provincia" required defaultValue={company.province ?? ''} className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div><div><label className="mb-1 block text-sm font-semibold" htmlFor="municipio">Município</label><input id="municipio" name="municipio" defaultValue={company.city ?? ''} className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div></div>
          <div><label className="mb-1 block text-sm font-semibold" htmlFor="ponto">Ponto de referência da loja</label><input id="ponto" name="ponto_referencia" className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div>
          <div><label className="mb-1 block text-sm font-semibold" htmlFor="descricao">Descrição completa</label><textarea id="descricao" name="descricao" rows={6} required minLength={10} className="w-full rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800" /></div>
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-card-border bg-white/95 p-4 backdrop-blur dark:bg-neutral-900/95"><FormSubmitButton pendingText="A publicar produto…" className="mx-auto block w-full max-w-2xl rounded-lg bg-orange-500 px-6 py-4 text-base font-semibold text-ink disabled:cursor-wait disabled:opacity-60">Publicar produto</FormSubmitButton></div>
        </FormularioRascunho>
      </div>
    </section>
  </MainLayout>
}
