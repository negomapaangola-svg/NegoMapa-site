'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/auth'
import { removerObjectosStorageAdmin } from '@/lib/storage-admin'
import { registarErro } from '@/lib/log-seguro'

export type AdminEliminacaoResult = {
  success: boolean
  error?: string
  warning?: string
}

type StorageObject = { bucket: string; path: string }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TIPOS_VALIDOS = ['empresa', 'servico', 'produto', 'vaga'] as const

type TipoConteudo = (typeof TIPOS_VALIDOS)[number]

function caminhoSeguro(path: unknown, prefixo: string): path is string {
  return typeof path === 'string'
    && path.startsWith(prefixo + '/')
    && !path.startsWith('/')
    && !path.includes('..')
    && !path.includes('\\')
}

async function obterObjectosStorage(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  tipo: TipoConteudo,
  id: string
): Promise<StorageObject[]> {
  const objects: StorageObject[] = []

  if (tipo === 'produto') {
    const { data: produto } = await supabase.from('produtos').select('company_id').eq('id', id).maybeSingle()
    if (produto?.company_id) {
      const { data: imagens } = await supabase.from('produto_imagens').select('url').eq('produto_id', id)
      for (const imagem of imagens ?? []) {
        if (caminhoSeguro(imagem.url, produto.company_id)) objects.push({ bucket: 'produtos', path: imagem.url })
      }
    }
  }

  if (tipo === 'empresa') {
    const { data: empresa } = await supabase
      .from('companies')
      .select('id,user_id,logo_url,documento_legalizacao_path')
      .eq('id', id)
      .maybeSingle()
    if (!empresa) return objects

    if (empresa.user_id && caminhoSeguro(empresa.logo_url, empresa.user_id)) {
      objects.push({ bucket: 'empresas-logos', path: empresa.logo_url })
    }
    if (empresa.user_id && caminhoSeguro(empresa.documento_legalizacao_path, empresa.user_id)) {
      objects.push({ bucket: 'documentos-privados', path: empresa.documento_legalizacao_path })
    }

    const { data: produtos } = await supabase.from('produtos').select('id').eq('company_id', id)
    const productIds = (produtos ?? []).map((produto) => produto.id)
    if (productIds.length) {
      const { data: imagens } = await supabase.from('produto_imagens').select('url').in('produto_id', productIds)
      for (const imagem of imagens ?? []) {
        if (caminhoSeguro(imagem.url, id)) objects.push({ bucket: 'produtos', path: imagem.url })
      }
    }
  }

  return objects
}

export async function eliminarConteudoAdmin(
  tipo: TipoConteudo,
  id: string
): Promise<AdminEliminacaoResult> {
  if (!TIPOS_VALIDOS.includes(tipo)) return { success: false, error: 'Tipo de conteúdo inválido.' }
  if (!UUID_RE.test(id)) return { success: false, error: 'Identificador inválido.' }
  if (!(await isAdmin())) return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }

  if (tipo === 'vaga') {
    return { success: false, error: 'As vagas não podem ser eliminadas porque têm histórico de candidaturas e notificações. Utilize o encerramento da vaga.' }
  }

  const supabase = await createSupabaseServerClient()
  const objects = await obterObjectosStorage(supabase, tipo, id)
  const { error } = await supabase.rpc('admin_eliminar_conteudo', {
    p_entity_type: tipo,
    p_entity_id: id,
  })

  if (error) {
    registarErro('Erro ao eliminar conteúdo (admin):', error)
    if (error.message.includes('ACESSO_NEGADO')) return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
    if (error.message.includes('REGISTO_NAO_ENCONTRADO')) return { success: false, error: 'Registo não encontrado ou já eliminado.' }
    if (error.message.includes('VAGA_HISTORICA_PRESERVADA')) return { success: false, error: 'A vaga tem histórico e deve ser encerrada, não eliminada.' }
    return { success: false, error: 'Não foi possível eliminar o registo. A operação foi cancelada e o histórico foi preservado.' }
  }

  let warning: string | undefined
  if (objects.length && !(await removerObjectosStorageAdmin(objects))) {
    warning = 'O registo foi eliminado, mas alguns ficheiros não puderam ser removidos do Storage. A equipa técnica deve verificar o armazenamento.'
  }

  if (tipo === 'empresa') {
    revalidatePath('/admin/empresas')
    revalidatePath('/empresas')
    revalidatePath('/vagas')
    revalidatePath('/servicos')
    revalidatePath('/produto')
    revalidatePath('/empresa/painel')
    revalidatePath('/empresa/painel/conteudos')
  }
  if (tipo === 'servico') {
    revalidatePath('/admin/servicos')
    revalidatePath('/servicos')
    revalidatePath('/empresa/painel/conteudos')
  }
  if (tipo === 'produto') {
    revalidatePath('/admin/conteudos')
    revalidatePath('/produto')
    revalidatePath('/descobrir')
    revalidatePath('/empresa/painel/conteudos')
  }

  return { success: true, warning }
}
