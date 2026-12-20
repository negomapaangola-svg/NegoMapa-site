'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/auth'
import { PROVINCIAS_ANGOLA } from '@/lib/listas-selecao'
import { MENSAGEM_BLOQUEIO_PROFISSIONAL } from '@/lib/mensagens-bloqueio'

export type PedidoServico = {
  id: string
  titulo: string
  descricao: string
  provincia: string
  data_preferida: string | null
  orcamento: number | null
  contacto: string
  estado: 'novo' | 'em_analise' | 'aceite' | 'recusado' | 'concluido' | 'cancelado' | string
  criada_em: string
}

export type ResultadoPedido = { success: boolean; error?: string }

const ESTADOS_CANCELAVEIS = ['novo', 'em_analise'] as const
const DATA_REGEX = /^\d{4}-\d{2}-\d{2}$/
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ServicoParaPedido = {
  servico_id: string
  profissional_id: string | null
  empresa_id: string | null
  titulo_servico: string
  nome_profissional: string
}

/**
 * Valida o serviço e o profissional indicados na página de serviço, antes de pré-preencher /pedidos.
 * Só devolve dados quando o serviço está aprovado e pertence ao profissional indicado, também aprovado.
 */
export async function obterServicoParaPedido(
  servicoId: string,
  profissionalId: string
): Promise<ServicoParaPedido | null> {
  if (!UUID_REGEX.test(servicoId) || !UUID_REGEX.test(profissionalId)) return null

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from('servicos')
    .select('id, titulo, profissional_id, company_id, profissional:profissional_id(nome, estado), empresa:companies!company_id(name, is_approved, estado)')
    .eq('id', servicoId)
    .eq('estado', 'aprovado')
    .maybeSingle()

  if (error || !data) return null
  if (data.profissional_id) {
    if (data.profissional_id !== profissionalId) return null
    const embed = data.profissional as unknown
    const profissional = (Array.isArray(embed) ? embed[0] : embed) as { nome: string; estado: string } | null
    if (!profissional || profissional.estado !== 'aprovado') return null
    return { servico_id: data.id, profissional_id: profissionalId, empresa_id: null, titulo_servico: data.titulo, nome_profissional: profissional.nome }
  }
  const empresaEmbed = data.empresa as unknown
  const empresa = (Array.isArray(empresaEmbed) ? empresaEmbed[0] : empresaEmbed) as { name: string; is_approved: boolean; estado: string } | null
  if (!data.company_id || data.company_id !== profissionalId || !empresa || empresa.is_approved !== true || empresa.estado !== 'aprovado') return null
  return { servico_id: data.id, profissional_id: null, empresa_id: data.company_id, titulo_servico: data.titulo, nome_profissional: empresa.name }
}

async function contaClienteActiva(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, userId: string): Promise<boolean> {
  if (await isAdmin()) return false
  const [perfil, profissional, empresa] = await Promise.all([
    supabase.from('profiles').select('account_type,is_active').eq('id', userId).maybeSingle(),
    supabase.from('profissionais').select('id').eq('user_id', userId).limit(1).maybeSingle(),
    supabase.from('companies').select('id').eq('user_id', userId).limit(1).maybeSingle(),
  ])
  return !perfil.error && perfil.data?.account_type === 'cliente' && perfil.data.is_active === true
    && !profissional.error && !profissional.data && !empresa.error && !empresa.data
}

export async function listarMeusPedidos(): Promise<{ success: true; data: PedidoServico[] } | { success: false; error: string }> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Sessão expirada. Inicie sessão novamente.' }
  if (!(await contaClienteActiva(supabase, user.id))) return { success: false, error: 'Esta área está disponível apenas para contas de cliente activas.' }

  const { data, error } = await supabase
    .from('pedidos_servico')
    .select('id, titulo, descricao, provincia, data_preferida, orcamento, contacto, estado, criada_em')
    .eq('cliente_id', user.id)
    .order('criada_em', { ascending: false })

  if (error) {
    console.error('Erro ao listar pedidos. Código:', error.code)
    return { success: false, error: 'Não foi possível carregar os pedidos.' }
  }

  const { data: pedidosEmpresa, error: erroEmpresa } = await supabase.from('pedidos_servico_empresa')
    .select('id,titulo,descricao,provincia,data_preferida,orcamento,contacto,estado,criada_em')
    .eq('cliente_id', user.id).order('criada_em', { ascending: false })
  if (erroEmpresa) console.error('Erro ao listar pedidos para empresas:', erroEmpresa.code)
  const todos = [...(data ?? []), ...(pedidosEmpresa ?? [])] as PedidoServico[]
  todos.sort((a, b) => new Date(b.criada_em).getTime() - new Date(a.criada_em).getTime())
  return { success: true, data: todos }
}

/** Conta de profissional? A RLS (utilizador_e_profissional) é a barreira real; isto só antecipa a mensagem. */
async function utilizadorEProfissional(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>): Promise<boolean> {
  const { data, error } = await supabase.rpc('utilizador_e_profissional')
  if (error) {
    console.error('Erro ao verificar perfil de profissional. Código:', error.code)
    return false
  }
  return data === true
}

export async function criarPedido(formData: FormData): Promise<ResultadoPedido> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Sessão expirada. Inicie sessão novamente.' }
  if (!(await contaClienteActiva(supabase, user.id))) return { success: false, error: 'Apenas clientes activos podem criar pedidos de serviço.' }

  // Limite de pedidos por cliente (10 por hora), aplicado na base de dados (migração 20261217140000).
  const { data: dentroDoLimite, error: erroLimite } = await supabase.rpc('registar_evento_limite', { p_acao: 'pedido_servico' })
  if (erroLimite) return { success: false, error: 'Não foi possível registar o pedido. Tente mais tarde.' }
  if (dentroDoLimite !== true) return { success: false, error: 'Fez muitos pedidos seguidos. Tente mais tarde.' }

  const titulo = String(formData.get('titulo') ?? '').trim()
  const descricao = String(formData.get('descricao') ?? '').trim()
  const provincia = String(formData.get('provincia') ?? '').trim()
  const dataPreferida = String(formData.get('data_preferida') ?? '').trim()
  const orcamentoTexto = String(formData.get('orcamento') ?? '').trim()
  const contacto = String(formData.get('contacto') ?? '').trim()
  const servicoId = String(formData.get('servico_id') ?? '').trim()
  const profissionalId = String(formData.get('profissional_id') ?? '').trim()
  const empresaId = String(formData.get('empresa_id') ?? '').trim()

  if (servicoId && !profissionalId && !empresaId) {
    return { success: false, error: 'Um pedido de serviço tem de indicar o prestador.' }
  }
  if (empresaId && !UUID_REGEX.test(empresaId)) return { success: false, error: 'Empresa inválida.' }
  if (profissionalId && !UUID_REGEX.test(profissionalId)) {
    return { success: false, error: 'Profissional inválido.' }
  }
  if (servicoId && !UUID_REGEX.test(servicoId)) {
    return { success: false, error: 'Serviço inválido.' }
  }

  if (titulo.length < 3 || titulo.length > 200) {
    return { success: false, error: 'O título deve ter entre 3 e 200 caracteres.' }
  }
  if (descricao.length < 10 || descricao.length > 2000) {
    return { success: false, error: 'A descrição deve ter entre 10 e 2000 caracteres.' }
  }
  if (!(PROVINCIAS_ANGOLA as readonly string[]).includes(provincia)) {
    return { success: false, error: 'Selecione uma província válida.' }
  }
  if (dataPreferida && !DATA_REGEX.test(dataPreferida)) {
    return { success: false, error: 'A data preferida não é válida.' }
  }
  let orcamento: number | null = null
  if (orcamentoTexto) {
    orcamento = Number(orcamentoTexto.replace(',', '.'))
    if (!Number.isFinite(orcamento) || orcamento < 0) {
      return { success: false, error: 'O orçamento deve ser um valor positivo.' }
    }
  }
  if (contacto.length < 3 || contacto.length > 120) {
    return { success: false, error: 'Indique um contacto (entre 3 e 120 caracteres).' }
  }

  if (empresaId) {
    const { data: servico, error: erroServico } = await supabase.from('servicos')
      .select('id,company_id,estado').eq('id', servicoId).eq('company_id', empresaId).eq('estado', 'aprovado').maybeSingle()
    if (erroServico || !servico) return { success: false, error: 'Este serviço de empresa já não está disponível.' }
    const { error } = await supabase.from('pedidos_servico_empresa').insert({
      servico_id: servico.id, empresa_id: empresaId, cliente_id: user.id, titulo, descricao, provincia,
      data_preferida: dataPreferida || null, orcamento, contacto, estado: 'novo',
    })
    if (error) {
      console.error('Erro ao criar pedido para empresa:', error.code)
      return { success: false, error: 'Não foi possível enviar o pedido. Tente novamente.' }
    }
    revalidatePath('/pedidos')
    revalidatePath('/empresa/painel/pedidos-servico')
    return { success: true }
  }

  if (await utilizadorEProfissional(supabase)) {
    return { success: false, error: MENSAGEM_BLOQUEIO_PROFISSIONAL }
  }

  const { error } = await supabase.from('pedidos_servico').insert({
    cliente_id: user.id,
    titulo,
    descricao,
    provincia,
    data_preferida: dataPreferida || null,
    orcamento,
    contacto,
    estado: 'novo',
    // Validados pela RLS e pelo trigger validar_servico_pedido (profissional e serviço aprovados e ligados).
    profissional_id: profissionalId || null,
    servico_id: servicoId || null,
  })

  if (error?.code === '42501') {
    return { success: false, error: MENSAGEM_BLOQUEIO_PROFISSIONAL }
  }

  if (error) {
    console.error('Erro ao criar pedido. Código:', error.code)
    return { success: false, error: 'Não foi possível enviar o pedido. Tente novamente.' }
  }

  revalidatePath('/pedidos')
  return { success: true }
}

export async function cancelarPedido(pedidoId: string): Promise<ResultadoPedido> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Sessão expirada. Inicie sessão novamente.' }
  if (!(await contaClienteActiva(supabase, user.id))) return { success: false, error: 'Apenas clientes activos podem cancelar pedidos.' }

  // A RLS e o trigger também garantem estes limites; o filtro aqui evita um erro confuso.
  const { data, error } = await supabase
    .from('pedidos_servico')
    .update({ estado: 'cancelado' })
    .eq('id', pedidoId)
    .eq('cliente_id', user.id)
    .in('estado', [...ESTADOS_CANCELAVEIS])
    .select('id')

  if (error) {
    console.error('Erro ao cancelar pedido. Código:', error.code)
    return { success: false, error: 'Não foi possível cancelar o pedido.' }
  }
  if (!data || data.length === 0) {
    const { data: pedidoEmpresa, error: erroEmpresa } = await supabase.from('pedidos_servico_empresa')
      .update({ estado: 'cancelado', actualizado_em: new Date().toISOString() })
      .eq('id', pedidoId).eq('cliente_id', user.id).in('estado', [...ESTADOS_CANCELAVEIS]).select('id')
    if (erroEmpresa || !pedidoEmpresa?.length) return { success: false, error: 'Só é possível cancelar pedidos novos ou em análise.' }
  }

  revalidatePath('/pedidos')
  return { success: true }
}
