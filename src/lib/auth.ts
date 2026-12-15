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

/**
 * Checks the account role only. Do not use this helper to authorize
 * administrative data mutations: database RLS/RPC authorization uses
 * public.is_admin(), which also requires an AAL2 JWT.
 */
export async function isAdmin(): Promise<boolean> {
  const user = await getUser()
  if (!user) return false

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('is_admin_role')

  if (error) {
    console.error('[isAdmin] Error checking admin role:', error.message)
    return false
  }

  return data === true
}
