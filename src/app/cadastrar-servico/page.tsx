import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/auth'
import { obterContextoUtilizador } from '@/lib/permissoes'
import { MainLayout } from '@/components/layout/MainLayout'
import { EstadoPendente } from '@/components/conta/EstadoPendente'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card'
import { ProfileForm } from './_components/ProfileForm'
import { ServiceForm } from './_components/ServiceForm'
import { getUserProfile, getActiveCategories } from '@/lib/actions/servicos'

export const metadata: Metadata = {
  title: 'Cadastrar Serviço',
  description: 'Crie o seu perfil profissional e cadastre os seus serviços no NegóMapa.',
}

async function getCategories() {
  return await getActiveCategories()
}

async function getProfile() {
  return await getUserProfile()
}

export default async function CadastrarServicoPage() {
  if (await isAdmin()) redirect('/admin')
  const contexto = await obterContextoUtilizador()
  // Empresas aprovadas e contas activas podem publicar serviços.
  // empresaAprovada já valida is_approved e estado; contaAtiva valida profiles.is_active.
  if (contexto.empresaAprovada && contexto.contaAtiva) {
    const supabase = await createSupabaseServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    const { data: empresa } = user
      ? await supabase.from('companies').select('id').eq('user_id', user.id).maybeSingle()
      : { data: null }
    const categorias = await getCategories()
    const successRedirect = empresa?.id
      ? `/empresa/painel/conteudos?empresa=${encodeURIComponent(empresa.id)}&enviado=servico`
      : '/empresa/painel/conteudos'

    return (
      <MainLayout>
        <ServiceFormPage categorias={categorias} profileEstado="aprovado" successRedirect={successRedirect} />
      </MainLayout>
    )
  }

  const supabase = await createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login?redirectTo=/cadastrar-servico')
  }

  // O papel continua "cliente" enquanto a empresa aguarda aprovação.
  // Consultar o registo pendente independentemente de profiles.account_type.
  const { data: empresaPendente } = await supabase
    .from('companies')
    .select('is_approved,estado')
    .eq('user_id', user.id)
    .maybeSingle()

  if (empresaPendente && empresaPendente.is_approved !== true && (empresaPendente.estado ?? 'pendente') === 'pendente') {
    return (
      <MainLayout>
        <section className="min-h-[60vh] bg-white px-4 py-12 dark:bg-navy-dark">
          <div className="mx-auto max-w-2xl">
            <EstadoPendente tipo="empresa" />
          </div>
        </section>
      </MainLayout>
    )
  }

  if (contexto.empresa) redirect('/empresa/painel')
  // Contas cliente não publicam serviços: não mostrar o formulário de perfil profissional.
  if (contexto.accountType === 'cliente') redirect('/cadastrar-profissional')
  if (contexto.accountType && !contexto.profissional) redirect('/')

  const [profile, categorias] = await Promise.all([getProfile(), getCategories()])

  if (!profile) {
    return (
      <MainLayout>
        <ProfileFormPage userId={user.id} categorias={categorias} />
      </MainLayout>
    )
  }

  // Bloquear apenas perfil suspenso; permitir pendente e aprovado
  if (profile.estado === 'suspenso') {
    return (
      <MainLayout>
        <ProfileSuspendedPage profile={profile} />
      </MainLayout>
    )
  }

  if (profile.estado === 'pendente') {
    return (
      <MainLayout>
        <section className="min-h-[60vh] bg-white px-4 py-12 dark:bg-navy-dark">
          <div className="mx-auto max-w-2xl">
            <EstadoPendente tipo="profissional" />
          </div>
        </section>
      </MainLayout>
    )
  }

  if (profile.estado !== 'aprovado') {
    return (
      <MainLayout>
        <section className="min-h-[60vh] bg-white px-4 py-12 dark:bg-navy-dark">
          <div className="mx-auto max-w-2xl rounded-lg border border-card-border bg-white/80 p-8 text-center dark:bg-neutral-900/80">
            <h1 className="text-2xl font-semibold text-ink dark:text-cream">Publicação indisponível</h1>
            <p className="mt-3 text-neutral-700 dark:text-cream-text">O seu perfil profissional precisa de aprovação antes de publicar serviços.</p>
          </div>
        </section>
      </MainLayout>
    )
  }

  return (
    <MainLayout>
      <ServiceFormPage categorias={categorias} profileEstado={profile.estado} />
    </MainLayout>
  )
}

function ProfileFormPage({ userId, categorias }: { userId: string; categorias: { id: string; nome: string; slug: string }[] }) {
  return (
    <div className="min-h-screen py-12 lg:py-16 bg-white dark:bg-navy-dark">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <h1 className="text-2xl md:text-3xl font-semibold text-ink dark:text-cream">
            Criar Perfil Profissional
          </h1>
          <p className="mt-4 text-lg text-neutral-600 dark:text-cream-text">
            Preencha os seus dados para começar a oferecer serviços no NegóMapa.
          </p>
        </div>
        <ProfileForm initialData={{ userId }} categorias={categorias} />
      </div>
    </div>
  )
}

function ProfileSuspendedPage({ profile }: { profile: { estado: string; nome: string } }) {
  return (
    <div className="min-h-screen py-12 lg:py-16 bg-white dark:bg-navy-dark">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        <Card variant="default" padding="lg" className="border-card-border">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Perfil Suspenso</CardTitle>
            <CardDescription className="text-center">
              O seu perfil profissional <strong>{profile.nome}</strong> está suspenso.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-neutral-600 dark:text-cream-text mb-6">
              Não é possível cadastrar serviços enquanto o perfil estiver suspenso.
              Contacte o suporte do NegóMapa para mais informações.
            </p>
            <a
              href="/servicos"
              className="inline-flex items-center gap-2 px-4 py-2 border border-card-border rounded-lg bg-white text-ink dark:text-cream hover:bg-neutral-50 dark:hover:bg-navy-dark transition-colors"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Ver Serviços Disponíveis
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function ServiceFormPage({ categorias, profileEstado, successRedirect = '/conta/conteudo?enviado=servico' }: { categorias: { id: string; nome: string; slug: string }[]; profileEstado: string; successRedirect?: string }) {
  return (
    <div className="min-h-screen py-12 lg:py-16 bg-white dark:bg-navy-dark">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <h1 className="text-2xl md:text-3xl font-semibold text-ink dark:text-cream">
            Cadastrar Novo Serviço
          </h1>
          <p className="mt-4 text-lg text-neutral-600 dark:text-cream-text">
            Preencha os detalhes do seu serviço. Para contas aprovadas e activas, a publicação é imediata.
          </p>
          {profileEstado === 'pendente' && (
            <p className="mt-2 text-sm text-orange-600 dark:text-orange-400">
              O seu perfil está pendente de aprovação. Não poderá publicar serviços até à aprovação.
            </p>
          )}
        </div>
        <ServiceForm categorias={categorias} successRedirect={successRedirect} />
      </div>
    </div>
  )
}