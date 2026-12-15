import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { criarPedidoProduto } from '@/lib/actions/pedidos-produtos'
import { MainLayout } from '@/components/layout/MainLayout'

export default async function FazerPedidoProdutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/produto/'+encodeURIComponent(slug)+'/pedido')
  const supabase = await createSupabaseServerClient()
  const { data: produto } = await supabase.from('produtos_publicos').select('id,titulo,preco,preco_promocional,quantidade_stock,disponibilidade,faz_entrega,custo_entrega,permite_levantamento,empresa_nome').eq('slug',slug).maybeSingle()
  if (!produto) notFound()
  const { data: profile } = await supabase.from('profiles').select('nome,telefone,account_type,is_active').eq('id',user.id).maybeSingle()
  if (profile?.account_type !== 'cliente' || profile.is_active !== true) redirect('/conta')
  const preco = Number(produto.preco_promocional ?? produto.preco ?? 0)
  return <MainLayout><section className="min-h-screen bg-cream px-4 py-8 pb-28 dark:bg-navy-dark"><div className="mx-auto max-w-xl">
    <Link href={'/produto/'+slug} className="text-sm font-semibold text-orange-600">← Voltar</Link><h1 className="mt-4 text-3xl font-bold text-ink dark:text-cream">Confirmar pedido</h1>
    <div className="mt-5 rounded-2xl bg-white p-4 dark:bg-neutral-800"><p className="font-bold">{produto.titulo}</p><p className="text-sm text-neutral-500">{produto.empresa_nome}</p><p className="mt-2 text-xl font-bold text-orange-600">{new Intl.NumberFormat('pt-AO').format(preco)} Kz</p></div>
    <form action={criarPedidoProduto} className="mt-5 space-y-4">
      <input type="hidden" name="produto_id" value={produto.id}/>
      <div><label className="mb-1 block text-sm font-semibold" htmlFor="quantidade">Quantidade</label><input id="quantidade" name="quantidade" type="number" min="1" max="99" defaultValue="1" required className="w-full rounded-xl border border-card-border bg-white p-3 dark:bg-neutral-800"/></div>
      <fieldset><legend className="mb-2 text-sm font-semibold">Como pretende receber?</legend><div className="grid grid-cols-2 gap-3"><label className="rounded-xl border border-card-border bg-white p-3 dark:bg-neutral-800"><input type="radio" name="modo_recebimento" value="levantamento" defaultChecked={produto.permite_levantamento}/><span className="ml-2 font-semibold">Levantar na loja</span></label><label className="rounded-xl border border-card-border bg-white p-3 dark:bg-neutral-800"><input type="radio" name="modo_recebimento" value="entrega" disabled={!produto.faz_entrega}/><span className="ml-2 font-semibold">Entrega</span></label></div>{!produto.faz_entrega && <p className="mt-1 text-xs text-neutral-500">Este produto não tem entrega disponível.</p>}</fieldset>
      <div className="space-y-3 rounded-xl bg-white p-4 dark:bg-neutral-800"><h2 className="font-bold">Dados para entrega (preencha se escolher entrega)</h2><input name="endereco" placeholder="Endereço completo" className="w-full rounded-lg border p-3 dark:bg-neutral-900"/><input name="bairro" placeholder="Bairro" className="w-full rounded-lg border p-3 dark:bg-neutral-900"/><input name="ponto_referencia" placeholder="Ponto de referência" className="w-full rounded-lg border p-3 dark:bg-neutral-900"/><input name="telefone" defaultValue={profile.telefone ?? ''} placeholder="Telefone de contacto" required className="w-full rounded-lg border p-3 dark:bg-neutral-900"/></div>
      <div><label className="mb-1 block text-sm font-semibold" htmlFor="pagamento">Forma de pagamento</label><select id="pagamento" name="preferencia_pagamento" className="w-full rounded-xl border border-card-border bg-white p-3 dark:bg-neutral-800"><option value="multicaixa_express">Multicaixa Express</option><option value="tpa">TPA</option><option value="cash">Cash</option><option value="transferencia">Transferência</option></select></div>
      <div><label className="mb-1 block text-sm font-semibold" htmlFor="obs">Observações</label><textarea id="obs" name="observacoes" rows={3} maxLength={1000} className="w-full rounded-xl border border-card-border bg-white p-3 dark:bg-neutral-800"/></div>
      <div className="rounded-xl bg-white p-4 text-sm dark:bg-neutral-800"><p>Produto: {new Intl.NumberFormat('pt-AO').format(preco)} Kz por unidade</p><p>Entrega: taxa confirmada pela loja conforme o modo escolhido</p><p className="mt-2 font-bold">O total final será calculado e validado no servidor.</p></div>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-card-border bg-white/95 p-4 backdrop-blur dark:bg-neutral-900/95"><button type="submit" className="mx-auto block w-full max-w-xl rounded-xl bg-orange-500 p-4 font-bold text-ink">Confirmar pedido</button></div>
    </form>
  </div></section></MainLayout>
}
