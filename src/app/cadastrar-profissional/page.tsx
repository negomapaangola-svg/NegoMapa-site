import type { Metadata } from "next"
import { MainLayout } from '@/components/layout/MainLayout'
import { isAdmin } from '@/lib/auth'
import { obterContextoUtilizador } from '@/lib/permissoes'
import { redirect } from 'next/navigation'
import { getActiveCategories } from "@/lib/actions/servicos"
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { CadastroProfissionalForm } from "./_components/CadastroProfissionalForm"

export const metadata: Metadata = {
  title: "Cadastro de Profissional",
  description: "Crie o seu perfil profissional no NegóMapa em seis etapas.",
}

export default async function CadastrarProfissionalPage() {
  if (await isAdmin()) redirect('/admin')
  const contexto = await obterContextoUtilizador()
  // O formulário só se mostra a quem tem sessão; sem sessão, entra-se primeiro.
  if (!contexto.autenticado || !contexto.userId) redirect('/login?redirectTo=' + encodeURIComponent('/cadastrar-profissional'))
  if (contexto.empresa) redirect('/empresa/painel')
  if (contexto.profissional) redirect(contexto.accountType === 'profissional' ? '/profissional/painel' : '/estado-candidatura')
  if (contexto.accountType && contexto.accountType !== 'profissional') redirect('/')
  const supabase = await createSupabaseServerClient()
  const { data: candidatura } = await supabase.rpc('my_account_application_status')
  if (candidatura?.status === 'pending') redirect('/estado-candidatura')
  if (candidatura?.status === 'approved') redirect('/profissional/painel')
  // Carrega categorias activas; a gravação é feita pela Server Action no envio.
  const categorias = await getActiveCategories()

  return (
    <MainLayout className="py-4 px-2 sm:px-4">
      <div className="mx-auto w-full">
        <CadastroProfissionalForm categorias={categorias} userId={contexto.userId} />
      </div>
    </MainLayout>
  )
}
