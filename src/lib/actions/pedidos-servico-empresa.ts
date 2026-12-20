'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TRANSICOES: Record<string, string[]> = { novo: ['em_analise','aceite','recusado'], em_analise: ['aceite','recusado'], aceite: ['concluido','cancelado'] }

export async function listarPedidosServicoEmpresa(empresaId?: string) {
  const empresa = await getUserCompany(empresaId)
  if (!empresa) return { success: false as const, error: 'Empresa não encontrada ou sem permissão.' }
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.from('pedidos_servico_empresa')
    .select('id,servico_id,titulo,descricao,provincia,data_preferida,orcamento,contacto,estado,criada_em,servico:servicos(titulo)')
    .eq('empresa_id', empresa.id).order('criada_em', { ascending: false })
  if (error) {
    console.error('Erro ao listar pedidos de serviços da empresa:', error.code)
    return { success: false as const, error: 'Não foi possível carregar os pedidos.' }
  }
  return { success: true as const, data: data ?? [] }
}

export async function actualizarEstadoPedidoServicoEmpresa(pedidoId: string, estado: string, empresaId?: string) {
  if (!UUID.test(pedidoId) || !['em_analise','aceite','recusado','concluido','cancelado'].includes(estado)) {
    return { success: false, error: 'Pedido ou estado inválido.' }
  }
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Sessão expirada.' }
  const empresa = await getUserCompany(empresaId)
  if (!empresa) return { success: false, error: 'Empresa não encontrada.' }
  const { data: atual, error: leitura } = await supabase.from('pedidos_servico_empresa')
    .select('id,estado').eq('id', pedidoId).eq('empresa_id', empresa.id).maybeSingle()
  if (leitura || !atual) return { success: false, error: 'Pedido não encontrado.' }
  if (!(TRANSICOES[atual.estado] ?? []).includes(estado)) return { success: false, error: 'Esta alteração não é permitida para o estado actual.' }
  const { data, error } = await supabase.from('pedidos_servico_empresa').update({ estado, actualizado_em: new Date().toISOString() })
    .eq('id', pedidoId).eq('empresa_id', empresa.id).eq('estado', atual.estado).select('id')
  if (error || !data?.length) return { success: false, error: 'Não foi possível actualizar o pedido. Actualize a página.' }
  revalidatePath('/empresa/painel/pedidos-servico')
  revalidatePath('/pedidos')
  return { success: true }
}
