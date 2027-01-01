'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import type { ActionResult } from '@/lib/actions/vagas'
import { registarErro } from '@/lib/log-seguro'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function idValido(valor: string) {
  return UUID_REGEX.test(valor)
}

function storagePath(value: string): string | null {
  const clean = value.split('?')[0]
  const marker = '/object/'
  const index = clean.indexOf(marker)
  if (index >= 0) {
    const afterObject = clean.slice(index + marker.length)
    const bucketPrefix = 'public/produtos/'
    const signedPrefix = 'sign/produtos/'
    if (afterObject.startsWith(bucketPrefix)) return decodeURIComponent(afterObject.slice(bucketPrefix.length))
    if (afterObject.startsWith(signedPrefix)) return decodeURIComponent(afterObject.slice(signedPrefix.length))
    return null
  }
  return clean.replace(/^\/+/, '')
}

async function obterEmpresaAutorizada(companyId: string) {
  if (!idValido(companyId)) return null
  return getUserCompany(companyId)
}

async function obterPathsImagens(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, produtoId: string) {
  const { data, error } = await supabase.from('produto_imagens').select('url').eq('produto_id', produtoId)
  if (error) throw error
  return (data ?? []).map((item) => storagePath(item.url)).filter((path): path is string => Boolean(path))
}

async function limparImagensProduto(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, paths: string[]) {
  if (!paths.length) return
  const { error } = await supabase.storage.from('produtos').remove(paths)
  if (error) registarErro('Não foi possível remover ficheiros de imagens do produto:', error)
}

async function obterPathsImagensEmpresa(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, companyId: string) {
  const { data: produtos, error: produtosError } = await supabase.from('produtos').select('id').eq('company_id', companyId)
  if (produtosError) throw produtosError
  const ids = (produtos ?? []).map((produto) => produto.id)
  if (!ids.length) return []
  const { data: imagens, error: imagensError } = await supabase.from('produto_imagens').select('url').in('produto_id', ids)
  if (imagensError) throw imagensError
  return (imagens ?? []).map((item) => storagePath(item.url)).filter((path): path is string => Boolean(path))
}

export async function eliminarVaga(vagaId: string, companyId: string): Promise<ActionResult> {
  if (!idValido(vagaId)) return { success: false, error: 'Vaga inválida.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  // O proprietário encerra vagas para as retirar da pesquisa; o histórico de candidaturas mantém-se.
  return { success: false, error: 'Não é permitido eliminar vagas pelo painel da empresa. Utilize “Encerrar vaga” para a retirar da pesquisa.' }
}

export async function eliminarServico(servicoId: string, companyId: string): Promise<ActionResult> {
  if (!idValido(servicoId)) return { success: false, error: 'Serviço inválido.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  const supabase = await createSupabaseServerClient()
  const { data: existente, error: consultaError } = await supabase
    .from('servicos').select('id').eq('id', servicoId).eq('company_id', company.id).maybeSingle()
  if (consultaError || !existente) return { success: false, error: 'Serviço não encontrado ou sem permissão.' }

  const { error } = await supabase.from('servicos').delete().eq('id', servicoId).eq('company_id', company.id)
  if (error) {
    registarErro('Erro ao eliminar serviço:', error)
    return { success: false, error: 'Não foi possível eliminar o serviço. Os pedidos, avaliações e denúncias existentes são preservados.' }
  }

  revalidatePath('/empresa/painel/conteudos')
  revalidatePath('/servicos')
  return { success: true }
}

export async function eliminarProduto(produtoId: string, companyId: string): Promise<ActionResult> {
  if (!idValido(produtoId)) return { success: false, error: 'Produto inválido.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  const supabase = await createSupabaseServerClient()
  let imagePaths: string[]
  try {
    imagePaths = await obterPathsImagens(supabase, produtoId)
  } catch (error) {
    registarErro('Erro ao consultar imagens do produto:', error)
    return { success: false, error: 'Não foi possível verificar as imagens. A operação foi cancelada.' }
  }

  const { data: existente, error: consultaError } = await supabase
    .from('produtos').select('id').eq('id', produtoId).eq('company_id', company.id).maybeSingle()
  if (consultaError || !existente) return { success: false, error: 'Produto não encontrado ou sem permissão.' }

  // A FK preserva pedidos anteriores, desligando-os do produto removido.
  // A eliminação do produto e das referências de imagem ocorre na mesma transacção SQL.
  const { error } = await supabase.from('produtos').delete().eq('id', produtoId).eq('company_id', company.id)
  if (error) {
    registarErro('Erro ao eliminar produto:', error)
    return { success: false, error: 'Não foi possível eliminar o produto. Os pedidos existentes foram preservados.' }
  }

  await limparImagensProduto(supabase, imagePaths)
  revalidatePath('/empresa/painel/conteudos')
  revalidatePath('/produto')
  revalidatePath('/descobrir')
  return { success: true }
}

export async function eliminarEmpresa(companyId: string): Promise<ActionResult> {
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  const supabase = await createSupabaseServerClient()
  let imagePaths: string[]
  try {
    imagePaths = await obterPathsImagensEmpresa(supabase, company.id)
  } catch (error) {
    registarErro('Erro ao consultar imagens da empresa:', error)
    return { success: false, error: 'Não foi possível verificar as imagens da empresa. A operação foi cancelada.' }
  }
  // Vagas abertas e encerradas podem ser removidas com a empresa; candidaturas e denúncias
  // permanecem no histórico com a referência à vaga/empresa desligada pela migração.
  const { error } = await supabase.rpc('eliminar_empresa_propria', { p_company_id: company.id })
  if (error) {
    registarErro('Erro ao eliminar empresa:', error)
    return { success: false, error: 'Não foi possível eliminar a empresa. Os dados históricos foram preservados e a operação foi cancelada.' }
  }

  await limparImagensProduto(supabase, imagePaths)
  revalidatePath('/empresa/painel')
  revalidatePath('/empresas')
  revalidatePath('/vagas')
  revalidatePath('/servicos')
  revalidatePath('/descobrir')
  redirect('/empresa/painel')
}
