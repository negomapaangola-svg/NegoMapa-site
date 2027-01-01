import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { MosaicoSelect } from '@/components/ui/MosaicoSelect';

interface FiltrosProfissionaisProps {
  q: string;
  categoria: string;
  provincia: string;
  categorias: string[];
  provincias: string[];
}

const campo =
  'min-h-11 w-full px-3 py-2 border border-card-border rounded-lg bg-white text-ink focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-700 dark:text-cream';

/** Filtros simples por GET (nome, categoria, província). Funcionam sem JavaScript. */
export function FiltrosProfissionais({
  q,
  categoria,
  provincia,
  categorias,
  provincias,
}: FiltrosProfissionaisProps) {
  const temFiltros = Boolean(q || categoria || provincia);

  return (
    <form method="get" action="/profissionais" role="search" className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-4">
      <div className="md:col-span-4">
        <label htmlFor="filtro-q" className="block text-sm font-medium text-ink dark:text-cream-text mb-1">
          Pesquisar
        </label>
        <input
          id="filtro-q"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Nome, categoria ou província"
          className={campo}
        />
      </div>

      <MosaicoSelect
          id="filtro-categoria"
          name="categoria"
          label="Categoria"
          placeholder="Todas as categorias"
          defaultValue={categoria}
          options={categorias.map((item) => ({ value: item, label: item }))}
          className="md:col-span-4"
        />

      <MosaicoSelect
          id="filtro-provincia"
          name="provincia"
          label="Província"
          placeholder="Todas as províncias"
          defaultValue={provincia}
          options={provincias}
          className="md:col-span-4"
        />

      <div className="md:col-span-4 flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" size="sm">
          Filtrar
        </Button>
        {temFiltros && (
          <Link href="/profissionais" className="text-sm text-neutral-600 dark:text-cream-text hover:underline">
            Limpar filtros
          </Link>
        )}
      </div>
    </form>
  );
}
