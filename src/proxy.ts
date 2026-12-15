import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const supabaseResponse = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return supabaseResponse

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() { return request.cookies.getAll() },
      setAll(values) {
        values.forEach(({ name, value, options }) => {
          request.cookies.set(name, value)
          supabaseResponse.cookies.set(name, value, options)
        })
      },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return supabaseResponse

  const path = request.nextUrl.pathname
  const rotaMfa = path === '/auth/mfa/setup' || path === '/auth/mfa/verify'

  const { data: perfil, error: profileError } = await supabase
    .from('profiles')
    .select('account_type,is_active')
    .eq('id', user.id)
    .maybeSingle()

  if (!profileError && perfil?.is_active === false) {
    await supabase.auth.signOut({ scope: 'local' })
    const destino = request.nextUrl.clone()
    destino.pathname = '/login'
    destino.search = '?erro=conta-desactivada'
    const resposta = NextResponse.redirect(destino)
    supabaseResponse.cookies.getAll().forEach(cookie => resposta.cookies.set(cookie))
    return resposta
  }

  let accountType = perfil?.account_type ?? null
  if ((profileError?.code === '42703' || profileError?.code === 'PGRST204')) {
    const { data: perfilLegado, error: legacyError } = await supabase
      .from('profiles')
      .select('account_type')
      .eq('id', user.id)
      .maybeSingle()
    if (legacyError) return NextResponse.json({ error: 'Não foi possível validar a conta.' }, { status: 503 })
    accountType = perfilLegado?.account_type ?? null
  } else if (profileError) {
    return NextResponse.json({ error: 'Não foi possível validar a conta.' }, { status: 503 })
  }

  if (rotaMfa) return supabaseResponse

  // A deteção de papel é feita separadamente do AAL: precisamos reconhecer
  // administradores ainda em AAL1 para os encaminhar para inscrição/desafio.
  const { data: admin, error: adminError } = await supabase.rpc('is_admin')
  if (adminError) return NextResponse.json({ error: 'Não foi possível validar as permissões da conta.' }, { status: 503 })

  if (admin === true) {
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors()
    if (factorsError) return NextResponse.json({ error: 'Não foi possível validar os fatores de autenticação.' }, { status: 503 })
    const hasVerifiedTotp = factors?.totp?.some((factor) => factor.status === 'verified') ?? false

    if (!hasVerifiedTotp) {
      const destino = request.nextUrl.clone()
      destino.pathname = '/auth/mfa/setup'
      destino.search = ''
      return NextResponse.redirect(destino)
    }

    const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (assuranceError) return NextResponse.json({ error: 'Não foi possível validar o nível de autenticação.' }, { status: 503 })
    if (assurance.currentLevel !== 'aal2') {
      const destino = request.nextUrl.clone()
      destino.pathname = '/auth/mfa/verify'
      destino.search = ''
      return NextResponse.redirect(destino)
    }
  } else {
    // Para qualquer utilizador que tenha optado por MFA, exigir AAL2
    // antes de permitir a navegação autenticada.
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors()
    if (factorsError) return NextResponse.json({ error: 'Não foi possível validar os fatores de autenticação.' }, { status: 503 })
    const hasVerifiedFactor = [
      ...(factors?.totp ?? []),
    ].some((factor) => factor.status === 'verified')
    if (hasVerifiedFactor) {
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (assuranceError) return NextResponse.json({ error: 'Não foi possível validar o nível de autenticação.' }, { status: 503 })
      if (assurance.currentLevel !== 'aal2') {
        const destino = request.nextUrl.clone()
        destino.pathname = '/auth/mfa/verify'
        destino.search = ''
        return NextResponse.redirect(destino)
      }
    }
  }

  if (path === '/escolher-tipo' || path.startsWith('/auth') || path.startsWith('/api') || path === '/logout') {
    return supabaseResponse
  }

  if (accountType) return supabaseResponse

  const destino = request.nextUrl.clone()
  destino.pathname = '/escolher-tipo'
  destino.search = ''
  const resposta = NextResponse.redirect(destino)
  supabaseResponse.cookies.getAll().forEach(cookie => resposta.cookies.set(cookie))
  return resposta
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
