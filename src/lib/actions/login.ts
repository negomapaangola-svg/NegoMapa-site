'use server'

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/auth'
import { redirectSeguro } from '@/lib/redirect-seguro'
import { headers } from 'next/headers'
import { consumirLimite, obterIdentificadorRede } from '@/lib/rate-limit'

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const redirectTo = redirectSeguro(formData.get('redirectTo') as string | null)

  if (!email || !password) {
    return { error: 'Email e senha são obrigatórios' }
  }

  const cleanEmail = email.trim().toLowerCase()
  const requestHeaders = await headers()
  const ip = obterIdentificadorRede(requestHeaders)

  const limiteIp = await consumirLimite({
    scope: 'auth-login-ip',
    identifier: ip,
    limit: 10,
    windowSeconds: 900,
    blockSeconds: 900,
  })
  if (limiteIp.status === 'unavailable') {
    return { error: 'O serviço de autenticação está temporariamente indisponível. Tente novamente.' }
  }
  if (limiteIp.status === 'limited') {
    return { error: 'Demasiadas tentativas de início de sessão. Tente novamente mais tarde.' }
  }

  const limiteEmail = await consumirLimite({
    scope: 'auth-login-email',
    identifier: cleanEmail,
    limit: 5,
    windowSeconds: 900,
    blockSeconds: 900,
  })
  if (limiteEmail.status === 'unavailable') {
    return { error: 'O serviço de autenticação está temporariamente indisponível. Tente novamente.' }
  }
  if (limiteEmail.status === 'limited') {
    return { error: 'Não foi possível iniciar sessão. Aguarde antes de tentar novamente.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  })

  if (error) {
    return {
      error: error.code === 'user_banned'
        ? 'Esta conta está suspensa. Contacte a administração da plataforma.'
        : error.message,
    }
  }

  if (!data.session || !data.user) {
    return { error: 'Sessão não criada. Tente novamente.' }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('account_status')
    .eq('id', data.user.id)
    .maybeSingle()

  const status = profile?.account_status ?? 'active'

  if (status === 'deactivated') {
    redirect(`/reativar-conta?redirectTo=${encodeURIComponent(redirectTo)}`)
  }

  if (status === 'suspended') {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Esta conta está suspensa. Contacte a administração da plataforma.' }
  }

  if (status === 'pending_deletion') {
    redirect('/conta/configuracoes?pedido=1')
  }

  if (status === 'deleted') {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Esta conta foi eliminada e não pode ser restaurada.' }
  }

  if (profileError && !(profileError.code === '42703' || profileError.code === 'PGRST204')) {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Não foi possível confirmar o estado da conta. Tente novamente.' }
  }

  const adminCheck = await isAdmin()
  if (adminCheck && redirectTo === '/') {
    redirect('/admin')
  }

  redirect(redirectTo)
}