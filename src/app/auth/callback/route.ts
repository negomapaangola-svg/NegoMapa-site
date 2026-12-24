import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { destinoSeguro } from '@/lib/redirect-seguro'
import { escolherTipoConta } from '@/lib/actions/perfil-pessoal'

// Recebe o link do email de confirmação, troca o código por sessão
// e redirecciona para a escolha do tipo de conta quando o perfil ainda
// não tem um tipo definido.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const nextParam = searchParams.get('next')
  const safeNext = nextParam === null ? '/escolher-tipo' : (destinoSeguro(nextParam) ?? '/escolher-tipo')

  if (code) {
    const supabase = await createSupabaseServerClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    // O código de verificação (PKCE) fica no navegador onde o registo foi feito.
    // Se o link for aberto noutro navegador ou dispositivo, a troca falha com este código.
    if (error?.code === 'bad_code_verifier') {
      return NextResponse.redirect(new URL('/login?erro=confirmacao-navegador', origin))
    }

    if (!error && data.user) {
      const { data: perfil } = await supabase
        .from('profiles')
        .select('account_type,account_status')
        .eq('id', data.user.id)
        .maybeSingle()

      const destinoSolicitado = new URL(safeNext, origin)
      const tipoSolicitado = destinoSolicitado.pathname === '/escolher-tipo'
        ? destinoSolicitado.searchParams.get('tipo')
        : safeNext === '/cadastrar-empresa' ? 'empresa' : null

      if (tipoSolicitado === 'cliente' || tipoSolicitado === 'profissional' || tipoSolicitado === 'empresa') {
        // A conta base é criada como cliente; a candidatura escolhida segue
        // imediatamente para o formulário correspondente e aguarda aprovação.
        const escolha = await escolherTipoConta('cliente')
        if (!escolha.ok) return NextResponse.redirect(new URL('/escolher-tipo', origin))
        const { data: perfilActualizado } = await supabase
          .from('profiles')
          .select('account_type,account_status')
          .eq('id', data.user.id)
          .maybeSingle()
        const elegivel = perfilActualizado?.account_type === 'cliente' &&
          perfilActualizado.account_status === 'active'
        if (!elegivel) return NextResponse.redirect(new URL('/escolher-tipo', origin))
        // Cliente não tem aprovação: se o registo partiu de uma página protegida,
        // volta a essa página. Profissional e empresa seguem para a candidatura.
        const redirectPedido = destinoSeguro(destinoSolicitado.searchParams.get('redirectTo'))
        const destinoPorTipo = tipoSolicitado === 'cliente'
          ? (redirectPedido ?? '/cadastrar-cliente')
          : tipoSolicitado === 'profissional' ? '/cadastrar-profissional' : '/cadastrar-empresa'
        return NextResponse.redirect(new URL(destinoPorTipo, origin))
      }

      const destino = perfil?.account_type ? safeNext : '/escolher-tipo'
      return NextResponse.redirect(new URL(destino, origin))
    }
  }

  return NextResponse.redirect(new URL('/login?erro=confirmacao', origin))
}
