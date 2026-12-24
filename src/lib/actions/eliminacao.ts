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

async function obterEmpresaAutorizada(companyId: string) {
  if (!idValido(companyId)) return null
  return getUserCompany(companyId)
}

export async function eliminarVaga(vagaId: string, companyId: string): Promise<ActionResult> {
  if (!idValido(vagaId)) return { success: false, error: 'Vaga inválida.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  // A vaga é um registo histórico: o proprietário deve encerrá-la, nunca eliminá-la.
  return { success: false, error: 'Não é permitido eliminar vagas. Utilize a opção “Encerrar vaga” para a retirar da pesquisa.' }
}

export async function eliminarServico(servicoId: string, companyId: string): Promise<ActionResult> {
  if (!idValido(servicoId)) return { success: false, error: 'Serviço inválido.' }
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase
    .from('servicos')
    .delete()
    .eq('id', servicoId)
    .eq('company_id', company.id)

  if (error) {
    registarErro('Erro ao eliminar serviço:', error)
    return { success: false, error: 'Não foi possível eliminar o serviço. Tente novamente.' }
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
  const { error: imagensError } = await supabase
    .from('produto_imagens')
    .delete()
    .eq('produto_id', produtoId)

  if (imagensError) {
    registarErro('Erro ao eliminar imagens do produto:', imagensError)
    return { success: false, error: 'Não foi possível eliminar as imagens do produto.' }
  }

  const { error } = await supabase
    .from('produtos')
    .delete()
    .eq('id', produtoId)
    .eq('company_id', company.id)

  if (error) {
    registarErro('Erro ao eliminar produto:', error)
    return { success: false, error: 'Não foi possível eliminar o produto. Tente novamente.' }
  }

  revalidatePath('/empresa/painel/conteudos')
  revalidatePath('/produto')
  return { success: true }
}

export async function eliminarEmpresa(companyId: string): Promise<ActionResult> {
  const company = await obterEmpresaAutorizada(companyId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }

  const supabase = await createSupabaseServerClient()

  // Impede que a eliminação da empresa seja usada para contornar a proibição
  // de eliminar vagas e o histórico associado.
  const { data: vagasAssociadas, error: vagasError } = await supabase
    .from('vagas')
    .select('id')
    .eq('company_id', company.id)

  if (vagasError) {
    registarErro('Erro ao verificar vagas associadas à empresa:', vagasError)
    return { success: false, error: 'Não foi possível verificar as vagas da empresa. A operação foi cancelada.' }
  }

  if ((vagasAssociadas ?? []).length > 0) {
    return { success: false, error: 'Esta empresa tem vagas associadas. Encerre as vagas antes de solicitar a eliminação da empresa.' }
  }

  // Remoção e devolução a cliente numa só operação na base de dados (M7).
  // Os registos de outras pessoas são preservados (M9).
  const { error } = await supabase.rpc('eliminar_empresa_propria', { p_company_id: company.id })
  if (error) {
    registarErro('Erro ao eliminar empresa:', error)
    return { success: false, error: 'Não foi possível eliminar a empresa. Tente novamente.' }
  }

  revalidatePath('/empresa/painel')
  revalidatePath('/empresas')
  revalidatePath('/vagas')
  revalidatePath('/servicos')
  redirect('/empresa/painel')
}
