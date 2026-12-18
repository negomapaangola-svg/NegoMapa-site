'use client';

import { useEffect, useState, useTransition, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { SettingsSheet } from '@/components/ui/CatalogComponents';
import { OPCOES_DISPONIBILIDADE, OPCOES_PRECO, OPCOES_FAZ_ENTREGA, hrefDescobrir, type ParamsDescobrir } from '@/lib/descobrir/params';
import type { CategoriaDescobrir } from '@/lib/descobrir/buscar-servicos';

export function FiltrosProdutosSheet({ params, categorias }: { params: ParamsDescobrir; categorias: CategoriaDescobrir[] }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [categoria, setCategoria] = useState(params.categoria);
  const [bairro, setBairro] = useState(params.bairro);
  const [preco, setPreco] = useState(params.preco);
  const [disponibilidade, setDisponibilidade] = useState(params.disponibilidade);
  const [fazEntrega, setFazEntrega] = useState(params.faz_entrega);
  useEffect(() => {
    setCategoria(params.categoria);
    setBairro(params.bairro);
    setPreco(params.preco);
    setDisponibilidade(params.disponibilidade);
    setFazEntrega(params.faz_entrega);
  }, [params.categoria, params.bairro, params.preco, params.disponibilidade, params.faz_entrega]);
  const ativos = [params.categoria, params.bairro, params.preco, params.disponibilidade, params.faz_entrega].filter(Boolean).length;

  function aplicar(event: MouseEvent<HTMLButtonElement>) {
    const href = hrefDescobrir(params, { categoria, bairro: bairro.trim(), preco, disponibilidade, faz_entrega: fazEntrega, pagina: 1 });
    startTransition(() => router.push(href, { scroll: false }));
    const sheet = event.currentTarget.closest('details');
    if (sheet) sheet.open = false;
  }

  return (
    <SettingsSheet title="Filtrar" activeCount={ativos} className="shrink-0" >
      <div className="grid gap-4">
        <div>
          <label htmlFor="filtro-produto-categoria" className="mb-1 block text-sm font-semibold">Categoria</label>
          <select id="filtro-produto-categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} className="min-h-12 w-full rounded-xl border border-card-border bg-white px-3 dark:bg-neutral-800">
            <option value="">Todas as categorias</option>
            {categorias.map((item) => <option key={item.id} value={item.slug}>{item.nome}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="filtro-produto-bairro" className="mb-1 block text-sm font-semibold">Bairro</label>
          <input id="filtro-produto-bairro" value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Ex.: São José" className="min-h-12 w-full rounded-xl border border-card-border bg-white px-3 dark:bg-neutral-800" />
        </div>
        <div>
          <label htmlFor="filtro-produto-preco" className="mb-1 block text-sm font-semibold">Faixa de preço</label>
          <select id="filtro-produto-preco" value={preco} onChange={(e) => setPreco(e.target.value)} className="min-h-12 w-full rounded-xl border border-card-border bg-white px-3 dark:bg-neutral-800">
            {OPCOES_PRECO.map((item) => <option key={item.valor || 'todos'} value={item.valor}>{item.rotulo}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="filtro-produto-disponibilidade" className="mb-1 block text-sm font-semibold">Disponibilidade</label>
          <select id="filtro-produto-disponibilidade" value={disponibilidade} onChange={(e) => setDisponibilidade(e.target.value)} className="min-h-12 w-full rounded-xl border border-card-border bg-white px-3 dark:bg-neutral-800">
            {OPCOES_DISPONIBILIDADE.map((item) => <option key={item.valor || 'todas'} value={item.valor}>{item.rotulo}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="filtro-produto-entrega" className="mb-1 block text-sm font-semibold">Com entrega</label>
          <select id="filtro-produto-entrega" value={fazEntrega} onChange={(e) => setFazEntrega(e.target.value)} className="min-h-12 w-full rounded-xl border border-card-border bg-white px-3 dark:bg-neutral-800">
            {OPCOES_FAZ_ENTREGA.map((item) => <option key={item.valor || 'todas'} value={item.valor}>{item.rotulo}</option>)}
          </select>
        </div>
        <button type="button" disabled={pendente} onClick={aplicar} className="mt-1 inline-flex min-h-14 w-full items-center justify-center rounded-xl bg-orange-500 px-5 font-bold text-white disabled:opacity-60">{pendente ? 'A aplicar…' : 'Aplicar'}</button>
      </div>
    </SettingsSheet>
  );
}
