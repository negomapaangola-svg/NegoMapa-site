'use server'

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { isAdmin } from '@/lib/auth'

export type EmpresaAdmin = {
  id: string
  name: string
  sector?: string | null
  province?: string | null
  city?: string | null
  email?: string | null
  phone?: string | null
  is_approved: boolean
  estado?: string | null
  created_at: string
  user_id: string
}

export type EmpresasAdminResult =
  | { success: true; data: EmpresaAdmin[] }
  | { success: false; error: string }

export type ActionResult = {
  success: boolean
  error?: string
}

async function criarNotificacao(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
  tipo: string,
  titulo: string,
  corpo: string,
  referenciaId: string | null
): Promise<void> {
  const { data: preferencias } = await supabase
    .from('preferencias_notificacao')
    .select('plataforma')
    .eq('user_id', userId)
    .maybeSingle()

  if (preferencias && !preferencias.plataforma) {
    return
  }

  await supabase.from('notificacoes').insert({
    user_id: userId,
    tipo,
    titulo,
    corpo,
    canal: 'plataforma',
    referencia_id: referenciaId,
  })
}

export async function getAllEmpresasAdmin(): Promise<EmpresasAdminResult> {
  const adminCheck = await isAdmin()
  if (!adminCheck) {
    return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
  }

  const supabase = await createSupabaseServerClient()

  const { data, error } = await supabase
    .from('companies')
    .select(`
      id,
      name,
      sector,
      province,
      city,
      email,
      phone,
      is_approved,
      estado,
      created_at,
      user_id
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Erro ao buscar empresas (admin). Código:', error?.code)
    return { success: false, error: 'Erro ao carregar empresas' }
  }

  return { success: true, data: data as EmpresaAdmin[] }
}

const MENSAGEM_DONO_AINDA_CLIENTE =
  'O dono desta conta ainda é cliente. Aprove primeiro o pedido de tipo de conta.'

type SupabaseServidor = Awaited<ReturnType<typeof createSupabaseServerClient>>

// Donos com profiles.account_type = 'cliente' e pedido pendente para 'empresa'.
// Usa apenas RPCs administrativas existentes; o RLS de profiles só expõe o próprio perfil.
// Devolve null se os pedidos pendentes não puderem ser lidos.
async function lerDonosClienteComPedidoEmpresa(
  supabase: SupabaseServidor,
  userIds?: string[],
): Promise<Set<string> | null> {
  const { data: pedidos, error: pedidosError } = await supabase.rpc('admin_list_account_type_change_requests')
  if (pedidosError) {
    console.error('Erro ao ler pedidos de mudança de tipo (empresas). Código:', pedidosError.code)
    return null
  }

  const filtro = userIds ? new Set(userIds) : null
  const comPedido = new Set<string>()
  for (const pedido of (pedidos ?? []) as { user_id: string; requested_account_type: string }[]) {
    if (pedido.requested_account_type !== 'empresa') continue
    if (filtro && !filtro.has(pedido.user_id)) continue
    comPedido.add(pedido.user_id)
  }
  if (comPedido.size === 0) return comPedido

  const { data: contas, error: contasError } = await supabase.rpc('admin_list_account_deletion_candidates')
  if (contasError) {
    // Um pedido pendente só pode ser criado por uma conta cliente e a aprovação muda o tipo;
    // sem o tipo de conta legível, mantém-se o bloqueio por segurança.
    console.error('Erro ao ler tipos de conta (empresas). Código:', contasError.code)
    return comPedido
  }

  const tipoPorConta = new Map<string, string>()
  for (const conta of (contas ?? []) as { account_id: string; account_type: string | null }[]) {
    tipoPorConta.set(conta.account_id, conta.account_type ?? 'cliente')
  }

  const bloqueados = new Set<string>()
  for (const userId of comPedido) {
    const tipo = tipoPorConta.get(userId)
    if (tipo === undefined || tipo === 'cliente') bloqueados.add(userId)
  }
  return bloqueados
}

export async function listarDonosClienteComPedidoEmpresa(): Promise<string[]> {
  if (!(await isAdmin())) return []
  const supabase = await createSupabaseServerClient()
  const bloqueados = await lerDonosClienteComPedidoEmpresa(supabase)
  return bloqueados ? Array.from(bloqueados) : []
}

export async function aprovarEmpresa(empresaId: string): Promise<ActionResult> {
  if (!UUID_RE.test(empresaId)) return { success: false, error: 'Empresa não encontrada.' }
  const adminCheck = await isAdmin()
  if (!adminCheck) {
    return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
  }

  const supabase = await createSupabaseServerClient()

  const { data: empresa, error: leituraError } = await supabase
    .from('companies')
    .select('id, name, user_id, sector, province, city, description, email, phone, whatsapp')
    .eq('id', empresaId)
    .maybeSingle()

  if (leituraError || !empresa) {
    return { success: false, error: 'Empresa não encontrada.' }
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Sessão expirada.' }

  if (empresa.user_id) {
    const bloqueados = await lerDonosClienteComPedidoEmpresa(supabase, [empresa.user_id])
    if (bloqueados === null) {
      return { success: false, error: 'Não foi possível verificar o tipo de conta do dono. Tente novamente.' }
    }
    if (bloqueados.has(empresa.user_id)) {
      return { success: false, error: MENSAGEM_DONO_AINDA_CLIENTE }
    }
  }

  const emailValido = typeof empresa.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(empresa.email)
  const contactoValido = Boolean((empresa.phone ?? '').trim() || (empresa.whatsapp ?? '').trim())
  const perfilCompleto = Boolean(
    empresa.name?.trim() &&
    empresa.sector?.trim() &&
    empresa.province?.trim() &&
    empresa.city?.trim() &&
    empresa.description?.trim() &&
    emailValido &&
    contactoValido
  )

  const { data, error } = await supabase
    .from('companies')
    .update({
      is_approved: true,
      estado: 'aprovado',
      motivo_decisao: null,
      decidido_em: new Date().toISOString(),
      decidido_por: user.id,
      ...(perfilCompleto ? { profile_completed_at: new Date().toISOString() } : {}),
    })
    .eq('id', empresaId)
    .select('id')

  if (error) {
    console.error('Erro ao aprovar empresa. Código:', error?.code)
    return { success: false, error: 'Erro ao aprovar empresa. Tente novamente.' }
  }

  if (!data || data.length === 0) {
    return { success: false, error: 'A aprovação falhou ou o utilizador não tem permissão.' }
  }

  if (empresa.user_id) {
    await criarNotificacao(
      supabase,
      empresa.user_id,
      'empresa_aprovada',
      'Empresa aprovada',
      `A empresa “${empresa.name}” foi aprovada. Já pode publicar vagas e aparecer na plataforma.`,
      empresa.id
    )
  }

  revalidatePath('/admin/empresas')
  return { success: true }
}

export async function rejeitarEmpresa(empresaId: string, motivo: string): Promise<ActionResult> {
  if (!UUID_RE.test(empresaId) || typeof motivo !== 'string' || motivo.trim().length < 10 || motivo.trim().length > 1000) {
    return { success: false, error: 'Indique um motivo de rejeição com pelo menos 10 caracteres.' }
  }

  if (!(await isAdmin())) {
    return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
  }

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Sessão expirada.' }

  const { data, error } = await supabase
    .from('companies')
    .update({
      is_approved: false,
      estado: 'rejeitado',
      motivo_decisao: motivo.trim(),
      decidido_em: new Date().toISOString(),
      decidido_por: user.id,
    })
    .eq('id', empresaId)
    .select('id')

  if (error || !data?.length) {
    console.error('Erro ao rejeitar empresa. Código:', error?.code)
    return { success: false, error: 'Não foi possível rejeitar a empresa.' }
  }

  revalidatePath('/admin/empresas')
  return { success: true }
}

export async function suspenderEmpresa(empresaId: string): Promise<ActionResult> {
  if (!UUID_RE.test(empresaId)) return { success: false, error: 'Empresa não encontrada.' }
  const adminCheck = await isAdmin()
  if (!adminCheck) {
    return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
  }

  const supabase = await createSupabaseServerClient()

  const { data: empresa, error: fetchError } = await supabase
    .from('companies')
    .select('is_approved')
    .eq('id', empresaId)
    .single()

  if (fetchError || !empresa) {
    return { success: false, error: 'Empresa não encontrada' }
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Sessão expirada.' }

  const { data, error } = await supabase
    .from('companies')
    .update({ is_approved: false, estado: 'suspenso', motivo_decisao: null, decidido_em: new Date().toISOString(), decidido_por: user.id })
    .eq('id', empresaId)
    .select('id')

  if (error || !data?.length) {
    console.error('Erro ao suspender empresa. Código:', error?.code)
    return { success: false, error: 'Erro ao suspender empresa. Tente novamente.' }
  }

  revalidatePath('/admin/empresas')
  return { success: true }
}

export type EmpresaAdminDetalhe = {
  id: string
  name: string
  slug: string
  sector: string | null
  province: string | null
  city: string | null
  bairro: string | null
  description: string | null
  phone: string | null
  whatsapp: string | null
  email: string | null
  website: string | null
  logo_url: string | null
  nif: string | null
  estado_legalizacao: string | null
  is_approved: boolean
  created_at: string
  user_id: string | null
}

export type EmpresaAdminDetalheResult =
  | {
      success: true
      data: EmpresaAdminDetalhe
      logoUrl: string | null
      logoErro: string | null
      comprovativoUrl: string | null
      comprovativoErro: string | null
    }
  | { success: false; error: string; naoEncontrada?: boolean }

const URL_ASSINADO_SEGUNDOS = 300
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getEmpresaAdminDetalhe(empresaId: string): Promise<EmpresaAdminDetalheResult> {
  const adminCheck = await isAdmin()
  if (!adminCheck) {
    return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
  }

  if (!UUID_RE.test(empresaId)) {
    return { success: false, error: 'Empresa não encontrada.', naoEncontrada: true }
  }

  const supabase = await createSupabaseServerClient()

  const { data, error } = await supabase.rpc('admin_obter_empresa', { p_id: empresaId })

  if (error) {
    console.error('Erro ao buscar detalhe da empresa (admin). Código:', error.code)
    return { success: false, error: 'Erro ao carregar a empresa.' }
  }

  const linha = Array.isArray(data) ? data[0] : data

  if (!linha) {
    return { success: false, error: 'Empresa não encontrada.', naoEncontrada: true }
  }

  const campos = linha as Record<string, unknown>
  const empresa = pickEmpresaDetalhe(campos)
  const caminhoComprovativo = (campos.documento_legalizacao_path as string | null) ?? null

  const logo = await assinarFicheiro(supabase, 'empresas-logos', empresa.logo_url)
  const comprovativo = await assinarFicheiro(
    supabase,
    'documentos-privados',
    caminhoComprovativo
  )

  return {
    success: true,
    data: empresa,
    logoUrl: logo.url,
    logoErro: logo.erro,
    comprovativoUrl: comprovativo.url,
    comprovativoErro: comprovativo.erro,
  }
}

function pickEmpresaDetalhe(row: Record<string, unknown>): EmpresaAdminDetalhe {
  return {
    id: row.id as string,
    name: row.name as string,
    slug: row.slug as string,
    sector: (row.sector as string | null) ?? null,
    province: (row.province as string | null) ?? null,
    city: (row.city as string | null) ?? null,
    bairro: (row.bairro as string | null) ?? null,
    description: (row.description as string | null) ?? null,
    phone: (row.phone as string | null) ?? null,
    whatsapp: (row.whatsapp as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    website: (row.website as string | null) ?? null,
    logo_url: (row.logo_url as string | null) ?? null,
    nif: (row.nif as string | null) ?? null,
    estado_legalizacao: (row.estado_legalizacao as string | null) ?? null,
    is_approved: Boolean(row.is_approved),
    created_at: row.created_at as string,
    user_id: (row.user_id as string | null) ?? null,
  }
}

type SupabaseServer = Awaited<ReturnType<typeof createSupabaseServerClient>>

async function assinarFicheiro(
  supabase: SupabaseServer,
  bucket: 'empresas-logos' | 'documentos-privados',
  caminho: string | null
): Promise<{ url: string | null; erro: string | null }> {
  if (!caminho) return { url: null, erro: null }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(caminho, URL_ASSINADO_SEGUNDOS)

  if (error || !data?.signedUrl) {
    console.error(`Erro ao gerar URL assinado (${bucket}).`)
    return { url: null, erro: 'Não foi possível abrir o ficheiro. Verifique as permissões de leitura do administrador no bucket.' }
  }

  return { url: data.signedUrl, erro: null }
}
