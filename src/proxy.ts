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

  const { data: perfil, error: profileError } = await supabase
    .from('profiles')
    .select('account_type,is_active')
    .eq('id', user.id)
    .maybeSingle()

  const path = request.nextUrl.pathname

  if (!profileError && perfil?.is_active === false) {
    // Conta desactivada (não suspensa nem eliminada) pode chegar à página de reativação com a sessão activa.
    if (path.startsWith('/reativar-conta')) {
      const { data: estado, error: estadoError } = await supabase
        .from('profiles')
        .select('account_status')
        .eq('id', user.id)
        .maybeSingle()
      if (!estadoError && estado?.account_status === 'deactivated') return supabaseResponse
    }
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
    // Compatibilidade temporária com ambientes onde a migração ainda não foi aplicada.
    const { data: perfilLegado, error: legacyError } = await supabase
      .from('profiles')
      .select('account_type')
      .eq('id', user.id)
      .maybeSingle()
    if (legacyError) return supabaseResponse
    accountType = perfilLegado?.account_type ?? null
  } else if (profileError) {
    // Não alterar sessões por falhas transitórias de leitura.
    return supabaseResponse
  }

  // Contas sem tipo precisam destas rotas para concluir a escolha e os cadastros iniciais.
  // Sem elas, o redireccionamento para /escolher-tipo cria um ciclo: o botão navega e volta atrás.
  // Cada página continua a validar a sessão e o estado da conta.
  const rotasSemTipo = [
    '/escolher-tipo',
    '/cadastrar-cliente',
    '/cadastrar-profissional',
    '/cadastrar-empresa',
    '/estado-candidatura',
  ]
  if (
    rotasSemTipo.some((rota) => path === rota || path.startsWith(rota + '/')) ||
    path.startsWith('/auth') || path.startsWith('/api') || path === '/logout'
  ) {
    return supabaseResponse
  }

  if (accountType) return supabaseResponse

  // Administradores não escolhem tipo de conta: sem esta excepção, /admin e
  // /escolher-tipo redirecionam-se mutuamente. Só se consulta para contas sem tipo.
  // A primeira fase da sessão administrativa ainda é aal1. is_admin() exige aal2
  // e faria o proxy enviar o administrador para /escolher-tipo antes do MFA.
  // is_admin_papel() reconhece o papel activo sem conceder acesso ao painel;
  // o AdminLayout continua a exigir aal2 antes de renderizar qualquer conteúdo.
  const { data: eAdmin, error: adminError } = await supabase.rpc('is_admin_papel')
  if (adminError) return supabaseResponse
  if (eAdmin === true) return supabaseResponse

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
