import { Metadata } from 'next';
import { EditorialPageImage } from '@/components/ui/EditorialPageImage';
import Image from 'next/image';
import { IMAGENS } from '@/lib/imagens';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { MainLayout } from '@/components/layout/MainLayout';
import { SettingsSheet, FilterChips } from '@/components/ui/CatalogComponents';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';
import {
  obterIdsProfissionaisPublicos,
  obterIdsProfissionaisPublicosPorNome,
  obterProfissionaisContactoPorIds,
} from '@/lib/actions/profissionais-publicos';
import { FiltersForm } from './_components/FiltersForm';
import { ServiceCard } from './_components/ServiceCard';
import { Pagination } from './_components/Pagination';
import { obterLocalizacaoCliente } from '@/lib/actions/perfil-pessoal';
import { ordenarPorDistanciaEAdministrativa, type LocalizacaoAdministrativa } from '@/lib/localizacao/ordenar-resultados';
import { obterDistanciasAproximadas } from '@/lib/actions/proximidade';
import { registarErro } from '@/lib/log-seguro'

export const metadata: Metadata = {
  title: 'Serviços',
  description: 'Encontre os melhores serviços profissionais em Angola. Filtre por categoria, província e município.',
};

interface ServiceRaw {
  id: string;
  slug: string;
  titulo: string;
  descricao: string | null;
  preco: number | null;
  preco_tipo: string | null;
  whatsapp: string | null;
  provincia: string | null;
  municipio: string | null;
  created_at: string;
  profissional_id: string | null;
  company_id: string | null;
  distancia_km?: number | null;
  categoria: {
    id: string;
    nome: string;
    slug: string;
  } | { id: string; nome: string; slug: string }[] | null;
}

interface Service {
  id: string;
  slug: string;
  titulo: string;
  descricao: string | null;
  preco: number | null;
  preco_tipo: string | null;
  whatsapp: string | null;
  provincia: string | null;
  municipio: string | null;
  created_at: string;
  categoria: {
    id: string;
    nome: string;
    slug: string;
  } | null;
  distancia_km?: number | null;
  empresa: { id: string; nome: string } | null;
  profissional: {
    id: string;
    nome: string;
    slug: string;
    whatsapp: string | null;
  } | null;
}

interface Category {
  id: string;
  nome: string;
  slug: string;
}

const SERVICES_PER_PAGE = 12;

async function getServices(params: {
  q?: string;
  categoria?: string;
  provincia?: string;
  municipio?: string;
  page?: string;
}, localizacao: LocalizacaoAdministrativa) {
  const supabase = await createSupabaseServerClient();

  // Proprietários aprovados são obtidos exclusivamente pelas vistas públicas.
  const [idsProfissionais, empresasPublicasResult] = await Promise.all([
    obterIdsProfissionaisPublicos(),
    supabase.from('empresas_publicas').select('id,name'),
  ]);
  const empresasPublicas = empresasPublicasResult.data ?? [];
  const idsEmpresas = empresasPublicas.map((empresa) => empresa.id as string);
  if (idsProfissionais.length === 0 && idsEmpresas.length === 0) {
    return { services: [], total: 0 };
  }

  // Categorias ativas: só estas aparecem, e o filtro de categoria resolve o slug para id.
  const categoriasAtivas = await getCategories();
  const idsCategoriasAtivas = categoriasAtivas.map((c) => c.id);
  if (idsCategoriasAtivas.length === 0) {
    return { services: [], total: 0 };
  }

  const page = parseInt(params.page || '1', 10);
  const from = (page - 1) * SERVICES_PER_PAGE;
  const to = from + SERVICES_PER_PAGE - 1;

  // Texto de pesquisa sem caracteres que quebram a sintaxe do filtro .or().
  const termo = (params.q || '').replace(/[,()*"\\%_]/g, ' ').trim().slice(0, 100);

  const filtroProprietarios = [
    ...(idsProfissionais.length ? [`profissional_id.in.(${idsProfissionais.join(',')})`] : []),
    ...(idsEmpresas.length ? [`company_id.in.(${idsEmpresas.join(',')})`] : []),
  ].join(',');

  let query = supabase
    .from('servicos')
    .select(`
      id,
      slug,
      titulo,
      descricao,
      preco,
      preco_tipo,
      whatsapp,
      provincia,
      municipio,
      created_at,
      profissional_id,
      company_id,
      categoria:categoria_id (id, nome, slug)
    `, { count: 'exact' })
    .eq('estado', 'aprovado')
    .in('categoria_id', idsCategoriasAtivas)
    .order('created_at', { ascending: false })
    .limit(1000);

  if (termo) {
    const [idsPorNome, empresasPorNomeResult] = await Promise.all([
      obterIdsProfissionaisPublicosPorNome(termo),
      supabase.from('empresas_publicas').select('id').ilike('name', `%${termo}%`),
    ]);
    const idsEmpresasPorNome = (empresasPorNomeResult.data ?? []).map((empresa) => empresa.id as string);
    const filtrosPesquisa = [`titulo.ilike.*${termo}*`];
    if (idsPorNome.length > 0) filtrosPesquisa.push(`profissional_id.in.(${idsPorNome.join(',')})`);
    if (idsEmpresasPorNome.length > 0) filtrosPesquisa.push(`company_id.in.(${idsEmpresasPorNome.join(',')})`);
    query = query.or(`and(or(${filtroProprietarios}),or(${filtrosPesquisa.join(',')}))`);
  } else {
    query = query.or(filtroProprietarios);
  }

  if (params.categoria) {
    const categoria = categoriasAtivas.find((c) => c.slug === params.categoria);
    if (!categoria) {
      return { services: [], total: 0 };
    }
    query = query.eq('categoria_id', categoria.id);
  }

  if (params.provincia) {
    query = query.eq('provincia', params.provincia);
  }

  if (params.municipio) {
    query = query.eq('municipio', params.municipio);
  }

  const { data, error, count } = await query;

  if (error) {
    registarErro('Erro ao buscar serviços:', error)
    return { services: [], total: 0 };
  }

  const rawData = data as ServiceRaw[];
  const distancias = await obterDistanciasAproximadas('servico', rawData.map((item) => item.id));
  const linhasComDistancias = rawData.map((item) => ({ ...item, distancia_km: distancias[item.id] ?? null }));
  const paginaRaw = ordenarPorDistanciaEAdministrativa(linhasComDistancias, localizacao).slice(from, to + 1);
  const profissionais = await obterProfissionaisContactoPorIds(paginaRaw.map((item) => item.profissional_id).filter((id): id is string => !!id));
  const nomesEmpresas = new Map(empresasPublicas.map((empresa) => [empresa.id as string, empresa.name as string]));
  const services: Service[] = paginaRaw.map((item) => {
    const p = item.profissional_id ? profissionais.get(item.profissional_id) : null;
    const empresaNome = item.company_id ? nomesEmpresas.get(item.company_id) : undefined;
    return {
      id: item.id, slug: item.slug, titulo: item.titulo, descricao: item.descricao,
      preco: item.preco, preco_tipo: item.preco_tipo, whatsapp: item.whatsapp,
      provincia: item.provincia, municipio: item.municipio, created_at: item.created_at,
      distancia_km: item.distancia_km,
      categoria: Array.isArray(item.categoria) ? item.categoria[0] ?? null : item.categoria,
      empresa: item.company_id && empresaNome ? { id: item.company_id, nome: empresaNome } : null,
      profissional: p ? { id: p.id, nome: p.nome, slug: p.slug, whatsapp: p.whatsapp } : null,
    };
  });
  return { services, total: count || 0 };
}

async function getCategories() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('categorias')
    .select('id, nome, slug')
    .eq('ativo', true)
    .order('nome');

  if (error) {
    registarErro('Erro ao buscar categorias:', error)
    return [];
  }

  return data as Category[];
}

async function getProvincias() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('servicos')
    .select('provincia')
    .eq('estado', 'aprovado')
    .not('provincia', 'is', null);

  if (error) {
    registarErro('Erro ao buscar províncias:', error)
    return [];
  }

  const provincias = [...new Set(data.map((s) => s.provincia).filter(Boolean))].sort();
  return provincias;
}

async function getMunicipios(provincia?: string) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('servicos')
    .select('municipio')
    .eq('estado', 'aprovado')
    .not('municipio', 'is', null);

  if (provincia) {
    query = query.eq('provincia', provincia);
  }

  const { data, error } = await query;

  if (error) {
    registarErro('Erro ao buscar municípios:', error)
    return [];
  }

  const municipios = [...new Set(data.map((s) => s.municipio).filter(Boolean))].sort();
  return municipios;
}

export default async function ServicosPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{
    q?: string;
    categoria?: string;
    provincia?: string;
    municipio?: string;
    page?: string;
  }>;
}) {
  const searchParams = await searchParamsPromise;
  const page = parseInt(searchParams.page || '1', 10);

  const [localizacao, categorias, provincias, municipios] = await Promise.all([
    obterLocalizacaoCliente(), getCategories(), getProvincias(), getMunicipios(searchParams.provincia),
  ]);
  const servicesResult = await getServices(searchParams, localizacao);

  const { services, total } = servicesResult;
  const totalPages = Math.ceil(total / SERVICES_PER_PAGE);

  return (
    <MainLayout>
      <section className="py-8 lg:py-10 bg-white dark:bg-navy-dark" aria-labelledby="servicos-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialPageImage src="/images/home/servicos.webp" alt="Técnico angolano a trabalhar numa instalação eléctrica" />
          <div className="max-w-3xl mb-6">
            <h1 id="servicos-title" className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink dark:text-cream">
              Serviços Profissionais
            </h1>
            <p className="mt-4 text-lg text-neutral-600 dark:text-cream-text">
              Encontre o profissional ideal para o seu projeto. Filtre por categoria, localização e mais.
            </p>
          </div>

          <div className="mb-4">
            <FilterChips
              value={searchParams.categoria ?? ''}
              items={[
                { label: 'Todas', value: '', href: '/servicos' },
                ...categorias.map((c) => ({ label: c.nome, value: c.slug, href: `/servicos?categoria=${encodeURIComponent(c.slug)}` })),
              ]}
            />
          </div>

          <div className="relative mb-8 overflow-hidden rounded-lg border border-card-border p-4 sm:p-6">
            <Image src={IMAGENS.fundoPadrao} alt="" fill sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-white/85 dark:bg-navy-dark/90" aria-hidden="true" />
            <div className="relative">
            <SettingsSheet activeCount={[searchParams.q, searchParams.categoria, searchParams.provincia, searchParams.municipio].filter(Boolean).length}>
            <FiltersForm
              initialSearchParams={{
                q: searchParams.q,
                categoria: searchParams.categoria,
                provincia: searchParams.provincia,
                municipio: searchParams.municipio,
              }}
              categorias={categorias}
              provincias={provincias}
              municipios={municipios}
            />
            </SettingsSheet>
            </div>
          </div>

          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-neutral-600 dark:text-cream-text" role="status" aria-live="polite">
              {total === 0
                ? 'Nenhum serviço encontrado'
                : `Exibindo ${services.length} de ${total} serviço${total !== 1 ? 's' : ''}`}
            </p>
          </div>

          {services.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" role="list" aria-label="Lista de serviços">
                {services.map((service) => (
                  <article key={service.id} role="listitem">
                    <ServiceCard service={service} />
                  </article>
                ))}
              </div>

              <Pagination
                currentPage={page}
                totalPages={totalPages}
                searchParams={{
                  q: searchParams.q,
                  categoria: searchParams.categoria,
                  provincia: searchParams.provincia,
                  municipio: searchParams.municipio,
                }}
              />
            </>
          ) : (
            <div className="text-center py-16" role="alert">
              <Image
                src={IMAGENS.estadoVazio.servicos}
                alt=""
                width={800}
                height={600}
                sizes="200px"
                className="mx-auto mb-5 h-auto w-32 opacity-90"
              />
              <h2 className="mt-4 text-xl font-semibold text-ink dark:text-cream">{searchParams.q || searchParams.categoria || searchParams.provincia || searchParams.municipio ? 'Nenhum serviço encontrado com estes filtros.' : 'Ainda não há serviços disponíveis nesta área.'}</h2>
              <p className="mt-2 text-neutral-600 dark:text-cream-text max-w-md mx-auto">
                {searchParams.q || searchParams.categoria || searchParams.provincia || searchParams.municipio
                  ? 'Experimente alterar os critérios de pesquisa ou limpar os filtros.'
                  : 'Explore as categorias disponíveis para encontrar o serviço de que precisa.'}
              </p>
              {(searchParams.q || searchParams.categoria || searchParams.provincia || searchParams.municipio) && (
                <a href="/servicos" className="mt-4 inline-block px-4 py-2 border border-card-border rounded-lg bg-white text-ink dark:text-cream hover:bg-neutral-50 dark:hover:bg-navy-dark transition-colors">
                  Limpar filtros
                </a>
              )}
            </div>
          )}
        </div>
      </section>
    </MainLayout>
  );
}