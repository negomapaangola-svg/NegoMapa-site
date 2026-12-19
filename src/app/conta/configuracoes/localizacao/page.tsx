import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { LocalizacaoPreferenciasForm } from '@/components/perfil/LocalizacaoPreferenciasForm'

export const metadata: Metadata = { title: 'Localização | NegóMapa' }

export default async function LocalizacaoContaPage() {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/conta/configuracoes/localizacao')

  const supabase = await createSupabaseServerClient()
  const { data: perfil, error } = await supabase
    .from('profiles')
    .select('account_type,localizacao_provincia,localizacao_municipio,localizacao_bairro,latitude_aproximada,longitude_aproximada,consentimento_localizacao,consentimento_actualizado_em')
    .eq('id', user.id)
    .maybeSingle()

  if (error) throw new Error('Não foi possível carregar a localização da conta.')

  return <section className="mx-auto max-w-2xl space-y-5">
    <header>
      <h1 className="text-2xl font-semibold">Localização</h1>
      <p className="mt-1 text-sm text-slate-500">Gira a localização privada da sua conta nesta página. A localização GPS é opcional e depende do seu consentimento.</p>
    </header>
    {perfil?.account_type === 'cliente' ? (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <LocalizacaoPreferenciasForm
          provinciaInicial={perfil.localizacao_provincia ?? ''}
          municipioInicial={perfil.localizacao_municipio ?? ''}
          bairroInicial={perfil.localizacao_bairro ?? ''}
          latitudeInicial={perfil.latitude_aproximada ?? null}
          longitudeInicial={perfil.longitude_aproximada ?? null}
          consentimento={perfil.consentimento_localizacao === true}
          consentimentoActualizadoEm={perfil.consentimento_actualizado_em ?? null}
          categorias={[]}
          preferenciasIniciais={[]}
          mostrarPreferencias={false}
        />
      </div>
    ) : (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm text-slate-600 dark:text-slate-300">A localização profissional ou empresarial faz parte dos dados públicos do respectivo perfil. Pode editá-la na secção de localização do seu perfil.</p>
        <Link href="/conta/perfil#localizacao-preferencias" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-orange-700 px-4 text-sm font-semibold text-white">Editar localização do perfil</Link>
      </div>
    )}
    <Link href="/conta/configuracoes" className="text-sm font-semibold text-orange-700 underline">Voltar às configurações</Link>
  </section>
}
