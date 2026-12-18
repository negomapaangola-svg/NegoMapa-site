import { createSupabaseServerClient } from './supabase-server'

export async function getSession() {
  const supabase = await createSupabaseServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  return session ?? null
}

export async function getUser() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user ?? null
}

export async function isAdmin(): Promise<boolean> {
  const user = await getUser()
  if (!user) return false

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('is_admin')

  if (error) {
    console.error('[isAdmin] Error checking admin status:', error.message)
    return false
  }

  return data === true
}

/** Administrador activo, independentemente de a sessão ter MFA. Usar só para decidir se deve pedir o código. */
export async function isAdminPapel(): Promise<boolean> {
  const user = await getUser()
  if (!user) return false

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('is_admin_papel')

  if (error) {
    console.error('[isAdminPapel] Error checking admin role:', error.message)
    return false
  }

  return data === true
}

/** Nível de autenticação da sessão actual: aal1 (palavra-passe) ou aal2 (com código MFA). */
export async function getNivelAutenticacao(): Promise<{ atual: 'aal1' | 'aal2' | null; proximo: 'aal1' | 'aal2' | null }> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

  if (error || !data) return { atual: null, proximo: null }

  return {
    atual: data.currentLevel === 'aal2' ? 'aal2' : data.currentLevel === 'aal1' ? 'aal1' : null,
    proximo: data.nextLevel === 'aal2' ? 'aal2' : data.nextLevel === 'aal1' ? 'aal1' : null,
  }
}
