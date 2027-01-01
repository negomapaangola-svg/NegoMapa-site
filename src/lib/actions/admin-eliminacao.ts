'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/auth'
import { registarErro } from '@/lib/log-seguro'

export type AdminEliminacaoResult = {
  success: boolean
  error?: string
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TIPOS_VALIDOS = ['empresa', 'servico', 'produto', 'vaga'] as const

type TipoConteudo = (typeof TIPOS_VALIDOS)[number]

function obterPathStorageProduto(value: string): string | null {
  const clean = value.split('?')[0]
  const marker = '/object/'
  const index = clean.indexOf(marker)
  if (index >= 0) {
    const afterObject = clean.slice(index + marker.length)
    if (afterObject.startsWith('public/produtos/')) return decodeURIComponent(afterObject.slice('public/produtos/'.length))
    if (afterObject.startsWith('sign/produtos/')) return decodeURIComponent(afterObject.slice('sign/produtos/'.length))
    return null
  }
  return clean.replace(/^\/+/, '')
}

export async function eliminarConteudoAdmin(
  tipo: TipoConteudo,
  id: string
): Promise<AdminEliminacaoResult> {
  if (!TIPOS_VALIDOS.includes(tipo)) {
    return { success: false, error: 'Tipo de conteúdo inválido.' }
  }

  if (!UUID_RE.test(id)) {
    return { success: false, error: 'Identificador inválido.' }
  }

  if (!(await isAdmin())) {
    return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
  }

  const supabase = await createSupabaseServerClient()
  let imagePaths: string[] = []
  if (tipo === 'produto' || tipo === 'empresa') {
    let produtoIds = [id]
    if (tipo === 'empresa') {
      const { data: produtos, error: productsError } = await supabase.from('produtos').select('id').eq('company_id', id)
      if (productsError) {
        registarErro('Erro ao consultar produtos da empresa antes da eliminação:', productsError)
        return { success: false, error: 'Não foi possível verificar as imagens da empresa. A operação foi cancelada.' }
      }
      produtoIds = (produtos ?? []).map((produto) => produto.id)
    }
    if (produtoIds.length > 0) {
      const { data, error: imagesError } = await supabase.from('produto_imagens').select('url').in('produto_id', produtoIds)
      if (imagesError) {
        registarErro('Erro ao consultar imagens antes da eliminação administrativa:', imagesError)
        return { success: false, error: 'Não foi possível verificar as imagens. A operação foi cancelada.' }
      }
      imagePaths = (data ?? []).map((item) => obterPathStorageProduto(item.url)).filter((path): path is string => Boolean(path))
    }
  }

  const { error } = await supabase.rpc('admin_eliminar_conteudo', {
    p_entity_type: tipo,
    p_entity_id: id,
  })

  if (error) {
    registarErro('Erro ao eliminar conteúdo (admin):', error)

    if (error.message.includes('ACESSO_NEGADO')) {
      return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
    }
    if (error.message.includes('REGISTO_NAO_ENCONTRADO')) {
      return { success: false, error: 'Registo não encontrado ou já eliminado.' }
    }

    return { success: false, error: 'Não foi possível eliminar o registo. A operação foi cancelada e o histórico foi preservado.' }
  }

  if ((tipo === 'produto' || tipo === 'empresa') && imagePaths.length > 0) {
    const { error: storageError } = await supabase.storage.from('produtos').remove(imagePaths)
    if (storageError) registarErro('Não foi possível remover ficheiros de imagens do produto:', storageError)
  }

  if (tipo === 'empresa') {
    revalidatePath('/admin/empresas')
    revalidatePath('/empresas')
    revalidatePath('/vagas')
    revalidatePath('/servicos')
    revalidatePath('/descobrir')
  }

  if (tipo === 'servico') {
    revalidatePath('/admin/servicos')
    revalidatePath('/servicos')
    revalidatePath('/empresa/painel/conteudos')
  }

  if (tipo === 'vaga') {
    revalidatePath('/admin/vagas')
    revalidatePath('/vagas')
  }

  if (tipo === 'produto') {
    revalidatePath('/admin/conteudos')
    revalidatePath('/produto')
    revalidatePath('/descobrir')
    revalidatePath('/empresa/painel/conteudos')
  }

  return { success: true }
}
