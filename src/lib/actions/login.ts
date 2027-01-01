'use server'

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { redirectSeguro } from '@/lib/redirect-seguro'
import { mensagemErroSupabase } from '@/lib/erros-supabase'

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const redirectTo = redirectSeguro(formData.get('redirectTo') as string | null)
  const captchaToken = (formData.get('captchaToken') as string | null) || undefined

  if (!email || !password) return { error: 'Email e senha são obrigatórios' }

  const cleanEmail = email.trim().toLowerCase()
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
    options: { captchaToken },
  })

  if (error) return { error: mensagemErroSupabase(error, 'Não foi possível entrar. Tente novamente.') }
  if (!data.session || !data.user) return { error: 'Sessão não criada. Tente novamente.' }

  // Verificar o papel usando o mesmo cliente que acabou de autenticar.
  // Um segundo cliente pode ainda não receber os cookies da sessão criada
  // nesta Server Action e classificar incorrectamente o administrador.
  const { data: adminCheck, error: adminCheckError } = await supabase.rpc('is_admin_papel')
  if (adminCheckError) {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Não foi possível confirmar as permissões da conta. Tente novamente.' }
  }
  if (adminCheck === true) redirect('/admin')

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('account_status,account_type')
    .eq('id', data.user.id)
    .maybeSingle()

  if (profileError && !(profileError.code === '42703' || profileError.code === 'PGRST204')) {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Não foi possível confirmar o estado da conta. Tente novamente.' }
  }

  if (!profile) {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'O perfil da conta ainda não está disponível. Tente novamente.' }
  }

  // Identidades de candidaturas não têm papel cliente. Só entram na página
  // privada que mostra o estado pendente/rejeitado até a aprovação.
  if (profile.account_type === null || profile.account_type === undefined) {
    const { data: candidatura, error: candidaturaError } = await supabase.rpc('my_account_application_status')
    if (candidaturaError) {
      await supabase.auth.signOut({ scope: 'local' })
      return { error: 'Não foi possível consultar o estado da candidatura. Tente novamente.' }
    }
    if (candidatura) redirect('/estado-candidatura')
    redirect('/escolher-tipo')
  }

  const { data: estadoCandidatura } = await supabase.rpc('my_account_application_status')
  if (estadoCandidatura?.status === 'approved') redirect('/estado-candidatura?aprovado=1')

  const status = profile.account_status ?? 'active'
  if (status === 'deactivated') redirect(`/reativar-conta?redirectTo=${encodeURIComponent(redirectTo)}`)
  if (status === 'suspended') {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Esta conta está suspensa. Contacte a administração da plataforma.' }
  }
  if (status === 'pending_deletion') redirect('/conta/configuracoes?pedido=1')
  if (status === 'deleted') {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Esta conta foi eliminada e não pode ser restaurada.' }
  }

  redirect(redirectTo)
}
