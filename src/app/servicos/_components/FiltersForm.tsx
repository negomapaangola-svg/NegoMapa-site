import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { MosaicoSelect } from '@/components/ui/MosaicoSelect';

interface FiltersFormProps {
  initialSearchParams: {
    q?: string;
    categoria?: string;
    provincia?: string;
    municipio?: string;
  };
  categorias: { id: string; nome: string; slug: string }[];
  provincias: string[];
  municipios: string[];
}

const campo =
  'min-h-[44px] w-full px-3 py-2 border border-card-border rounded-lg bg-white text-ink focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-700 dark:text-cream';

/** Filtros por GET: título do serviço ou nome do profissional, categoria, província e município. */
export function FiltersForm({ initialSearchParams, categorias, provincias, municipios }: FiltersFormProps) {
  const hasActiveFilters = Boolean(
    initialSearchParams.q ||
      initialSearchParams.categoria ||
      initialSearchParams.provincia ||
      initialSearchParams.municipio
  );

  return (
    <form method="get" action="/servicos" role="search" aria-label="Filtros de serviços" className="grid grid-cols-1 gap-5 md:grid-cols-4">
      <div className="md:col-span-4">
        <label htmlFor="q" className="block text-sm font-medium text-ink dark:text-cream-text mb-1">
          Pesquisar
        </label>
        <input
          type="search"
          id="q"
          name="q"
          defaultValue={initialSearchParams.q || ''}
          placeholder="Título do serviço ou nome do profissional"
          className={campo}
        />
      </div>

      <MosaicoSelect
        id="categoria"
        name="categoria"
        label="Categoria"
        placeholder="Todas as categorias"
        defaultValue={initialSearchParams.categoria || ''}
        options={categorias.map((cat) => ({ value: cat.slug, label: cat.nome }))}
        className="md:col-span-4"
      />

      <MosaicoSelect
        id="provincia"
        name="provincia"
        label="Província"
        placeholder="Todas as províncias"
        defaultValue={initialSearchParams.provincia || ''}
        options={provincias}
        className="md:col-span-2"
      />

      <MosaicoSelect
        id="municipio"
        name="municipio"
        label="Município"
        placeholder="Todos os municípios"
        defaultValue={initialSearchParams.municipio || ''}
        options={municipios}
        className="md:col-span-2"
      />

      <div className="md:col-span-4 flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" size="sm">
          Filtrar
        </Button>
        {hasActiveFilters && (
          <Link href="/servicos" className="text-sm text-neutral-600 dark:text-cream-text hover:underline">
            Limpar filtros
          </Link>
        )}
      </div>
    </form>
  );
}
