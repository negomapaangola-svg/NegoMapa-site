import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { MainLayout } from '@/components/layout/MainLayout'
import { CadastroClienteInicialForm } from '@/components/perfil/CadastroClienteInicialForm'
import { getUser, isAdmin } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'

export const metadata: Metadata = {
  title: 'Completar perfil de cliente | NegóMapa',
  description: 'Conclua o cadastro de cliente com nome, morada e telefone.',
  robots: { index: false, follow: false },
}

/**
 * Formulário inicial para identidades autenticadas sem tipo de conta.
 * O papel cliente só é atribuído após validar nome, morada e telefone.
 */
export default async function CadastrarClientePage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const params = await searchParams
  if (await isAdmin()) redirect('/admin')

  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/cadastrar-cliente')

  const supabase = await createSupabaseServerClient()
  const { data: perfil, error } = await supabase
    .from('profiles')
    .select('account_type,is_active,nome,morada,telefone')
    .eq('id', user.id)
    .maybeSingle()

  if (error) throw new Error('Não foi possível carregar o perfil de cliente.')
  if (!perfil) throw new Error('Perfil de autenticação não encontrado.')
  if (perfil.account_type === 'cliente') redirect('/conta/perfil')
  const { data: candidatura } = await supabase.rpc('my_account_application_status')
  if (candidatura) redirect('/estado-candidatura')
  if (perfil.account_type !== null) redirect(perfil.account_type === 'profissional' ? '/profissional/painel' : '/empresa/painel')
  if (perfil.is_active !== true) redirect('/login')

  return (
    <MainLayout ocultarCabecalho>
      <section className="min-h-[70vh] bg-white px-4 py-8 dark:bg-navy-dark">
        <div className="mx-auto max-w-xl space-y-5">
          <header className="text-center">
            <h1 className="text-2xl font-semibold text-ink dark:text-cream">Cadastro de cliente</h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">A conta só será criada depois de preencher os três dados obrigatórios.</p>
          </header>
          {params.erro === 'cadastro' && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">Não foi possível concluir automaticamente. Confirme os dados e tente novamente.</p>}
          <CadastroClienteInicialForm nomeInicial={perfil.nome ?? ''} moradaInicial={perfil.morada ?? ''} telefoneInicial={perfil.telefone ?? ''}/>
        </div>
      </section>
    </MainLayout>
  )
}
