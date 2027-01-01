'use server'

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { createHash } from 'node:crypto'
import { isAdmin } from '@/lib/auth'
import { PROVINCIAS_ANGOLA, municipiosDeProvincia } from '@/lib/listas-selecao'

export type PerfilProfissionalProprio = {
  id: string
  estado: string
  nome: string
  slug: string
  avatar_url: string | null
  motivo_rejeicao: string | null
  avaliado_em: string | null
  categoria_id: string | null
  provincia: string | null
  municipio: string | null
  portfolio: unknown
}

/**
 * Devolve o perfil de profissional do utilizador autenticado, ou null.
 * A RLS de profissionais permite ao próprio dono ler a sua linha, em qualquer estado.
 */
export async function obterPerfilProfissionalDoUtilizador(): Promise<PerfilProfissionalProprio | null> {
  if (await isAdmin()) return null
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase.rpc('get_my_profissional_profile')
  if (error) {
    console.error('Erro ao obter perfil de profissional. Código:', error.code)
    return null
  }
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return null

  // Mantém a leitura através da função existente e devolve apenas campos de apresentação.
  return {
    id: String(row.id ?? ''),
    estado: String(row.estado ?? ''),
    nome: String(row.nome ?? ''),
    slug: String(row.slug ?? ''),
    avatar_url: typeof row.avatar_url === 'string' ? row.avatar_url : null,
    motivo_rejeicao: typeof row.motivo_rejeicao === 'string' ? row.motivo_rejeicao : null,
    avaliado_em: typeof row.avaliado_em === 'string' ? row.avaliado_em : null,
    categoria_id: typeof row.categoria_id === 'string' ? row.categoria_id : null,
    provincia: typeof row.provincia === 'string' ? row.provincia : null,
    municipio: typeof row.municipio === 'string' ? row.municipio : null,
    portfolio: row.portfolio ?? [],
  }
}


export type DadosCadastroProfissional = {
  nome: string
  provincia: string
  municipio: string
  bairro: string
  latitudeAproximada?: unknown
  longitudeAproximada?: unknown
  categoriaId: string
  especialidades: string
  descricao: string
  experiencia: string
  precoFaixa: string
  disponibilidade: string
  telefone: string
  whatsapp: string
}

export type ResultadoCadastroProfissional = { success: boolean; error?: string }

const UUID_CATEGORIA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EXPERIENCIAS_VALIDAS = ['menos_1', '1_3', '3_5', 'mais_5']
const DISPONIBILIDADES_VALIDAS = ['disponivel', 'ocupado', 'indisponivel']

function slugCadastroProfissional(userId: string): string {
  const identificador = createHash('sha256').update(userId).digest('hex').slice(0, 32)
  return `profissional-${identificador}`
}

export async function criarPerfilProfissional(dados: DadosCadastroProfissional): Promise<ResultadoCadastroProfissional> {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error: erroAuth } = await supabase.auth.getUser()
  if (erroAuth || !user) return { success: false, error: 'A sessão expirou. Inicie sessão novamente.' }
  if (await isAdmin()) return { success: false, error: 'Contas administrativas não podem criar perfis profissionais.' }
  if (!dados || typeof dados !== 'object') return { success: false, error: 'Os dados enviados são inválidos.' }

  // Só identidades sem tipo de conta podem candidatar-se; contas cliente não se convertem.
  const { data: perfilConta, error: erroConta } = await supabase
    .from('profiles')
    .select('account_type,is_active,account_status')
    .eq('id', user.id)
    .maybeSingle()
  if (erroConta) {
    console.error('Erro ao validar tipo de conta para cadastro profissional. Código:', erroConta.code)
    return { success: false, error: 'Não foi possível validar a sua conta. Tente novamente.' }
  }
  if (!perfilConta || perfilConta.account_type !== null) {
    return { success: false, error: 'A candidatura profissional exige uma identidade sem tipo de conta.' }
  }
  const { data: estadoAnterior } = await supabase.rpc('my_account_application_status')
  const reenvioRejeitado = estadoAnterior?.status === 'rejected' && perfilConta.account_status === 'deactivated' && perfilConta.is_active === false
  const identidadeInicialActiva = perfilConta.account_status === 'active' && perfilConta.is_active === true
  if (!identidadeInicialActiva && !reenvioRejeitado) {
    return { success: false, error: 'Esta identidade não pode iniciar uma candidatura neste estado.' }
  }
  const { data: empresaExistente, error: erroEmpresa } = await supabase
    .from('companies')
    .select('id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle()
  if (erroEmpresa) {
    console.error('Erro ao verificar empresa associada. Código:', erroEmpresa.code)
    return { success: false, error: 'Não foi possível validar os perfis associados. Tente novamente.' }
  }
  if (empresaExistente) return { success: false, error: 'Esta conta já tem uma empresa associada e não pode criar um perfil profissional.' }

  const nome = typeof dados.nome === 'string' ? dados.nome.trim() : ''
  const provincia = typeof dados.provincia === 'string' ? dados.provincia.trim() : ''
  const municipio = typeof dados.municipio === 'string' ? dados.municipio.trim() : ''
  const bairro = typeof dados.bairro === 'string' ? dados.bairro.trim() : ''
  const latitude = dados.latitudeAproximada == null ? null : Number(dados.latitudeAproximada)
  const longitude = dados.longitudeAproximada == null ? null : Number(dados.longitudeAproximada)
  const telefone = typeof dados.telefone === 'string' ? dados.telefone.trim() : ''
  const whatsapp = typeof dados.whatsapp === 'string' ? dados.whatsapp.trim() : ''
  const descricao = typeof dados.descricao === 'string' ? dados.descricao.trim() : ''
  const experiencia = typeof dados.experiencia === 'string' ? dados.experiencia : ''
  const precoFaixa = typeof dados.precoFaixa === 'string' ? dados.precoFaixa.trim() : ''
  const disponibilidade = typeof dados.disponibilidade === 'string' ? dados.disponibilidade : ''
  const especialidadesTexto = typeof dados.especialidades === 'string' ? dados.especialidades : ''

  if (nome.length < 2 || nome.length > 120) return { success: false, error: 'Indique um nome entre 2 e 120 caracteres.' }
  if (!(PROVINCIAS_ANGOLA as readonly string[]).includes(provincia) || provincia.length > 80) return { success: false, error: 'Seleccione uma província válida.' }
  if (!municipio || municipio.length > 100) return { success: false, error: 'Indique um município válido.' }
  const municipiosPermitidos = municipiosDeProvincia(provincia)
  if (municipiosPermitidos && !municipiosPermitidos.includes(municipio)) return { success: false, error: 'Seleccione um município válido para a província indicada.' }
  if (bairro.length > 120) return { success: false, error: 'O bairro não pode exceder 120 caracteres.' }
  if ((latitude === null) !== (longitude === null) ||
      (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
      (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
    return { success: false, error: 'A geolocalização aproximada é inválida.' }
  }
  if (!UUID_CATEGORIA.test(dados.categoriaId ?? '')) return { success: false, error: 'Seleccione uma categoria válida.' }
  if (!EXPERIENCIAS_VALIDAS.includes(experiencia)) return { success: false, error: 'Seleccione uma faixa de experiência válida.' }
  if (!telefone && !whatsapp) return { success: false, error: 'Indique pelo menos um contacto: telefone ou WhatsApp.' }
  if (telefone && (telefone.length < 5 || telefone.length > 32)) return { success: false, error: 'Indique um telefone válido.' }
  if (whatsapp && (whatsapp.length < 5 || whatsapp.length > 32)) return { success: false, error: 'Indique um WhatsApp válido.' }
  if (descricao.length > 2000) return { success: false, error: 'A descrição não pode exceder 2.000 caracteres.' }
  if (disponibilidade && !DISPONIBILIDADES_VALIDAS.includes(disponibilidade)) return { success: false, error: 'Seleccione uma disponibilidade válida.' }
  if (precoFaixa && (!/^\d+(?:\.\d+)?$/.test(precoFaixa) || Number(precoFaixa) < 0)) return { success: false, error: 'Seleccione uma faixa de preço válida.' }

  const especialidades = especialidadesTexto.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 20)
  if (especialidades.some((item) => item.length > 80)) return { success: false, error: 'Cada especialidade deve ter até 80 caracteres.' }

  const { data: categoria, error: erroCategoria } = await supabase
    .from('categorias')
    .select('id')
    .eq('id', dados.categoriaId)
    .eq('ativo', true)
    .maybeSingle()
  if (erroCategoria || !categoria) {
    if (erroCategoria) console.error('Erro ao validar categoria do cadastro. Código:', erroCategoria.code)
    return { success: false, error: 'A categoria seleccionada não está disponível. Actualize a página e tente novamente.' }
  }

  const { data: existente, error: erroExistente } = await supabase
    .from('profissionais')
    .select('id, estado')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle()
  if (erroExistente) {
    console.error('Erro ao verificar perfil profissional existente. Código:', erroExistente.code)
    return { success: false, error: 'Não foi possível verificar o seu perfil. Tente novamente.' }
  }
  // Perfil recusado pode ser reaberto (a RPC reaproveita a linha); outros estados continuam bloqueados.
  if (existente && existente.estado !== 'rejeitado') {
    if (existente.estado === 'pendente') return { success: false, error: 'O seu perfil profissional já está em análise. Aguarde a decisão da equipa NegóMapa.' }
    if (existente.estado === 'aprovado') return { success: false, error: 'Esta conta já tem um perfil profissional aprovado.' }
    return { success: false, error: 'Esta conta já tem um perfil profissional associado. Contacte a equipa NegóMapa para o gerir.' }
  }

  const { error } = await supabase.rpc('create_professional_profile_and_request', {
    p_profile_data: {
      nome,
      slug: slugCadastroProfissional(user.id),
      provincia,
      municipio,
      bairro: bairro || null,
      latitude_aproximada: latitude === null ? null : Math.round(latitude * 100) / 100,
      longitude_aproximada: longitude === null ? null : Math.round(longitude * 100) / 100,
      categoria_id: categoria.id,
      especialidades,
      bio: descricao || null,
      experiencia_faixa: experiencia,
      faixa_preco_desde: precoFaixa || null,
      disponibilidade: disponibilidade || null,
      telefone: telefone || null,
      whatsapp: whatsapp || null,
    },
  })

  if (error) {
    if (error.code === '23505') return { success: false, error: 'Já existe um perfil profissional ou pedido associado a esta conta.' }
    if (error.code === '42501') {
      console.error('Permissão recusada ao criar perfil e pedido profissional. Código:', error.code)
      return { success: false, error: 'Não foi possível guardar o cadastro com as permissões actuais. Contacte o suporte.' }
    }
    console.error('Erro ao criar perfil profissional e pedido de mudança. Código:', error.code)
    return { success: false, error: 'Não foi possível guardar o cadastro e o pedido. Tente novamente.' }
  }

  revalidatePath('/cadastrar-profissional')
  revalidatePath('/profissional/painel')
  revalidatePath('/conta/configuracoes')
  return { success: true }
}
