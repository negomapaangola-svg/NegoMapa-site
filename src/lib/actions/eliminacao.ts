'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import type { ActionResult } from '@/lib/actions/vagas'
import { removerObjectosStorageAdmin } from '@/lib/storage-admin'
import { registarErro } from '@/lib/log-seguro'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type StorageObject = { bucket: string; path: string }

function idValido(valor: string) {
  return UUID_REGEX.test(valor)
}

function caminhoSeguro(path: unknown, prefixo: string): path is string {
  return typeof path === 'string'
    && path.startsWith(prefixo + '/')
    && !path.startsWith('/')
    && !path.includes('..')
    && !path.includes('\\')
}

async function obterEmpresaAutorizada(companyId: string) {
  if (!idValido(companyId)) return null
  return getUserCompany(companyId)
}

async function obterObjectosStorageEmpresa(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  companyId: string
): Promise<StorageObject[]> {
  const { data: empresa } = await supabase
    .from('companies')
    .select('user_id,logo_url,documento_legalizacao_path')
    .eq('id', companyId)
    .maybeSingle()

  if (!empresa) return []
  const objects: StorageObject[] = []
  if (empresa.user_id && caminhoSeguro(empresa.logo_url, empresa.user_id)) {
    objects.push({ bucket: 'empresas-logos', path: empresa.logo_url })
  }
  if (empresa.user_id && caminhoSeguro(empresa.documento_legalizacao_path, empresa.user_id)) {
    objects.push({ bucket: 'documentos-privados', path: empresa.documento_legalizacao_path })
  }

  const { data: produtos } = await supabase
    .from('produtos')
    .select('id')
    .eq('company_id', companyId)
  const ids = (produtos ?? []).map((produto) => produto.id)
  if (ids.length) {
    const { data: imagens } = await supabase
      .from('produto_imagens')
      .select('url')
      .in('produto_id', ids)
    for (const imagem of imagens ?? []) {
      if (caminhoSeguro(imagem.url, companyId)) {
        objects.push({ bucket: 'produtos', path: imagem.url })
      }
    }
  }
  return objects
}

async function limparStorage(objects: StorageObject[]): Promise<string | undefined> {
  if (!objects.length) return undefined
  const ok = await removerObjectosStorageAdmin(objects)
  return ok ? undefined : 'Os dados foram eliminados, mas alguns ficheiros não puderam ser removidos do armazenamento. A equipa técnica deve verificar o Storage.'
}

export async function eliminarVaga(vagaId: string, companyId: string): Promise<ActionResult> {
  if (!idValido(vagaId)) return { success: false, error: 'Vaga inválida.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  return { success: false, error: 'Não é permitido eliminar vagas. Utilize a opção “Encerrar vaga” para a retirar da pesquisa.' }
}

export async function eliminarServico(servicoId: string, companyId: string): Promise<ActionResult> {
  if (!idValido(servicoId) || !idValido(companyId)) return { success: false, error: 'Serviço ou empresa inválidos.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('eliminar_conteudo_empresa', {
    p_tipo: 'servico',
    p_conteudo_id: servicoId,
    p_company_id: company.id,
  })

  if (error) {
    registarErro('Erro ao eliminar serviço:', error)
    if (error.message.includes('REGISTO_NAO_ENCONTRADO')) return { success: false, error: 'Serviço não encontrado ou já eliminado.' }
    return { success: false, error: 'Não foi possível eliminar o serviço. Os pedidos e o histórico dos clientes foram protegidos.' }
  }

  revalidatePath('/empresa/painel/conteudos')
  revalidatePath('/servicos')
  revalidatePath('/empresa/painel/conteudos')
  revalidatePath('/empresa/painel/pedidos')
  return { success: true }
}

export async function eliminarServicoProfissional(servicoId: string): Promise<ActionResult> {
  if (!idValido(servicoId)) return { success: false, error: 'Serviço inválido.' }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('eliminar_servico_profissional', {
    p_servico_id: servicoId,
  })

  if (error) {
    registarErro('Erro ao eliminar serviço profissional:', error)
    if (error.message.includes('REGISTO_NAO_ENCONTRADO')) return { success: false, error: 'Serviço não encontrado ou já eliminado.' }
    return { success: false, error: 'Não foi possível eliminar o serviço. Os pedidos e o histórico dos clientes foram protegidos.' }
  }

  revalidatePath('/conta/conteudo')
  revalidatePath('/servicos')
  revalidatePath('/conta')
  return { success: true }
}

export async function eliminarProduto(produtoId: string, companyId: string): Promise<ActionResult> {
  if (!idValido(produtoId) || !idValido(companyId)) return { success: false, error: 'Produto ou empresa inválidos.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc('eliminar_conteudo_empresa', {
    p_tipo: 'produto',
    p_conteudo_id: produtoId,
    p_company_id: company.id,
  })

  if (error) {
    registarErro('Erro ao eliminar produto:', error)
    if (error.message.includes('REGISTO_NAO_ENCONTRADO')) return { success: false, error: 'Produto não encontrado ou já eliminado.' }
    return { success: false, error: 'Não foi possível eliminar o produto. Os pedidos anteriores foram preservados.' }
  }

  const manifest = data as { objects?: StorageObject[] } | null
  const objects = Array.isArray(manifest?.objects)
    ? manifest.objects.filter((item) => item.bucket === 'produtos' && caminhoSeguro(item.path, company.id))
    : []
  const warning = await limparStorage(objects)
  revalidatePath('/produto')
  revalidatePath('/descobrir')
  revalidatePath('/empresa/painel/conteudos')
  revalidatePath('/empresa/painel/pedidos')
  return { success: true, warning }
}

export async function eliminarEmpresa(companyId: string): Promise<ActionResult> {
  if (!idValido(companyId)) return { success: false, error: 'Empresa inválida.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  const supabase = await createSupabaseServerClient()
  const objects = await obterObjectosStorageEmpresa(supabase, company.id)

  // A RPC preserva candidaturas, pedidos, avaliações e conversas, mesmo quando
  // existem vagas encerradas. A conta do proprietário é devolvida a cliente.
  const { error } = await supabase.rpc('eliminar_empresa_propria', { p_company_id: company.id })
  if (error) {
    registarErro('Erro ao eliminar empresa:', error)
    return { success: false, error: 'Não foi possível eliminar a empresa. Os dados associados foram mantidos.' }
  }

  const warning = await limparStorage(objects)
  revalidatePath('/empresa/painel')
  revalidatePath('/empresas')
  revalidatePath('/vagas')
  revalidatePath('/servicos')
  revalidatePath('/produto')
  revalidatePath('/descobrir')
  revalidatePath('/empresa/painel/conteudos')
  return { success: true, warning }
}
