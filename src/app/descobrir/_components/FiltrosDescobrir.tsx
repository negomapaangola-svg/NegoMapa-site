'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PROVINCIAS } from '@/components/home/constants';
import {
  OPCOES_AVALIACAO,
  OPCOES_ENTREGA,
  OPCOES_ESTADO_PRODUTO,
  OPCOES_DISPONIBILIDADE,
  OPCOES_FAZ_ENTREGA,
  OPCOES_PRECO,
  hrefDescobrir,
  type ParamsDescobrir,
} from '@/lib/descobrir/params';
import type { CategoriaDescobrir } from '@/lib/descobrir/buscar-servicos';
import { MosaicoSelect } from '@/components/ui/MosaicoSelect';

interface FiltrosDescobrirProps {
  params: ParamsDescobrir;
  categorias: CategoriaDescobrir[];
  municipios: string[];
}

type FiltroAtivo = { chave: string; rotulo: string; valor: string; remover: Partial<ParamsDescobrir> };

const campoClasse =
  'min-h-[44px] w-full rounded-lg border border-card-border bg-white px-3 py-2 text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-60 dark:bg-neutral-700 dark:text-cream';

const opcoes = (lista: ReadonlyArray<{ valor: string; rotulo: string }>) => lista.map((o) => ({ value: o.valor, label: o.rotulo }));


export function FiltrosDescobrir({ params, categorias, municipios }: FiltrosDescobrirProps) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [maisAberto, setMaisAberto] = useState(Boolean(params.municipio || params.entrega || params.bairro || params.disponibilidade || params.faz_entrega));
  const ehProdutos = params.tipo === 'produtos';

  // Sinaliza carregamento na lista de resultados enquanto os filtros são aplicados.
  useEffect(() => {
    const lista = document.getElementById('resultados-descobrir');
    if (!lista) return;
    if (pendente) lista.setAttribute('aria-busy', 'true');
    else lista.removeAttribute('aria-busy');
    return () => lista.removeAttribute('aria-busy');
  }, [pendente]);

  function aplicar(alteracoes: Partial<ParamsDescobrir>) {
    const href = hrefDescobrir(params, { ...alteracoes, pagina: 1 });
    startTransition(() => router.push(href, { scroll: false }));
  }

  const categoriaAtual = categorias.find((c) => c.slug === params.categoria);
  const ativos: FiltroAtivo[] = [];

  if (params.q) ativos.push({ chave: 'q', rotulo: 'Pesquisa', valor: `“${params.q}”`, remover: { q: '' } });
  if (categoriaAtual) ativos.push({ chave: 'categoria', rotulo: 'Categoria', valor: categoriaAtual.nome, remover: { categoria: '' } });
  if (params.provincia) ativos.push({ chave: 'provincia', rotulo: 'Província', valor: params.provincia, remover: { provincia: '', municipio: '' } });
  if (params.municipio) ativos.push({ chave: 'municipio', rotulo: 'Município', valor: params.municipio, remover: { municipio: '' } });
  if (params.preco) {
    const rotulo = OPCOES_PRECO.find((o) => o.valor === params.preco)?.rotulo ?? params.preco;
    ativos.push({ chave: 'preco', rotulo: 'Preço', valor: rotulo, remover: { preco: '' } });
  }
  if (ehProdutos && params.estado_produto) {
    const rotulo = OPCOES_ESTADO_PRODUTO.find((o) => o.valor === params.estado_produto)?.rotulo ?? params.estado_produto;
    ativos.push({ chave: 'estado_produto', rotulo: 'Estado', valor: rotulo, remover: { estado_produto: '' } });
  }
  if (ehProdutos && params.disponibilidade) {
    const rotulo = OPCOES_DISPONIBILIDADE.find((o) => o.valor === params.disponibilidade)?.rotulo ?? params.disponibilidade;
    ativos.push({ chave: 'disponibilidade', rotulo: 'Disponibilidade', valor: rotulo, remover: { disponibilidade: '' } });
  }
  if (ehProdutos && params.bairro) ativos.push({ chave: 'bairro', rotulo: 'Bairro', valor: params.bairro, remover: { bairro: '' } });
  if (ehProdutos && params.faz_entrega) {
    const rotulo = OPCOES_FAZ_ENTREGA.find((o) => o.valor === params.faz_entrega)?.rotulo ?? params.faz_entrega;
    ativos.push({ chave: 'faz_entrega', rotulo: 'Entrega', valor: rotulo, remover: { faz_entrega: '' } });
  }
  if (ehProdutos && params.entrega) {
    const rotulo = OPCOES_ENTREGA.find((o) => o.valor === params.entrega)?.rotulo ?? params.entrega;
    ativos.push({ chave: 'entrega', rotulo: 'Entrega', valor: rotulo, remover: { entrega: '' } });
  }
  if (!ehProdutos && params.avaliacao) {
    const rotulo = OPCOES_AVALIACAO.find((o) => o.valor === params.avaliacao)?.rotulo ?? params.avaliacao;
    ativos.push({ chave: 'avaliacao', rotulo: 'Avaliação', valor: rotulo, remover: { avaliacao: '' } });
  }

  const limparTudo: Partial<ParamsDescobrir> = {
    q: '', categoria: '', provincia: '', municipio: '', preco: '',
    avaliacao: '', estado_produto: '', entrega: '', disponibilidade: '', bairro: '', faz_entrega: '',
  };

  return (
    <div className="space-y-4">
      <div id="painel-filtros-descobrir" className="grid gap-5 md:grid-cols-2">
        <MosaicoSelect id="filtro-categoria" label="Categoria" placeholder="Todas as categorias" value={params.categoria} onChange={(v) => aplicar({ categoria: v })} options={categorias.map((c) => ({ value: c.slug, label: c.nome }))} />

        <MosaicoSelect id="filtro-provincia" label="Província" placeholder="Todas as províncias" value={params.provincia} onChange={(v) => aplicar({ provincia: v, municipio: '' })} options={PROVINCIAS} />

        <MosaicoSelect id="filtro-preco" label="Preço" value={params.preco} onChange={(v) => aplicar({ preco: v })} options={opcoes(OPCOES_PRECO)} />

        {ehProdutos ? (
          <MosaicoSelect id="filtro-estado" label="Estado" value={params.estado_produto} onChange={(v) => aplicar({ estado_produto: v })} options={opcoes(OPCOES_ESTADO_PRODUTO)} />
        ) : (
          <MosaicoSelect id="filtro-avaliacao" label="Avaliação" value={params.avaliacao} onChange={(v) => aplicar({ avaliacao: v })} options={opcoes(OPCOES_AVALIACAO)} />
        )}
      </div>

      <div>
        <button
          type="button"
          onClick={() => setMaisAberto((v) => !v)}
          aria-expanded={maisAberto}
          aria-controls="mais-filtros-descobrir"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-orange-600 hover:underline dark:text-orange-300"
        >
          Mais filtros <span aria-hidden="true">{maisAberto ? '−' : '+'}</span>
        </button>

        <div id="mais-filtros-descobrir" className={`${maisAberto ? 'grid' : 'hidden'} mt-3 gap-5 md:grid-cols-2`}>
          <MosaicoSelect id="filtro-municipio" label="Município" placeholder="Todos os municípios" value={params.municipio} disabled={municipios.length === 0} onChange={(v) => aplicar({ municipio: v })} options={municipios} />

          {ehProdutos && (
            <MosaicoSelect id="filtro-entrega" label="Entrega" value={params.entrega} onChange={(v) => aplicar({ entrega: v })} options={opcoes(OPCOES_ENTREGA)} />
          )}
          {ehProdutos && (
            <MosaicoSelect id="filtro-disponibilidade" label="Disponibilidade" value={params.disponibilidade} onChange={(v) => aplicar({ disponibilidade: v })} options={opcoes(OPCOES_DISPONIBILIDADE)} />
          )}
          {ehProdutos && (
            <MosaicoSelect id="filtro-faz-entrega" label="Com entrega" value={params.faz_entrega} onChange={(v) => aplicar({ faz_entrega: v })} options={opcoes(OPCOES_FAZ_ENTREGA)} />
          )}
          {ehProdutos && (
            <div className="min-w-0 md:col-span-2">
              <label htmlFor="filtro-bairro" className="mb-1 block text-sm font-medium text-ink dark:text-cream-text">Bairro</label>
              <input id="filtro-bairro" defaultValue={params.bairro} placeholder="Ex.: Maianga (Enter para aplicar)" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar({ bairro: e.currentTarget.value }) } }} className={campoClasse}/>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        {pendente && <span className="text-sm text-neutral-600 dark:text-cream-text">A atualizar resultados…</span>}
        {ativos.map((filtro) => (
          <button
            key={filtro.chave}
            type="button"
            onClick={() => aplicar(filtro.remover)}
            aria-label={`Remover filtro ${filtro.rotulo}: ${filtro.valor}`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-orange-300 bg-neutral-50 px-3 text-sm text-ink hover:border-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-orange-700 dark:bg-neutral-800 dark:text-cream"
          >
            <span>{filtro.valor}</span>
            <span aria-hidden="true" className="font-semibold">×</span>
          </button>
        ))}
        {ativos.length > 0 && (
          <button type="button" onClick={() => aplicar(limparTudo)} className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-neutral-700 underline underline-offset-4 dark:text-cream-text">
            Limpar filtros
          </button>
        )}
      </div>
    </div>
  );
}
