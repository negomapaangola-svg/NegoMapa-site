import Link from 'next/link'
import { linkWhatsApp } from '@/lib/telefone';
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import { notFound, redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { avaliarPedidoProduto } from '@/lib/actions/pedidos-produtos'
import { OrderStatusRealtime } from './OrderStatusRealtime'
import { CancelarPedidoProduto } from './CancelarPedidoProduto'
import { MainLayout } from '@/components/layout/MainLayout'

const passosEntrega = ['enviado','aceite','a_preparar','a_caminho','entregue']
const passosLevantamento = ['enviado','aceite','a_preparar','pronto','entregue']
const rotulos: Record<string,string> = { enviado:'Confirmado', aceite:'Aceite', a_preparar:'A preparar', a_caminho:'A caminho', pronto:'Pronto para levantar', entregue:'Entregue', recusado:'Recusado', cancelado:'Cancelado' }

export default async function PedidoProdutoConfirmadoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getUser()
  if (!user) redirect('/login')
  const supabase = await createSupabaseServerClient()
  const { data: p } = await supabase.from('pedidos_produto').select('*,produto:produtos(titulo,slug,tempo_entrega)').eq('id',id).eq('cliente_id',user.id).maybeSingle()
  if (!p) notFound()
  const produto = Array.isArray(p.produto)?p.produto[0]:p.produto
  const { data: empresa } = await supabase.from('produtos_publicos').select('empresa_nome,empresa_whatsapp,empresa_bairro,provincia,municipio').eq('id',p.produto_id).maybeSingle()
  const podeVerLevantamento = p.modo_recebimento === 'levantamento' && ['aceite','a_preparar','pronto','entregue'].includes(p.estado)
  const localizacao = podeVerLevantamento
    ? (await supabase.rpc('obter_localizacao_levantamento_pedido', { p_pedido_id: p.id }).maybeSingle()).data as {
        empresa_nome: string | null
        rua: string | null
        bairro: string | null
        municipio: string | null
        provincia: string | null
        referencia: string | null
        horario_atendimento: string | null
      } | null
    : null
  const mapa = localizacao
    ? [localizacao.rua, localizacao.bairro, localizacao.municipio, localizacao.provincia, localizacao.referencia].filter(Boolean).join(', ')
    : [empresa?.empresa_bairro, empresa?.municipio, empresa?.provincia].filter(Boolean).join(', ')
  const passos = p.modo_recebimento === 'levantamento' ? passosLevantamento : passosEntrega
  const indice = passos.indexOf(p.estado)
  return <MainLayout><section className="min-h-screen bg-white px-4 py-8 dark:bg-navy-dark"><div className="mx-auto max-w-2xl text-center">
    <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-green-100 text-5xl text-green-700">✓</div>
    <h1 className="mt-4 text-2xl font-semibold text-ink dark:text-cream">{p.estado==='entregue'?'Pedido Entregue!':p.estado==='recusado'?'Pedido Recusado':p.estado==='cancelado'?'Pedido Cancelado':'Pedido Confirmado!'}</h1>
    <p className="mt-2 font-semibold">{p.numero_pedido}</p><OrderStatusRealtime pedidoId={p.id}/>
    <div className="mt-6 rounded-lg bg-white p-5 text-left dark:bg-neutral-800"><p className="font-semibold">{produto?.titulo}</p><p>Quantidade: {p.quantidade}</p><p className="mt-2 text-xl font-semibold">{new Intl.NumberFormat('pt-AO').format(Number(p.total))} Kz</p><p className="mt-2 text-sm">Estado actual: {rotulos[p.estado] ?? p.estado}</p><p className="mt-2 text-sm">Previsão: {produto?.tempo_entrega ?? 'A loja confirmará o tempo estimado.'}</p>{p.modo_recebimento === 'levantamento' ? <div className="mt-4 rounded-lg border border-card-border p-3"><h2 className="font-semibold">Levantamento na loja</h2>{localizacao ? <><p className="mt-1 text-sm">{localizacao.empresa_nome}</p><p className="mt-1 text-sm">{[localizacao.rua,localizacao.bairro,localizacao.municipio,localizacao.provincia].filter(Boolean).join(' · ')}</p>{localizacao.referencia && <p className="mt-1 text-sm">Referência: {localizacao.referencia}</p>}<p className="mt-1 text-sm">Horário: {localizacao.horario_atendimento || 'A combinar com a loja'}</p></> : <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">A morada exacta e a referência ficam disponíveis depois de a loja aceitar o pedido.</p>}</div> : null}</div>
    <ol className="my-7 grid grid-cols-5 gap-1 text-xs">{passos.map((s,i)=><li key={s} className={'rounded-lg p-2 '+(indice>=i?'bg-green-100 text-green-800':'bg-neutral-100 text-neutral-500 dark:bg-neutral-800')}>{rotulos[s]}</li>)}</ol>
    {p.estado==='aceite' ? <CancelarPedidoProduto pedidoId={p.id} /> : null}
    {p.estado==='entregue' ? <form action={avaliarPedidoProduto} className="space-y-3 rounded-lg bg-white p-5 text-left dark:bg-neutral-800"><input type="hidden" name="pedido_id" value={p.id}/><h2 className="text-center text-xl font-semibold">Avaliar a loja</h2><fieldset><legend className="block text-sm font-semibold">Classificação</legend><div className="mt-2 flex justify-center gap-3">{[1,2,3,4,5].map(n => <label key={n} className="cursor-pointer text-3xl text-amber-500"><input className="sr-only" type="radio" name="nota" value={n} defaultChecked={n===5}/><span aria-label={`${n} estrelas`}>★</span></label>)}</div></fieldset><textarea name="comentario" maxLength={1000} rows={3} placeholder="Deixe um comentário (opcional)" className="w-full rounded-lg border p-3"/><FormSubmitButton pendingText="A enviar avaliação…" className="w-full rounded-lg bg-orange-500 p-3 font-semibold text-ink disabled:cursor-wait disabled:opacity-60">Enviar avaliação</FormSubmitButton></form> : null}
    <div className="mt-6 grid grid-cols-3 gap-2">{linkWhatsApp(empresa?.empresa_whatsapp) ? <a href={linkWhatsApp(empresa?.empresa_whatsapp) as string} target="_blank" rel="noreferrer" className="rounded-lg bg-green-600 p-3 text-sm font-semibold text-white">WhatsApp</a> : <span className="rounded-lg border border-card-border p-3 text-center text-sm text-neutral-500">WhatsApp indisponível</span>}{mapa ? <a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(mapa)} target="_blank" rel="noreferrer" className="rounded-lg border border-card-border bg-white p-3 text-sm font-semibold dark:bg-neutral-800">Ver no mapa</a> : <span className="rounded-lg border border-card-border p-3 text-center text-sm text-neutral-500">Mapa indisponível</span>}<Link href="/pedidos/produtos" className="rounded-lg bg-orange-700 p-3 text-center text-sm font-semibold text-ink">Meus Pedidos</Link></div>
    <Link href={produto?.slug?'/produto/'+produto.slug:'/descobrir?tipo=produtos'} className="mt-4 inline-block text-sm font-semibold text-orange-700 dark:text-orange-300 underline">Comprar novamente</Link>
  </div></section></MainLayout>
}
