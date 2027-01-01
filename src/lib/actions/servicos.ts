'use server'

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { obterContextoUtilizador, podePublicarServico } from '@/lib/permissoes'
import { isAdmin } from '@/lib/auth'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { registarErro } from '@/lib/log-seguro'

export type PortfolioItem = {
  titulo: string
  descricao?: string
  url_projeto?: string
}

export type ProfileFormData = {
  nome: string
  telefone: string
  whatsapp: string
  bio: string
  provincia: string
  municipio: string
  avatar_url?: string
  bi_numero?: string
  anos_experiencia?: number
  disponibilidade_dias?: string[]
  disponibilidade_horarios?: {
    manha: boolean
    tarde: boolean
    noite: boolean
  }
  portfolio?: PortfolioItem[]
}

export type ServiceFormData = {
  titulo: string
  categoria_id: string
  descricao: string
  preco: string
  preco_tipo: string
  whatsapp: string
  provincia: string
  municipio: string
}

export type ActionResult = {
  success: boolean
  error?: string
  fieldErrors?: Record<string, string>
}

function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function validateProfile(data: ProfileFormData): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!data.nome.trim()) errors.nome = 'Nome é obrigatório'
  if (!data.telefone.trim()) errors.telefone = 'Telefone é obrigatório'
  if (!data.whatsapp.trim()) errors.whatsapp = 'WhatsApp é obrigatório'
  if (!data.provincia.trim()) errors.provincia = 'Província é obrigatória'
  if (!data.municipio.trim()) errors.municipio = 'Município é obrigatório'
  if (data.bi_numero && typeof data.bi_numero !== 'string') {
    errors.bi_numero = 'BI deve ser texto'
  }
  if (data.anos_experiencia !== undefined) {
    const anos = Number(data.anos_experiencia)
    if (isNaN(anos) || anos < 0 || anos > 50) {
      errors.anos_experiencia = 'Anos de experiência deve ser entre 0 e 50'
    }
  }
  if (data.disponibilidade_dias !== undefined) {
    const validDays = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']
    if (!Array.isArray(data.disponibilidade_dias) || data.disponibilidade_dias.some(d => !validDays.includes(d))) {
      errors.disponibilidade_dias = 'Dias de disponibilidade inválidos'
    }
  }
  if (data.disponibilidade_horarios !== undefined) {
    const horarios = data.disponibilidade_horarios
    if (typeof horarios !== 'object' || horarios === null) {
      errors.disponibilidade_horarios = 'Horários de disponibilidade inválidos'
    } else if (typeof horarios.manha !== 'boolean' || typeof horarios.tarde !== 'boolean' || typeof horarios.noite !== 'boolean') {
      errors.disponibilidade_horarios = 'Horários deve conter manha, tarde, noite booleanos'
    }
  }
  if (data.portfolio !== undefined) {
    if (!Array.isArray(data.portfolio)) {
      errors.portfolio = 'Portfolio deve ser um array'
    } else {
      data.portfolio.forEach((item, index) => {
        if (!item.titulo || !item.titulo.trim()) {
          errors[`portfolio_${index}`] = `Item ${index + 1}: título é obrigatório`
        }
      })
    }
  }
  return errors
}

function validateService(data: ServiceFormData): Record<string, string> {
  const errors: Record<string, string> = {}
  const titulo = typeof data.titulo === 'string' ? data.titulo.trim() : ''
  const descricao = typeof data.descricao === 'string' ? data.descricao.trim() : ''
  const whatsapp = typeof data.whatsapp === 'string' ? data.whatsapp.trim() : ''
  const provincia = typeof data.provincia === 'string' ? data.provincia.trim() : ''
  const municipio = typeof data.municipio === 'string' ? data.municipio.trim() : ''
  const tipos = ['fixo', 'a_partir_de', 'por_hora', 'sob_consulta']

  if (titulo.length < 3 || titulo.length > 100) errors.titulo = 'O título deve ter entre 3 e 100 caracteres'
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.categoria_id || '')) errors.categoria_id = 'Seleccione uma categoria válida'
  if (descricao.length < 10 || descricao.length > 5000) errors.descricao = 'A descrição deve ter entre 10 e 5.000 caracteres'
  if (!tipos.includes(data.preco_tipo)) errors.preco_tipo = 'Seleccione um tipo de preço válido'
  if (!whatsapp) errors.whatsapp = 'WhatsApp é obrigatório'
  else {
    const numero = whatsapp.replace(/[\s()+.-]/g, '').replace(/^00244/, '').replace(/^244/, '')
    if (!/^9\d{8}$/.test(numero)) errors.whatsapp = 'Indique um número angolano válido com 9 dígitos (pode incluir +244)'
  }
  if (!provincia || provincia.length > 80) errors.provincia = 'Indique uma província válida'
  if (!municipio || municipio.length > 100) errors.municipio = 'Indique um município válido'
  if (data.preco !== '' && data.preco !== undefined) {
    const preco = Number(data.preco)
    if (!Number.isFinite(preco) || preco < 0 || preco > 1000000000000 || !/^\d+(\.\d{1,2})?$/.test(String(data.preco).trim())) {
      errors.preco = 'O preço deve ser um valor positivo válido, com até 2 casas decimais'
    }
  }
  if (data.preco_tipo === 'sob_consulta' && data.preco) errors.preco = 'Para preço sob consulta, deixe o preço em branco'
  return errors
}

export async function createProfile(formData: ProfileFormData): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return { success: false, error: 'Utilizador não autenticado' }
  }
  if (await isAdmin()) return { success: false, error: 'Contas administrativas não podem criar perfis profissionais.' }

  // Impede criação profissional por contas de empresa/profissional e por clientes
  // que já tenham escolhido uma das duas modalidades.
  const { data: perfilConta, error: contaError } = await supabase
    .from('profiles').select('account_type,is_active').eq('id', user.id).maybeSingle()
  if (contaError) {
    console.error('Erro ao validar tipo de conta. Código:', contaError.code)
    return { success: false, error: 'Não foi possível validar a sua conta. Tente novamente.' }
  }
  if (perfilConta?.account_type !== 'cliente' || perfilConta.is_active !== true) {
    return { success: false, error: 'Apenas contas de cliente sem perfil associado podem criar um perfil profissional.' }
  }
  const [empresaExistente, profissionalExistente] = await Promise.all([
    supabase.from('companies').select('id').eq('user_id', user.id).limit(1).maybeSingle(),
    supabase.from('profissionais').select('id').eq('user_id', user.id).limit(1).maybeSingle(),
  ])
  if (empresaExistente.error || profissionalExistente.error) {
    console.error('Erro ao verificar perfis associados.', empresaExistente.error?.code, profissionalExistente.error?.code)
    return { success: false, error: 'Não foi possível validar os perfis associados. Tente novamente.' }
  }
  if (empresaExistente.data || profissionalExistente.data) {
    return { success: false, error: 'Esta conta já tem um perfil associado e não pode criar outro tipo de perfil.' }
  }

  const fieldErrors = validateProfile(formData)
  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, error: 'Dados inválidos', fieldErrors }
  }

  const slug = generateSlug(formData.nome)
  const uniqueSlug = `${slug}-${user.id.slice(0, 8)}`

  const { error } = await supabase
    .from('profissionais')
    .insert({
      user_id: user.id,
      nome: formData.nome.trim(),
      slug: uniqueSlug,
      telefone: formData.telefone.trim(),
      whatsapp: formData.whatsapp.trim(),
      bio: formData.bio.trim(),
      provincia: formData.provincia.trim(),
      municipio: formData.municipio.trim(),
      avatar_url: formData.avatar_url || null,
      bi_numero: formData.bi_numero?.trim() || null,
      anos_experiencia: formData.anos_experiencia ?? null,
      disponibilidade_dias: formData.disponibilidade_dias ?? [],
      disponibilidade_horarios: formData.disponibilidade_horarios ?? { manha: false, tarde: false, noite: false },
      portfolio: formData.portfolio ?? [],
    })

  if (error) {
    if (error.code === '23505') {
      return { success: false, error: 'Já existe um perfil para este utilizador' }
    }
    registarErro('Erro ao criar perfil:', error)
    return { success: false, error: 'Erro ao criar perfil. Tente novamente.' }
  }

  revalidatePath('/cadastrar-servico')
  return { success: true }
}

export async function updateProfile(formData: ProfileFormData): Promise<ActionResult> {
  if (await isAdmin()) return { success: false, error: 'Contas administrativas não podem gerir perfis profissionais.' }
  const supabase = await createSupabaseServerClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return { success: false, error: 'Utilizador não autenticado' }
  }

  const fieldErrors = validateProfile(formData)
  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, error: 'Dados inválidos', fieldErrors }
  }

  const { error } = await supabase
    .from('profissionais')
    .update({
      nome: formData.nome.trim(),
      telefone: formData.telefone.trim(),
      whatsapp: formData.whatsapp.trim(),
      bio: formData.bio.trim(),
      provincia: formData.provincia.trim(),
      municipio: formData.municipio.trim(),
      avatar_url: formData.avatar_url || null,
      anos_experiencia: formData.anos_experiencia ?? null,
      disponibilidade_dias: formData.disponibilidade_dias ?? [],
      disponibilidade_horarios: formData.disponibilidade_horarios ?? { manha: false, tarde: false, noite: false },
      portfolio: formData.portfolio ?? [],
      // BI só é escrito quando vem preenchido; campo vazio preserva o valor actual
      ...(formData.bi_numero?.trim() ? { bi_numero: formData.bi_numero.trim() } : {}),
    })
    .eq('user_id', user.id)

  if (error) {
    registarErro('Erro ao actualizar perfil:', error)
    return { success: false, error: 'Erro ao actualizar perfil. Tente novamente.' }
  }

  revalidatePath('/cadastrar-servico')
  revalidatePath('/editar-perfil')
  return { success: true }
}

export async function createService(formData: ServiceFormData): Promise<ActionResult> {
  if (await isAdmin()) return { success: false, error: 'Contas administrativas não podem publicar serviços.' }
  const supabase = await createSupabaseServerClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return { success: false, error: 'Utilizador não autenticado' }
  }

  const contexto = await obterContextoUtilizador()
  if (!podePublicarServico(contexto)) {
    return { success: false, error: 'Apenas profissionais ou empresas aprovadas podem publicar serviços.' }
  }

  const fieldErrors = validateService(formData)
  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, error: 'Dados inválidos', fieldErrors }
  }

  let profissionalId: string | null = null
  let companyId: string | null = null

  if (contexto.accountType === 'profissional') {
    const { data: profissional, error: profError } = await supabase
      .from('profissionais')
      .select('id, estado')
      .eq('user_id', user.id)
      .maybeSingle()
    if (profError || !profissional || profissional.estado !== 'aprovado') {
      return { success: false, error: 'Apenas profissionais aprovados podem publicar serviços.' }
    }
    profissionalId = profissional.id
  } else if (contexto.accountType === 'empresa') {
    const { data: empresa, error: empresaError } = await supabase
      .from('companies')
      .select('id, is_approved')
      .eq('user_id', user.id)
      .maybeSingle()
    if (empresaError || !empresa || empresa.is_approved !== true) {
      return { success: false, error: 'Apenas empresas aprovadas podem publicar serviços.' }
    }
    companyId = empresa.id
  } else {
    return { success: false, error: 'Este tipo de conta não pode publicar serviços.' }
  }

  const { data: categoria, error: categoriaError } = await supabase
    .from('categorias')
    .select('id')
    .eq('id', formData.categoria_id)
    .eq('ativo', true)
    .maybeSingle()
  if (categoriaError || !categoria) {
    return { success: false, error: 'A categoria seleccionada já não está disponível. Actualize a página e escolha outra.' }
  }

  const baseSlug = generateSlug(formData.titulo) || 'servico'
  const preco = formData.preco_tipo === 'sob_consulta' || !formData.preco ? null : Number(formData.preco)
  const dadosServico = {
    profissional_id: profissionalId,
    company_id: companyId,
    categoria_id: formData.categoria_id,
    titulo: formData.titulo.trim(),
    descricao: formData.descricao.trim(),
    preco,
    preco_tipo: formData.preco_tipo,
    whatsapp: formData.whatsapp.trim(),
    provincia: formData.provincia.trim(),
    municipio: formData.municipio.trim(),
  }

  // A restrição UNIQUE da base de dados é a garantia final contra corridas.
  // Em caso de colisão concorrente, tenta um slug alternativo antes de devolver erro.
  let criado = false
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const slug = tentativa === 0 ? baseSlug : `${baseSlug}-${user.id.slice(0, 6)}-${Date.now().toString(36)}-${tentativa}`
    const { error } = await supabase.from('servicos').insert({ ...dadosServico, slug })
    if (!error) {
      criado = true
      break
    }
    if (error.code === '23505' && tentativa < 4) continue
    if (error.code === '23505') return { success: false, error: 'Não foi possível gerar um endereço único para o serviço. Altere ligeiramente o título e tente novamente.' }
    if (error.code === '42501') return { success: false, error: 'Sem permissão para criar serviço. Confirme se a conta e o perfil estão aprovados e activos.' }
    registarErro('Erro ao criar serviço:', error)
    return { success: false, error: 'Não foi possível guardar o serviço. Os dados continuam no formulário; tente novamente.' }
  }
  if (!criado) return { success: false, error: 'Não foi possível guardar o serviço. Tente novamente.' }

  revalidatePath('/servicos')
  revalidatePath('/cadastrar-servico')
  revalidatePath('/empresa/painel/conteudos')
  // A publicação é imediata pelo trigger da base de dados para contas elegíveis.
  if (companyId) redirect(`/empresa/painel/conteudos?empresa=${encodeURIComponent(companyId)}&enviado=servico`)
  redirect('/conta/conteudo?enviado=servico')
}

export async function getUserProfile() {
  if (await isAdmin()) return null
  const supabase = await createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  // Perfil do próprio utilizador, incluindo telefone, via função SECURITY DEFINER.
  // Não lê a tabela diretamente, para não depender de grant de coluna para telefone.
  const { data: rows } = await supabase.rpc('get_my_profissional_profile')
  const perfil = rows?.[0] ?? null

  if (!perfil) return null

  // BI só é lido pelo próprio dono, através de função segura (obter_bi_proprio)
  const { data: bi } = await supabase.rpc('obter_bi_proprio')

  return { ...perfil, bi_numero: bi ?? null }
}

export async function getActiveCategories() {
  const supabase = await createSupabaseServerClient()

  const { data, error } = await supabase
    .from('categorias')
    .select('id, nome, slug')
    .eq('ativo', true)
    .order('nome')

  if (error) {
    registarErro('Erro ao buscar categorias:', error)
    return []
  }

  return data || []
}

async function verifyAdmin(): Promise<ActionResult | null> {
  if (!(await isAdmin())) {
    return { success: false, error: 'Acesso negado. Privilégios de administrador necessários.' }
  }
  return null
}

export async function approveService(serviceId: string): Promise<ActionResult> {
  const authError = await verifyAdmin()
  if (authError) return authError

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(serviceId)) {
    return { success: false, error: 'ID do serviço inválido' }
  }

  const supabase = await createSupabaseServerClient()

  const { data: existingService, error: fetchError } = await supabase
    .from('servicos')
    .select('id')
    .eq('id', serviceId)
    .single()

  if (fetchError || !existingService) {
    return { success: false, error: 'Serviço não encontrado' }
  }

  const { error } = await supabase
    .from('servicos')
    .update({ estado: 'aprovado' })
    .eq('id', serviceId)

  if (error) {
    registarErro('Erro ao aprovar serviço:', error)
    return { success: false, error: 'Erro ao aprovar serviço. Tente novamente.' }
  }

  revalidatePath('/admin/servicos')
  return { success: true }
}

export async function rejectService(serviceId: string): Promise<ActionResult> {
  const authError = await verifyAdmin()
  if (authError) return authError

  if (!serviceId || typeof serviceId !== 'string') {
    return { success: false, error: 'ID do serviço inválido' }
  }

  const supabase = await createSupabaseServerClient()

  const { data: existingService, error: fetchError } = await supabase
    .from('servicos')
    .select('id')
    .eq('id', serviceId)
    .single()

  if (fetchError || !existingService) {
    return { success: false, error: 'Serviço não encontrado' }
  }

  const { error } = await supabase
    .from('servicos')
    .update({ estado: 'rejeitado' })
    .eq('id', serviceId)

  if (error) {
    registarErro('Erro ao rejeitar serviço:', error)
    return { success: false, error: 'Erro ao rejeitar serviço. Tente novamente.' }
  }

  revalidatePath('/admin/servicos')
  return { success: true }
}

export async function suspendService(serviceId: string): Promise<ActionResult> {
  const authError = await verifyAdmin()
  if (authError) return authError

  if (!serviceId || typeof serviceId !== 'string') {
    return { success: false, error: 'ID do serviço inválido' }
  }

  const supabase = await createSupabaseServerClient()

  const { data: existingService, error: fetchError } = await supabase
    .from('servicos')
    .select('id')
    .eq('id', serviceId)
    .single()

  if (fetchError || !existingService) {
    return { success: false, error: 'Serviço não encontrado' }
  }

  const { error } = await supabase
    .from('servicos')
    .update({ estado: 'suspenso' })
    .eq('id', serviceId)

  if (error) {
    registarErro('Erro ao suspender serviço:', error)
    return { success: false, error: 'Erro ao suspender serviço. Tente novamente.' }
  }

  revalidatePath('/admin/servicos')
  return { success: true }
}

export async function reactivateService(serviceId: string): Promise<ActionResult> {
  const authError = await verifyAdmin()
  if (authError) return authError

  if (!serviceId || typeof serviceId !== 'string') {
    return { success: false, error: 'ID do serviço inválido' }
  }

  const supabase = await createSupabaseServerClient()

  const { data: existingService, error: fetchError } = await supabase
    .from('servicos')
    .select('id')
    .eq('id', serviceId)
    .single()

  if (fetchError || !existingService) {
    return { success: false, error: 'Serviço não encontrado' }
  }

  const { error } = await supabase
    .from('servicos')
    .update({ estado: 'aprovado' })
    .eq('id', serviceId)

  if (error) {
    registarErro('Erro ao reativar serviço:', error)
    return { success: false, error: 'Erro ao reativar serviço. Tente novamente.' }
  }

  revalidatePath('/admin/servicos')
  return { success: true }
}