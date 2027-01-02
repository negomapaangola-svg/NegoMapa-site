'use server'

import { obterContextoUtilizador, type ContextoUtilizador } from '@/lib/permissoes'
import { createSupabaseServerClient } from '@/lib/supabase-server'

type ContextoNavegacaoBase = {
  autenticado: boolean
  profissional: boolean
  estadoProfissional: string | null
  empresa: boolean
  empresaAprovada: boolean
  administrador: boolean
  accountType: string | null
  contaAtiva: boolean
}

export type IdentidadeNavegacao = { nome: string | null; avatarUrl: string | null }

/** Nome e imagem de perfil da conta, conforme o tipo (profissional, empresa ou cliente). */
async function obterIdentidade(contexto: ContextoUtilizador): Promise<IdentidadeNavegacao> {
  const vazio: IdentidadeNavegacao = { nome: null, avatarUrl: null }
  if (!contexto.autenticado || !contexto.userId || contexto.administrador) return vazio
  const supabase = await createSupabaseServerClient()

  if (contexto.accountType === 'profissional' && contexto.profissional) {
    const { data } = await supabase.from('profissionais').select('nome,avatar_url').eq('user_id', contexto.userId).limit(1).maybeSingle()
    return { nome: data?.nome ?? null, avatarUrl: data?.avatar_url ?? null }
  }
  if (contexto.accountType === 'empresa' && contexto.empresa) {
    const { data } = await supabase.from('companies').select('name,logo_url').eq('user_id', contexto.userId).limit(1).maybeSingle()
    return { nome: data?.name ?? null, avatarUrl: data?.logo_url ?? null }
  }
  const { data } = await supabase.from('profiles').select('nome,avatar_url').eq('id', contexto.userId).maybeSingle()
  return { nome: data?.nome ?? null, avatarUrl: data?.avatar_url ?? null }
}

export async function obterContextoNavegacao(): Promise<ContextoNavegacaoBase & Partial<IdentidadeNavegacao>> {
  const contexto = await obterContextoUtilizador()
  const identidade = await obterIdentidade(contexto)
  return {
    autenticado: contexto.autenticado,
    profissional: contexto.profissional,
    estadoProfissional: contexto.estadoProfissional,
    empresa: contexto.empresa,
    empresaAprovada: contexto.empresaAprovada,
    administrador: contexto.administrador,
    accountType: contexto.accountType,
    contaAtiva: contexto.contaAtiva,
    nome: identidade.nome,
    avatarUrl: identidade.avatarUrl,
  }
}
