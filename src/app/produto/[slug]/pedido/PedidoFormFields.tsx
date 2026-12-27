'use client'

import { useState } from 'react'
import { formatCurrency } from '@/lib/utils'

type Props = { allowPickup: boolean; allowDelivery: boolean; price: number; deliveryFee: number }

export function PedidoFormFields({ allowPickup, allowDelivery, price, deliveryFee }: Props) {
  const [quantity, setQuantity] = useState(1)
  const [mode, setMode] = useState<'levantamento'|'entrega'>(allowPickup ? 'levantamento' : 'entrega')
  const safeMode = mode === 'entrega' && !allowDelivery ? 'levantamento' : mode
  const subtotal = price * quantity
  const fee = safeMode === 'entrega' ? deliveryFee : 0
  return <>
    <div><span className="mb-1 block text-sm font-semibold">Quantidade</span><div className="flex items-center justify-center gap-4 rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><button type="button" aria-label="Diminuir quantidade" disabled={quantity<=1} onClick={()=>setQuantity(v=>Math.max(1,v-1))} className="h-10 w-10 rounded-lg bg-neutral-100 text-xl font-semibold disabled:opacity-40 dark:bg-neutral-700">−</button><input aria-label="Quantidade" name="quantidade" type="number" min="1" max="99" value={quantity} onChange={e=>setQuantity(Math.min(99,Math.max(1,Number(e.target.value)||1)))} className="w-20 border-0 bg-transparent text-center text-xl font-semibold" required/><button type="button" aria-label="Aumentar quantidade" disabled={quantity>=99} onClick={()=>setQuantity(v=>Math.min(99,v+1))} className="h-10 w-10 rounded-lg bg-neutral-100 text-xl font-semibold disabled:opacity-40 dark:bg-neutral-700">+</button></div></div>
    <fieldset><legend className="mb-2 text-sm font-semibold">Como pretende receber?</legend><div className="grid grid-cols-2 gap-3">{allowPickup && <label className="rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><input type="radio" name="modo_recebimento" value="levantamento" checked={safeMode==='levantamento'} onChange={()=>setMode('levantamento')}/><span className="ml-2 font-semibold">Levantar na loja</span></label>}{allowDelivery && <label className="rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><input type="radio" name="modo_recebimento" value="entrega" checked={safeMode==='entrega'} onChange={()=>setMode('entrega')}/><span className="ml-2 font-semibold">Entrega</span></label>}</div></fieldset>
    {safeMode==='entrega' ? <div className="space-y-3 rounded-lg bg-white p-4 dark:bg-neutral-800"><h2 className="font-semibold">Endereço de entrega</h2><input name="endereco" placeholder="Endereço completo" required className="w-full rounded-lg border p-3 dark:bg-neutral-900"/><input name="bairro" placeholder="Bairro" required className="w-full rounded-lg border p-3 dark:bg-neutral-900"/><input name="ponto_referencia" placeholder="Ponto de referência" className="w-full rounded-lg border p-3 dark:bg-neutral-900"/></div> : <div className="rounded-lg bg-white p-4 text-sm dark:bg-neutral-800"><h2 className="font-semibold">Levantamento na loja</h2><p>O endereço e horário serão confirmados pela loja após aceitar o pedido.</p></div>}
    <div className="rounded-lg bg-white p-4 text-sm dark:bg-neutral-800"><p className="flex justify-between"><span>Produto ({quantity})</span><strong>{formatCurrency(subtotal)}</strong></p><p className="mt-1 flex justify-between"><span>Taxa de entrega</span><strong>{formatCurrency(fee)}</strong></p><p className="mt-3 flex justify-between border-t border-card-border pt-3 text-base"><span>Total estimado</span><strong>{formatCurrency(subtotal+fee)}</strong></p><p className="mt-2 text-xs text-neutral-500">O valor final é recalculado e validado no servidor no momento da confirmação.</p></div>
  </>
}
