import Link from 'next/link'
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import Image from 'next/image'
import { notFound, redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { criarPedidoProduto } from '@/lib/actions/pedidos-produtos'
import { PedidoFormFields } from './PedidoFormFields'
import { MainLayout } from '@/components/layout/MainLayout'

export default async function FazerPedidoProdutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/produto/' + encodeURIComponent(slug) + '/pedido')
  const supabase = await createSupabaseServerClient()
  const { data: produto } = await supabase.from('produtos_publicos').select('id,titulo,preco,preco_promocional,quantidade_stock,disponibilidade,faz_entrega,custo_entrega,permite_levantamento,empresa_nome,empresa_bairro,provincia,municipio,horario_atendimento').eq('slug',slug).maybeSingle()
  if (!produto) notFound()
  const { data: profile } = await supabase.from('profiles').select('nome,telefone,account_type,is_active').eq('id',user.id).maybeSingle()
  if (!profile || profile.account_type !== 'cliente' || profile.is_active !== true) {
    const accountType = profile?.account_type === 'empresa'
      ? 'empresa'
      : profile?.account_type === 'profissional'
        ? 'profissional'
        : profile?.account_type === 'cliente'
          ? 'cliente'
          : null
    const title = !profile
      ? 'Não foi possível validar a sua conta'
      : profile.is_active !== true
        ? 'A sua conta está inactiva'
        : 'Esta conta não está configurada como cliente'
    const message = !profile
      ? 'Não encontrámos um perfil activo associado à sua sessão. Por segurança, não podemos aceitar o pedido neste momento.'
      : profile.is_active !== true
        ? 'A sua conta precisa de estar activa para fazer pedidos. Contacte o apoio NegóMapa para verificar o estado da conta.'
        : `A conta está registada como ${accountType === 'empresa' ? 'empresa' : accountType === 'profissional' ? 'profissional' : 'cliente'}, mas os pedidos de produtos estão disponíveis apenas para contas de cliente activas. Não alterámos o tipo da sua conta.`
    return (
      <MainLayout>
        <section className="min-h-[60vh] bg-cream px-4 py-12 dark:bg-navy-dark">
          <div className="mx-auto max-w-xl rounded-2xl border border-card-border bg-white p-6 dark:bg-neutral-800">
            <p className="text-sm font-semibold text-orange-600">Pedido não iniciado</p>
            <h1 className="mt-2 text-2xl font-bold text-ink dark:text-cream">{title}</h1>
            <p role="alert" className="mt-3 text-sm leading-6 text-neutral-600 dark:text-cream-text">{message}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href={'/produto/' + slug} className="rounded-xl bg-orange-500 px-5 py-3 text-center font-semibold text-ink">Voltar ao produto</Link>
              <Link href="/conta/configuracoes#contactar-administrador" className="rounded-xl border border-card-border px-5 py-3 text-center font-semibold text-ink dark:text-cream">Contactar apoio</Link>
            </div>
          </div>
        </section>
      </MainLayout>
    )
  }
  const { data: imagemProduto } = await supabase.from('produto_imagens_publicas').select('url').eq('produto_id',produto.id).order('ordem').limit(1).maybeSingle()
  const { data: imagemAssinada } = imagemProduto?.url ? await supabase.storage.from('produtos').createSignedUrl(imagemProduto.url, 60 * 60) : { data: null }
  const preco = Number(produto.preco_promocional ?? produto.preco ?? 0)
  return <MainLayout><section className="min-h-screen bg-cream px-4 py-8 pb-28 dark:bg-navy-dark"><div className="mx-auto max-w-xl">
    <Link href={'/produto/'+slug} className="text-sm font-semibold text-orange-600">← Voltar</Link><h1 className="mt-4 text-3xl font-bold text-ink dark:text-cream">Confirmar pedido</h1>
    <div className="mt-5 flex items-center gap-4 rounded-2xl bg-white p-4 dark:bg-neutral-800">{imagemAssinada?.signedUrl ? <Image src={imagemAssinada.signedUrl} alt={produto.titulo} width={96} height={96} className="h-24 w-24 shrink-0 rounded-xl object-cover"/> : <div className="grid h-24 w-24 shrink-0 place-items-center rounded-xl bg-neutral-100 text-3xl dark:bg-neutral-700" aria-hidden="true">🛍</div>}<div className="min-w-0"><p className="font-bold">{produto.titulo}</p><p className="text-sm text-neutral-500">{produto.empresa_nome}</p>{produto.permite_levantamento && <div className="mt-2 rounded-lg bg-neutral-50 p-3 text-sm dark:bg-neutral-900"><strong>Levantamento na loja</strong><p>{[produto.empresa_bairro,produto.municipio,produto.provincia].filter(Boolean).join(" · ") || "Endereço a confirmar com a loja"}</p><p>{produto.horario_atendimento || "Horário a confirmar com a loja"}</p></div>}<p className="mt-2 text-xl font-bold text-orange-600">{new Intl.NumberFormat('pt-AO').format(preco)} Kz</p></div></div>
    <form action={criarPedidoProduto} className="mt-5 space-y-4">
      <input type="hidden" name="produto_id" value={produto.id}/>
      <PedidoFormFields allowPickup={produto.permite_levantamento} allowDelivery={produto.faz_entrega} price={preco} deliveryFee={Number(produto.custo_entrega ?? 0)} />
      <div><label className="mb-1 block text-sm font-semibold" htmlFor="telefone">Telefone de contacto</label><input id="telefone" name="telefone" defaultValue={profile.telefone ?? ''} placeholder="Telefone" required className="w-full rounded-xl border border-card-border bg-white p-3 dark:bg-neutral-800"/></div>
      <fieldset><legend className="mb-2 text-sm font-semibold">Pagamento</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[{value:"multicaixa_express",label:"Multicaixa Express"},{value:"tpa",label:"TPA"},{value:"cash",label:"Cash"},{value:"transferencia",label:"Transferência"}].map((p,i)=><label key={p.value} className="rounded-xl border border-card-border bg-white p-3 text-sm dark:bg-neutral-800"><input type="radio" name="preferencia_pagamento" value={p.value} defaultChecked={i===0}/><span className="ml-2 font-semibold">{p.label}</span></label>)}</div></fieldset>
      <div><label className="mb-1 block text-sm font-semibold" htmlFor="obs">Observações</label><textarea id="obs" name="observacoes" rows={3} maxLength={1000} className="w-full rounded-xl border border-card-border bg-white p-3 dark:bg-neutral-800"/></div>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-card-border bg-white/95 p-4 backdrop-blur dark:bg-neutral-900/95"><FormSubmitButton pendingText="A confirmar pedido…" className="mx-auto block w-full max-w-xl rounded-xl bg-orange-500 p-4 font-bold text-ink disabled:cursor-wait disabled:opacity-60">Confirmar pedido</FormSubmitButton></div>
    </form>
  </div></section></MainLayout>
}
