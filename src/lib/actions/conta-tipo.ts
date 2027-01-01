'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/auth'
import { removerObjectosStorageAdmin } from '@/lib/storage-admin'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type PedidoMudancaTipoConta = {
  id: string
  user_id: string
  requested_account_type: 'profissional' | 'empresa'
  display_name: string
  requested_at: string
}

export type DecisaoMudancaTipoConta = {
  id: string
  user_id: string
  requested_account_type: 'profissional' | 'empresa'
  display_name: string
  requested_at: string
  status: 'approved' | 'rejected'
  reviewed_at: string
  reviewed_by: string
  reviewer_name: string
  review_reason: string
}

export async function listarPedidosMudancaTipoConta(): Promise<{
  ok: boolean
  pedidos: PedidoMudancaTipoConta[]
  message?: string
}> {
  if (!(await isAdmin())) {
    return { ok: false, pedidos: [], message: 'Acesso reservado à administração.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('admin_list_account_type_change_requests')
  if (error) {
    console.error('Erro ao listar pedidos de mudança de tipo. Código:', error.code)
    return { ok: false, pedidos: [], message: 'Não foi possível carregar os pedidos.' }
  }

  return { ok: true, pedidos: (data ?? []) as PedidoMudancaTipoConta[] }
}

export async function listarHistoricoMudancaTipoConta(): Promise<{
  ok: boolean
  decisoes: DecisaoMudancaTipoConta[]
  message?: string
}> {
  if (!(await isAdmin())) {
    return { ok: false, decisoes: [], message: 'Acesso reservado à administração.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('admin_list_account_type_change_history')
  if (error) {
    console.error('Erro ao listar histórico de pedidos de mudança. Código:', error.code)
    return { ok: false, decisoes: [], message: 'Não foi possível carregar o histórico administrativo.' }
  }

  return { ok: true, decisoes: (data ?? []) as DecisaoMudancaTipoConta[] }
}

export async function avaliarPedidoMudancaTipoConta(
  requestId: string,
  decisao: 'approve' | 'reject',
  motivo: string,
): Promise<{ ok: boolean; message: string }> {
  if (!(await isAdmin())) {
    return { ok: false, message: 'Acesso reservado à administração.' }
  }
  if (!UUID.test(requestId) || (decisao !== 'approve' && decisao !== 'reject')) {
    return { ok: false, message: 'Pedido ou decisão inválidos.' }
  }

  const reason = typeof motivo === 'string' ? motivo.trim() : ''
  if (reason.length < 10 || reason.length > 1000) {
    return { ok: false, message: 'Indique um motivo entre 10 e 1000 caracteres para aprovar ou rejeitar.' }
  }

  const supabase = await createSupabaseServerClient()
  const ficheiros: Array<{ bucket: string; path: string }> = []
  if (decisao === 'reject') {
    const { data: pedidos } = await supabase.rpc('admin_list_account_type_change_requests')
    const pedido = ((pedidos ?? []) as PedidoMudancaTipoConta[]).find(item => item.id === requestId)
    if (pedido) {
      if (pedido.requested_account_type === 'profissional') {
        const { data: perfil } = await supabase.from('profissionais')
          .select('bi_foto_path,avatar_url').eq('user_id', pedido.user_id).maybeSingle()
        if (perfil?.bi_foto_path?.startsWith(pedido.user_id + '/')) ficheiros.push({ bucket: 'documentos-privados', path: perfil.bi_foto_path })
        if (perfil?.avatar_url?.startsWith(pedido.user_id + '/')) ficheiros.push({ bucket: 'profissionais-avatars', path: perfil.avatar_url })
      } else {
        const { data: empresaRef } = await supabase.from('companies').select('id').eq('user_id', pedido.user_id).maybeSingle()
        if (empresaRef?.id) {
          const { data: empresaRaw } = await supabase.rpc('admin_obter_empresa', { p_id: empresaRef.id })
          const empresa = (Array.isArray(empresaRaw) ? empresaRaw[0] : empresaRaw) as { logo_url?: string | null; documento_legalizacao_path?: string | null } | null
          if (empresa?.logo_url?.startsWith(pedido.user_id + '/')) ficheiros.push({ bucket: 'empresas-logos', path: empresa.logo_url })
          if (empresa?.documento_legalizacao_path?.startsWith(pedido.user_id + '/')) ficheiros.push({ bucket: 'documentos-privados', path: empresa.documento_legalizacao_path })
        }
      }
    }
  }
  const { data, error } = await supabase.rpc('admin_review_account_type_change', {
    p_request_id: requestId,
    p_decision: decisao,
    p_reason: reason,
  })

  if (error || !data) {
    console.error('Erro ao avaliar pedido de mudança de tipo. Código:', error?.code)
    return { ok: false, message: 'Não foi possível avaliar o pedido. Actualize a lista e tente novamente.' }
  }

  if (decisao === 'reject') await removerObjectosStorageAdmin(ficheiros)

  revalidatePath('/admin')
  revalidatePath('/admin/pedidos-tipo-conta')
  revalidatePath('/conta')
  revalidatePath('/conta/configuracoes')
  revalidatePath('/perfil')

  return {
    ok: true,
    message: decisao === 'approve'
      ? 'Candidatura aprovada. O tipo de conta e o perfil foram activados.'
      : 'Candidatura rejeitada. Os dados do perfil foram eliminados; o utilizador pode enviar uma nova candidatura.',
  }
}
