import { createSupabaseServerClient } from '@/lib/supabase-server';

export type ContadoresHome = {
  servicos: number | null;
  produtos: number | null;
  profissionais: number | null;
  empresas: number | null;
  vagas: number | null;
};

/** Conta linhas de uma tabela/vista pública. Devolve null se falhar, para não partir a home. */
async function contar(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  origem: string,
  filtro?: (q: ReturnType<ReturnType<typeof supabase.from>['select']>) => typeof q,
): Promise<number | null> {
  try {
    let consulta = supabase.from(origem).select('*', { count: 'exact', head: true });
    if (filtro) consulta = filtro(consulta) as typeof consulta;
    const { count, error } = await consulta;
    if (error) return null;
    return count ?? 0;
  } catch {
    return null;
  }
}

/** Totais reais mostrados nos cartões da home. Só lê vistas públicas e serviços aprovados. */
export async function obterContadoresHome(): Promise<ContadoresHome> {
  const supabase = await createSupabaseServerClient();
  const [servicos, produtos, profissionais, empresas, vagas] = await Promise.all([
    contar(supabase, 'servicos', (q) => q.eq('estado', 'aprovado')),
    contar(supabase, 'produtos_publicos'),
    contar(supabase, 'profissionais_publicos'),
    contar(supabase, 'empresas_publicas'),
    contar(supabase, 'vagas_publicas'),
  ]);
  return { servicos, produtos, profissionais, empresas, vagas };
}
