import { createHash } from 'crypto'
import { createClient } from '@supabase/supabase-js'

// Limite da pesquisa pública por IP: 300 pedidos por hora (migração 20261217150000).
// Só corre no servidor. Se a configuração ou a chamada falharem, a pesquisa continua
// a funcionar e o erro fica no registo (disponibilidade acima de limite estrito).
const MAXIMO_POR_HORA = 300

function ipDoPedido(request: Request): string {
  const real = request.headers.get('x-real-ip')?.trim()
  if (real) return real
  const encadeado = request.headers.get('x-forwarded-for')?.split(',').pop()?.trim()
  return encadeado || 'desconhecido'
}

export async function pesquisaDentroDoLimite(request: Request): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) {
    console.error('Limite de pesquisa sem configuração do Supabase.')
    return true
  }

  const identificador = createHash('sha256').update(ipDoPedido(request)).digest('hex')
  const supabase = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  const { data, error } = await supabase.rpc('registar_evento_anonimo', {
    p_acao: 'pesquisa',
    p_chave: identificador,
    p_maximo: MAXIMO_POR_HORA,
    p_janela: '1 hour',
  })

  if (error) {
    console.error('Erro no limite de pesquisa. Código:', error.code)
    return true
  }
  return data === true
}
