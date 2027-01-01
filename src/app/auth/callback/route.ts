import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { destinoSeguro } from '@/lib/redirect-seguro'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const nextParam = searchParams.get('next')
  const safeNext = nextParam === null ? '/login' : (destinoSeguro(nextParam) ?? '/login')

  if (!code) return NextResponse.redirect(new URL('/login?erro=confirmacao', origin))

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)

  if (error?.code === 'bad_code_verifier') {
    return NextResponse.redirect(new URL('/login?erro=confirmacao-navegador', origin))
  }
  if (error || !data.user) {
    return NextResponse.redirect(new URL('/login?erro=confirmacao', origin))
  }

  // Administradores não têm tipo de conta de cliente/profissional/empresa.
  // Verificar o papel antes do fluxo genérico que encaminha contas sem tipo.
  const { data: adminRole, error: adminRoleError } = await supabase.rpc('is_admin_papel')
  if (!adminRoleError && adminRole === true) {
    return NextResponse.redirect(new URL('/admin', origin))
  }

  // O botão Google da página de entrada é exclusivamente para contas existentes.
  // Identidades OAuth recém-criadas pelo Supabase não equivalem a uma conta NegóMapa:
  // exigimos um tipo de conta já concluído ou uma candidatura registada.
  if (searchParams.get('flow') === 'login' && data.user.app_metadata?.provider === 'google') {
    const { data: perfilGoogle, error: perfilGoogleError } = await supabase
      .from('profiles')
      .select('account_type')
      .eq('id', data.user.id)
      .maybeSingle()

    if (perfilGoogleError || !perfilGoogle) {
      await supabase.auth.signOut({ scope: 'local' })
      return NextResponse.redirect(new URL('/login?erro=google-verificacao', origin))
    }

    if (!perfilGoogle.account_type) {
      const { data: candidatura, error: candidaturaError } = await supabase.rpc('my_account_application_status')
      if (candidaturaError) {
        await supabase.auth.signOut({ scope: 'local' })
        return NextResponse.redirect(new URL('/login?erro=google-verificacao', origin))
      }
      if (!candidatura) {
        await supabase.auth.signOut({ scope: 'local' })
        return NextResponse.redirect(new URL('/login?erro=google-sem-conta', origin))
      }
    }
  }

  const metadata = data.user.user_metadata ?? {}
  const tipoRegisto = metadata.registration_type

  // O papel cliente só é atribuído quando o formulário de cliente foi preenchido
  // antes do signup. Profissionais e empresas permanecem sem tipo até aprovação.
  if (tipoRegisto === 'cliente') {
    const { error: cadastroError } = await supabase.rpc('complete_customer_signup', {
      p_nome: String(metadata.customer_name ?? ''),
      p_morada: String(metadata.customer_address ?? ''),
      p_telefone: String(metadata.customer_phone ?? ''),
    })
    if (cadastroError) {
      await supabase.auth.signOut({ scope: 'local' })
      return NextResponse.redirect(new URL('/login?erro=cadastro-cliente', origin))
    }
    return NextResponse.redirect(new URL('/conta', origin))
  }

  if (tipoRegisto === 'profissional' || safeNext === '/cadastrar-profissional') {
    return NextResponse.redirect(new URL('/cadastrar-profissional', origin))
  }
  if (tipoRegisto === 'empresa' || safeNext === '/cadastrar-empresa') {
    return NextResponse.redirect(new URL('/cadastrar-empresa', origin))
  }

  const { data: perfil } = await supabase
    .from('profiles')
    .select('account_type')
    .eq('id', data.user.id)
    .maybeSingle()

  return NextResponse.redirect(new URL(perfil?.account_type ? safeNext : '/escolher-tipo', origin))
}
