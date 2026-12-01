'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
);

type Produto = {
  id: string;
  titulo: string;
  preco: number | null;
  preco_promocional: number | null;
  preco_tipo: string;
  quantidade_stock: number | null;
  disponibilidade: string;
  faz_entrega: boolean;
  custo_entrega: number | null;
  tempo_entrega: string | null;
  permite_levantamento: boolean;
  company_id: string;
  empresa_nome: string;
  empresa_bairro: string | null;
  empresa_whatsapp: string | null;
  rua: string | null;
  referencia_localizacao: string | null;
};

const pagamentos = [
  { valor: 'multicaixa_express', rotulo: 'Multicaixa Express' },
  { valor: 'tpa', rotulo: 'TPA' },
  { valor: 'cash', rotulo: 'Cash' },
  { valor: 'transferencia', rotulo: 'Transferência' },
];

export default function FazerPedidoForm({ produto, imagem }: { produto: Produto; imagem: string | null }) {
  const router = useRouter();
  const [quantidade, setQuantidade] = useState(1);
  const [modoRecebimento, setModoRecebimento] = useState(produto.faz_entrega ? 'entrega' : 'levantamento');
  const [form, setForm] = useState({
    nome: '',
    telefone: '',
    endereco: '',
    bairro: '',
    pontoReferencia: '',
    preferenciaPagamento: 'cash',
    observacoes: '',
  });
  const [erro, setErro] = useState<string | null>(null);
  const [aEnviar, setAEnviar] = useState(false);

  const precoUnitario = produto.preco_promocional ?? produto.preco ?? 0;
  const subtotal = precoUnitario * quantidade;
  const taxaEntrega = modoRecebimento === 'entrega' ? produto.custo_entrega ?? 0 : 0;
  const total = subtotal + taxaEntrega;

  function actualizar<K extends keyof typeof form>(campo: K, valor: string) {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  }

  async function confirmarPedido(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);

    if (!form.nome.trim()) {
      setErro('Indique o seu nome.');
      return;
    }

    if (!form.telefone.trim()) {
      setErro('Indique o seu número de WhatsApp.');
      return;
    }

    if (modoRecebimento === 'entrega' && !form.endereco.trim()) {
      setErro('Indique o endereço de entrega.');
      return;
    }

    setAEnviar(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      const { data: pedido, error } = await supabase
        .from('pedidos_produto')
        .insert({
          produto_id: produto.id,
          empresa_id: produto.company_id,
          cliente_id: user?.id ?? null,
          nome_cliente: form.nome.trim(),
          telefone: form.telefone.trim(),
          quantidade,
          modo_recebimento: modoRecebimento,
          endereco: modoRecebimento === 'entrega' ? form.endereco.trim() : null,
          bairro: modoRecebimento === 'entrega' ? form.bairro.trim() || null : null,
          ponto_referencia: modoRecebimento === 'entrega' ? form.pontoReferencia.trim() || null : null,
          preferencia_pagamento: form.preferenciaPagamento,
          observacoes: form.observacoes.trim() || null,
          subtotal,
          taxa_entrega: taxaEntrega,
          total,
          estado: 'enviado',
        })
        .select('id')
        .single();

      if (error || !pedido) {
        setErro('Não foi possível enviar o pedido. Tente novamente.');
        return;
      }

      router.push(`/pedidos/${pedido.id}`);
    } catch {
      setErro('Ocorreu um erro inesperado. Tente novamente.');
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <main className="min-h-screen bg-cream pb-32 dark:bg-navy-dark">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <a href={`/produto/${produto.id}`} className="text-sm text-neutral-500 hover:text-orange-500 dark:text-cream-text/70">
          ← Voltar
        </a>

        <h1 className="mt-4 text-3xl font-bold text-ink dark:text-cream">Confirmar pedido</h1>

        <form onSubmit={confirmarPedido} className="mt-6 space-y-6">
          <Card variant="liquid" padding="lg" className="border-card-border">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-neutral-100 dark:bg-neutral-700">
                {imagem && <img src={imagem} alt={produto.titulo} className="h-full w-full object-cover" />}
              </div>
              <div>
                <p className="font-bold text-ink dark:text-cream">{produto.titulo}</p>
                <p className="text-sm text-neutral-600 dark:text-cream-text">{produto.empresa_nome}</p>
                <p className="mt-1 font-bold text-orange-600 dark:text-orange-400">{formatCurrency(precoUnitario)} Kz</p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-4">
              <button type="button" onClick={() => setQuantidade((valor) => Math.max(1, valor - 1))} className="h-12 w-12 rounded-xl border border-card-border bg-white/70 text-xl dark:bg-neutral-800/70 dark:text-cream">-</button>
              <span className="w-12 text-center text-xl font-bold text-ink dark:text-cream">{quantidade}</span>
              <button type="button" onClick={() => setQuantidade((valor) => valor + 1)} className="h-12 w-12 rounded-xl border border-card-border bg-white/70 text-xl dark:bg-neutral-800/70 dark:text-cream">+</button>
            </div>
          </Card>

          <Card variant="liquid" padding="lg" className="space-y-4 border-card-border">
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setModoRecebimento('levantamento')} className={`rounded-xl border px-4 py-4 text-sm font-bold ${modoRecebimento === 'levantamento' ? 'border-orange-500 bg-orange-500 text-white' : 'border-card-border bg-white/70 dark:bg-neutral-800/70 dark:text-cream'}`}>Levantar na loja</button>
              <button type="button" onClick={() => setModoRecebimento('entrega')} disabled={!produto.faz_entrega} className={`rounded-xl border px-4 py-4 text-sm font-bold disabled:opacity-50 ${modoRecebimento === 'entrega' ? 'border-orange-500 bg-orange-500 text-white' : 'border-card-border bg-white/70 dark:bg-neutral-800/70 dark:text-cream'}`}>Entrega</button>
            </div>

            {modoRecebimento === 'entrega' && (
              <div className="space-y-3">
                <input value={form.endereco} onChange={(evento) => actualizar('endereco', evento.target.value)} placeholder="Endereço completo" className="w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream" />
                <input value={form.bairro} onChange={(evento) => actualizar('bairro', evento.target.value)} placeholder="Bairro" className="w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream" />
                <input value={form.pontoReferencia} onChange={(evento) => actualizar('pontoReferencia', evento.target.value)} placeholder="Ponto de referência" className="w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream" />
              </div>
            )}

            {modoRecebimento === 'levantamento' && (
              <p className="rounded-xl bg-white/70 p-4 text-sm text-neutral-600 dark:bg-neutral-800/70 dark:text-cream-text">
                Levantamento: {[produto.rua, produto.empresa_bairro, produto.referencia_localizacao].filter(Boolean).join(', ') || 'Local a combinar com a empresa'}
              </p>
            )}
          </Card>

          <Card variant="liquid" padding="lg" className="space-y-4 border-card-border">
            <input value={form.nome} onChange={(evento) => actualizar('nome', evento.target.value)} placeholder="O seu nome" className="w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream" required />
            <input value={form.telefone} onChange={(evento) => actualizar('telefone', evento.target.value)} placeholder="WhatsApp" className="w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream" required />

            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Preferência de pagamento</label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {pagamentos.map((opcao) => (
                  <button key={opcao.valor} type="button" onClick={() => actualizar('preferenciaPagamento', opcao.valor)} className={`rounded-xl border px-3 py-3 text-xs font-semibold ${form.preferenciaPagamento === opcao.valor ? 'border-orange-500 bg-orange-500 text-white' : 'border-card-border bg-white/70 dark:bg-neutral-800/70 dark:text-cream'}`}>
                    {opcao.rotulo}
                  </button>
                ))}
              </div>
            </div>

            <textarea value={form.observacoes} onChange={(evento) => actualizar('observacoes', evento.target.value)} rows={3} placeholder="Observações (opcional)" className="w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream" />
          </Card>

          <Card variant="liquid" padding="lg" className="border-card-border">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-neutral-600 dark:text-cream-text">Produto</span><span className="font-semibold text-ink dark:text-cream">{formatCurrency(subtotal)} Kz</span></div>
              <div className="flex justify-between"><span className="text-neutral-600 dark:text-cream-text">Entrega</span><span className="font-semibold text-ink dark:text-cream">{formatCurrency(taxaEntrega)} Kz</span></div>
              <div className="flex justify-between border-t border-card-border pt-2"><span className="font-bold text-ink dark:text-cream">Total</span><span className="font-bold text-orange-600 dark:text-orange-400">{formatCurrency(total)} Kz</span></div>
            </div>
          </Card>

          {erro && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">{erro}</p>}

          <div className="fixed inset-x-0 bottom-0 border-t border-card-border bg-white/90 p-4 backdrop-blur dark:bg-neutral-900/90">
            <div className="mx-auto max-w-2xl">
              <button type="submit" disabled={aEnviar} className="w-full rounded-xl bg-orange-500 px-6 py-4 text-base font-bold text-white disabled:opacity-60">
                {aEnviar ? 'A enviar...' : `Confirmar pedido · ${formatCurrency(total)} Kz`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
