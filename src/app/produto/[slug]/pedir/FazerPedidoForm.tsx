'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase-browser';
import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';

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

const campo = 'w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream';

export default function FazerPedidoForm({ produto, slug, userId, imagem }: { produto: Produto; slug: string; userId: string; imagem: string | null }) {
  const router = useRouter();
  const chaveRascunho = `pedido-rascunho-${slug}`;
  const aceitaEntrega = produto.faz_entrega;
  const aceitaLevantamento = produto.permite_levantamento;
  const modoInicial = aceitaEntrega ? 'entrega' : 'levantamento';
  const maxQuantidade = produto.quantidade_stock && produto.quantidade_stock > 0 ? produto.quantidade_stock : 99;

  const [quantidade, setQuantidade] = useState(1);
  const [modoRecebimento, setModoRecebimento] = useState(modoInicial);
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
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    try {
      const guardado = sessionStorage.getItem(chaveRascunho);
      if (guardado) {
        const dados = JSON.parse(guardado);
        if (dados.form) setForm((actual) => ({ ...actual, ...dados.form }));
        if (dados.quantidade) setQuantidade(Math.min(Math.max(1, Number(dados.quantidade)), maxQuantidade));
        if (dados.modoRecebimento === 'entrega' && aceitaEntrega) setModoRecebimento('entrega');
        if (dados.modoRecebimento === 'levantamento' && aceitaLevantamento) setModoRecebimento('levantamento');
      }
    } catch {}
    setCarregado(true);
  }, [chaveRascunho, maxQuantidade, aceitaEntrega, aceitaLevantamento]);

  useEffect(() => {
    if (!carregado) return;
    try {
      sessionStorage.setItem(chaveRascunho, JSON.stringify({ form, quantidade, modoRecebimento }));
    } catch {}
  }, [carregado, chaveRascunho, form, quantidade, modoRecebimento]);

  const precoUnitario = produto.preco_promocional ?? produto.preco ?? 0;
  const subtotal = precoUnitario * quantidade;
  const taxaEntrega = modoRecebimento === 'entrega' ? produto.custo_entrega ?? 0 : 0;
  const total = subtotal + taxaEntrega;
  const semModoDisponivel = !aceitaEntrega && !aceitaLevantamento;

  function actualizar<K extends keyof typeof form>(chave: K, valor: string) {
    setForm((actual) => ({ ...actual, [chave]: valor }));
  }

  async function confirmarPedido(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);

    if (produto.preco_tipo === 'sob_consulta' || !precoUnitario) {
      setErro('Este produto tem preço sob consulta. Contacte a loja pelo WhatsApp.');
      return;
    }
    if (semModoDisponivel) {
      setErro('A loja não tem entrega nem levantamento disponíveis.');
      return;
    }
    if (form.nome.trim().length < 2) {
      setErro('Indique o seu nome.');
      return;
    }
    if (form.telefone.replace(/\D/g, '').length < 9) {
      setErro('Indique um número de WhatsApp válido.');
      return;
    }
    if (modoRecebimento === 'entrega' && !form.endereco.trim()) {
      setErro('Indique o endereço de entrega.');
      return;
    }

    setAEnviar(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const { data: pedido, error } = await supabase
        .from('pedidos_produto')
        .insert({
          produto_id: produto.id,
          empresa_id: produto.company_id,
          cliente_id: userId,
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

      try {
        sessionStorage.removeItem(chaveRascunho);
      } catch {}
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
        <Link href={`/produto/${slug}`} className="text-sm text-neutral-500 hover:text-orange-500 dark:text-cream-text/70">
          ← Voltar
        </Link>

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
                <p className="mt-1 font-bold text-orange-600 dark:text-orange-400">{formatCurrency(precoUnitario)}</p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-4">
              <button type="button" aria-label="Diminuir quantidade" onClick={() => setQuantidade((valor) => Math.max(1, valor - 1))} className="h-12 w-12 rounded-xl border border-card-border bg-white/70 text-xl dark:bg-neutral-800/70 dark:text-cream">-</button>
              <span className="w-12 text-center text-xl font-bold text-ink dark:text-cream">{quantidade}</span>
              <button type="button" aria-label="Aumentar quantidade" onClick={() => setQuantidade((valor) => Math.min(maxQuantidade, valor + 1))} className="h-12 w-12 rounded-xl border border-card-border bg-white/70 text-xl dark:bg-neutral-800/70 dark:text-cream">+</button>
            </div>
            {produto.quantidade_stock && produto.quantidade_stock > 0 ? (
              <p className="mt-2 text-center text-xs text-neutral-500 dark:text-cream-text">{produto.quantidade_stock} em stock</p>
            ) : null}
          </Card>

          <Card variant="liquid" padding="lg" className="space-y-4 border-card-border">
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setModoRecebimento('levantamento')} disabled={!aceitaLevantamento} className={`rounded-xl border px-4 py-4 text-sm font-bold disabled:opacity-50 ${modoRecebimento === 'levantamento' ? 'border-orange-500 bg-orange-500 text-white' : 'border-card-border bg-white/70 dark:bg-neutral-800/70 dark:text-cream'}`}>Levantar na loja</button>
              <button type="button" onClick={() => setModoRecebimento('entrega')} disabled={!aceitaEntrega} className={`rounded-xl border px-4 py-4 text-sm font-bold disabled:opacity-50 ${modoRecebimento === 'entrega' ? 'border-orange-500 bg-orange-500 text-white' : 'border-card-border bg-white/70 dark:bg-neutral-800/70 dark:text-cream'}`}>Entrega</button>
            </div>

            {modoRecebimento === 'entrega' && (
              <div className="space-y-3">
                {produto.tempo_entrega && <p className="text-xs text-neutral-500 dark:text-cream-text">Tempo de entrega: {produto.tempo_entrega}</p>}
                <input value={form.endereco} onChange={(evento) => actualizar('endereco', evento.target.value)} placeholder="Endereço completo" autoComplete="street-address" className={campo} />
                <input value={form.bairro} onChange={(evento) => actualizar('bairro', evento.target.value)} placeholder="Bairro" className={campo} />
                <input value={form.pontoReferencia} onChange={(evento) => actualizar('pontoReferencia', evento.target.value)} placeholder="Ponto de referência" className={campo} />
              </div>
            )}

            {modoRecebimento === 'levantamento' && (
              <p className="rounded-xl bg-white/70 p-4 text-sm text-neutral-600 dark:bg-neutral-800/70 dark:text-cream-text">
                Levantamento: {[produto.rua, produto.empresa_bairro, produto.referencia_localizacao].filter(Boolean).join(', ') || 'Local a combinar com a empresa'}
              </p>
            )}
          </Card>

          <Card variant="liquid" padding="lg" className="space-y-4 border-card-border">
            <input value={form.nome} onChange={(evento) => actualizar('nome', evento.target.value)} placeholder="O seu nome" autoComplete="name" className={campo} required />
            <input value={form.telefone} onChange={(evento) => actualizar('telefone', evento.target.value)} placeholder="WhatsApp" type="tel" inputMode="tel" autoComplete="tel" className={campo} required />

            <div>
              <label className="block text-sm font-semibold text-ink dark:text-cream">Preferência de pagamento</label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {pagamentos.map((opcao) => (
                  <button key={opcao.valor} type="button" onClick={() => actualizar('preferenciaPagamento', opcao.valor)} className={`rounded-xl border px-3 py-3 text-xs font-semibold ${form.preferenciaPagamento === opcao.valor ? 'border-orange-500 bg-orange-500 text-white' : 'border-card-border bg-white/70 dark:bg-neutral-800/70 dark:text-cream'}`}>
                    {opcao.rotulo}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-neutral-500 dark:text-cream-text">O pagamento é combinado com a loja. Não é cobrado nada agora.</p>
            </div>

            <textarea value={form.observacoes} onChange={(evento) => actualizar('observacoes', evento.target.value)} rows={3} placeholder="Observações (opcional)" className={campo} />
          </Card>

          <Card variant="liquid" padding="lg" className="border-card-border">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-neutral-600 dark:text-cream-text">Produto</span><span className="font-semibold text-ink dark:text-cream">{formatCurrency(subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-600 dark:text-cream-text">Entrega</span><span className="font-semibold text-ink dark:text-cream">{formatCurrency(taxaEntrega)}</span></div>
              <div className="flex justify-between border-t border-card-border pt-2"><span className="font-bold text-ink dark:text-cream">Total</span><span className="font-bold text-orange-600 dark:text-orange-400">{formatCurrency(total)}</span></div>
            </div>
          </Card>

          {erro && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">{erro}</p>}

          <div className="fixed inset-x-0 bottom-0 border-t border-card-border bg-white/90 p-4 backdrop-blur dark:bg-neutral-900/90">
            <div className="mx-auto max-w-2xl">
              <button type="submit" disabled={aEnviar || semModoDisponivel} className="w-full rounded-xl bg-orange-500 px-6 py-4 text-base font-bold text-white disabled:opacity-60">
                {aEnviar ? 'A enviar...' : `Confirmar pedido · ${formatCurrency(total)}`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
