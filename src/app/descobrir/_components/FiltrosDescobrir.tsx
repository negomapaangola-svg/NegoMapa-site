'use client';

import { useState, useTransition, type ReactNode } from 'react';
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

interface FiltrosDescobrirProps {
  params: ParamsDescobrir;
  categorias: CategoriaDescobrir[];
  municipios: string[];
  showApply?: boolean;
}

type FiltroAtivo = { chave: string; rotulo: string; valor: string; remover: Partial<ParamsDescobrir> };

const campoClasse =
  'min-h-[44px] w-full rounded-[4px] border border-card-border bg-white px-3 py-2 text-ink shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-60 dark:bg-neutral-700 dark:text-cream';

function CampoSelect({
  id,
  rotulo,
  value,
  onChange,
  disabled,
  children,
}: {
  id: string;
  rotulo: string;
  value: string;
  onChange: (valor: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink dark:text-cream-text">
        {rotulo}
      </label>
      <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={campoClasse}>
        {children}
      </select>
    </div>
  );
}


export function FiltrosProdutosLinha({ params, categorias }: Pick<FiltrosDescobrirProps, 'params' | 'categorias'>) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  function aplicar(alteracoes: Partial<ParamsDescobrir>) {
    const href = hrefDescobrir(params, { ...alteracoes, pagina: 1 });
    startTransition(() => router.push(href, { scroll: false }));
  }
  return <div className="overflow-x-auto pb-2" aria-label="Filtros de produtos">
    <div className="flex min-w-max items-end gap-3">
      <div className="w-52"><CampoSelect id="produto-filtro-categoria" rotulo="Categoria" value={params.categoria} onChange={(v) => aplicar({ categoria: v })}>
        <option value="">Todas as categorias</option>{categorias.map((c) => <option key={c.id} value={c.slug}>{c.nome}</option>)}
      </CampoSelect></div>
      <div className="w-44"><label htmlFor="produto-filtro-bairro" className="mb-1 block text-sm font-medium text-ink dark:text-cream-text">Bairro</label>
        <input id="produto-filtro-bairro" defaultValue={params.bairro} placeholder="Ex.: Maianga" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar({ bairro: e.currentTarget.value }) } }} onBlur={(e) => { if (e.target.value !== params.bairro) aplicar({ bairro: e.target.value }) }} className={campoClasse}/>
      </div>
      <div className="w-44"><CampoSelect id="produto-filtro-preco" rotulo="Preço" value={params.preco} onChange={(v) => aplicar({ preco: v })}>
        {OPCOES_PRECO.map((o) => <option key={o.valor || 'todos'} value={o.valor}>{o.rotulo}</option>)}
      </CampoSelect></div>
      <div className="w-48"><CampoSelect id="produto-filtro-disponibilidade" rotulo="Disponibilidade" value={params.disponibilidade} onChange={(v) => aplicar({ disponibilidade: v })}>
        {OPCOES_DISPONIBILIDADE.map((o) => <option key={o.valor || 'todas'} value={o.valor}>{o.rotulo}</option>)}
      </CampoSelect></div>
      <div className="w-44"><CampoSelect id="produto-filtro-entrega" rotulo="Com entrega" value={params.faz_entrega} onChange={(v) => aplicar({ faz_entrega: v })}>
        {OPCOES_FAZ_ENTREGA.map((o) => <option key={o.valor || 'todas'} value={o.valor}>{o.rotulo}</option>)}
      </CampoSelect></div>
      {(params.categoria || params.bairro || params.preco || params.disponibilidade || params.faz_entrega) && <button type="button" onClick={() => aplicar({ categoria: '', bairro: '', preco: '', disponibilidade: '', faz_entrega: '' })} className="mb-0.5 min-h-11 whitespace-nowrap px-3 text-sm font-semibold text-orange-700 underline">Limpar filtros</button>}
      {pendente && <span className="self-center text-xs text-neutral-500">A actualizar…</span>}
    </div>
  </div>;
}

export function FiltrosDescobrir({ params, categorias, municipios, showApply = false }: FiltrosDescobrirProps) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [maisAberto, setMaisAberto] = useState(Boolean(params.municipio || params.entrega || params.bairro || params.disponibilidade || params.faz_entrega));
  const ehProdutos = params.tipo === 'produtos';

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
      <div id="painel-filtros-descobrir" className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
        <CampoSelect id="filtro-categoria" rotulo="Categoria" value={params.categoria} onChange={(v) => aplicar({ categoria: v })}>
          <option value="">Todas as categorias</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.slug}>{c.nome}</option>
          ))}
        </CampoSelect>

        <CampoSelect id="filtro-provincia" rotulo="Província" value={params.provincia} onChange={(v) => aplicar({ provincia: v, municipio: '' })}>
          <option value="">Todas as províncias</option>
          {PROVINCIAS.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </CampoSelect>

        <CampoSelect id="filtro-preco" rotulo="Preço" value={params.preco} onChange={(v) => aplicar({ preco: v })}>
          {OPCOES_PRECO.map((o) => (
            <option key={o.valor || 'todos'} value={o.valor}>{o.rotulo}</option>
          ))}
        </CampoSelect>

        {ehProdutos ? (
          <CampoSelect id="filtro-estado" rotulo="Estado" value={params.estado_produto} onChange={(v) => aplicar({ estado_produto: v })}>
            {OPCOES_ESTADO_PRODUTO.map((o) => (
              <option key={o.valor || 'todos'} value={o.valor}>{o.rotulo}</option>
            ))}
          </CampoSelect>
        ) : (
          <CampoSelect id="filtro-avaliacao" rotulo="Avaliação" value={params.avaliacao} onChange={(v) => aplicar({ avaliacao: v })}>
            {OPCOES_AVALIACAO.map((o) => (
              <option key={o.valor || 'todas'} value={o.valor}>{o.rotulo}</option>
            ))}
          </CampoSelect>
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

        <div id="mais-filtros-descobrir" className={`${maisAberto ? 'grid' : 'hidden'} mt-3 gap-3 md:grid-cols-4`}>
          <CampoSelect id="filtro-municipio" rotulo="Município" value={params.municipio} disabled={municipios.length === 0} onChange={(v) => aplicar({ municipio: v })}>
            <option value="">Todos os municípios</option>
            {municipios.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </CampoSelect>

          {ehProdutos && (
            <CampoSelect id="filtro-entrega" rotulo="Entrega" value={params.entrega} onChange={(v) => aplicar({ entrega: v })}>
              {OPCOES_ENTREGA.map((o) => (
                <option key={o.valor || 'todas'} value={o.valor}>{o.rotulo}</option>
              ))}
            </CampoSelect>
          )}
          {ehProdutos && (
            <CampoSelect id="filtro-disponibilidade" rotulo="Disponibilidade" value={params.disponibilidade} onChange={(v) => aplicar({ disponibilidade: v })}>
              {OPCOES_DISPONIBILIDADE.map((o) => <option key={o.valor || 'todas'} value={o.valor}>{o.rotulo}</option>)}
            </CampoSelect>
          )}
          {ehProdutos && (
            <CampoSelect id="filtro-faz-entrega" rotulo="Com entrega" value={params.faz_entrega} onChange={(v) => aplicar({ faz_entrega: v })}>
              {OPCOES_FAZ_ENTREGA.map((o) => <option key={o.valor || 'todas'} value={o.valor}>{o.rotulo}</option>)}
            </CampoSelect>
          )}
          {ehProdutos && (
            <div className="min-w-0">
              <label htmlFor="filtro-bairro" className="mb-1 block text-sm font-medium text-ink dark:text-cream-text">Bairro</label>
              <input id="filtro-bairro" defaultValue={params.bairro} placeholder="Ex.: Maianga" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar({ bairro: e.currentTarget.value }) } }} onBlur={(e) => { if (e.target.value !== params.bairro) aplicar({ bairro: e.target.value }) }} className={campoClasse}/>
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
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-orange-300 bg-orange-50 px-3 text-sm text-ink hover:border-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-orange-700 dark:bg-orange-900/30 dark:text-cream"
          >
            <span>{filtro.valor}</span>
            <span aria-hidden="true" className="font-bold">×</span>
          </button>
        ))}
        {ativos.length > 0 && (
          <button type="button" onClick={() => aplicar(limparTudo)} className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-neutral-700 underline underline-offset-4 dark:text-cream-text">
            Limpar filtros
          </button>
        )}
      </div>
      {showApply && <button type="button" onClick={(event) => { const sheet = event.currentTarget.closest('details'); if (sheet) sheet.open = false; }} className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-orange-500 px-5 font-bold text-white">Aplicar</button>}
    </div>
  );
}
