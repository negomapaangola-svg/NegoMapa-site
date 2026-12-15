'use server'

import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import { isAdmin } from '@/lib/auth'
import { PROVINCIAS_ANGOLA } from '@/lib/listas-selecao'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp']
const MAX_IMAGEM = 5 * 1024 * 1024

export type ResultadoProduto = { success: boolean; error?: string; produtoId?: string }
export type ResultadoPedidoProduto = { success: boolean; error?: string; numeroPedido?: string }

function slugBase(valor: string) {
  return valor.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'produto'
}

async function gerarSlug(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, titulo: string) {
  const base = slugBase(titulo)
  for (let tentativa = 0; tentativa < 20; tentativa++) {
    const slug = tentativa === 0 ? base : `${base}-${tentativa + 1}`
    const { data } = await supabase.from('produtos').select('id').eq('slug', slug).maybeSingle()
    if (!data) return slug
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`
}

export async function criarProduto(formData: FormData): Promise<ResultadoProduto> {
  if (await isAdmin()) return { success: false, error: 'Contas administrativas não podem publicar produtos.' }

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'A sessão expirou. Inicie sessão novamente.' }

  const companyId = String(formData.get('empresa_id') ?? '')
  if (!UUID.test(companyId)) return { success: false, error: 'Empresa inválida.' }

  const { data: company, error: companyError } = await supabase
    .from('companies').select('id,is_approved,estado,province,city,user_id')
    .eq('id', companyId).eq('user_id', user.id).maybeSingle()
  if (companyError || !company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }
  if (!company.is_approved || company.estado !== 'aprovado') {
    return { success: false, error: 'A empresa precisa de estar aprovada para publicar produtos.' }
  }
  const { data: perfilEmpresa } = await supabase.from('profiles').select('is_active').eq('id', user.id).maybeSingle()
  if (perfilEmpresa?.is_active !== true) return { success: false, error: 'A conta não está activa.' }

  const titulo = String(formData.get('titulo') ?? '').trim()
  const descricao = String(formData.get('descricao') ?? '').trim()
  const categoriaId = String(formData.get('categoria_id') ?? '')
  const precoTipo = String(formData.get('preco_tipo') ?? 'fixo')
  const precoTexto = String(formData.get('preco') ?? '').trim()
  const promocionalTexto = String(formData.get('preco_promocional') ?? '').trim()
  const estadoProduto = String(formData.get('estado_produto') ?? 'novo')
  const entrega = String(formData.get('entrega') ?? 'a_combinar')
  const provincia = String(formData.get('provincia') ?? company.province ?? '').trim()
  const municipio = String(formData.get('municipio') ?? company.city ?? '').trim()
  const whatsapp = String(formData.get('whatsapp') ?? '').trim()
  const disponibilidade = String(formData.get('disponibilidade') ?? 'disponivel_hoje')
  const stockTexto = String(formData.get('quantidade_stock') ?? '').trim()
  const fazEntrega = formData.get('faz_entrega') === 'on'
  const custoTexto = String(formData.get('custo_entrega') ?? '').trim()
  const tempoEntrega = String(formData.get('tempo_entrega') ?? '').trim()
  const bairros = String(formData.get('bairros_entrega') ?? '').split(',').map(v => v.trim()).filter(Boolean).slice(0, 30)
  const permiteLevantamento = formData.get('permite_levantamento') === 'on'
  const pontoReferencia = String(formData.get('ponto_referencia') ?? '').trim()

  const imagens = formData.getAll('imagens').filter((item): item is File => item instanceof File && item.size > 0)
  if (titulo.length < 3 || titulo.length > 150) return { success: false, error: 'O título deve ter entre 3 e 150 caracteres.' }
  if (descricao.length > 5000) return { success: false, error: 'A descrição não pode ultrapassar 5.000 caracteres.' }
  if (!UUID.test(categoriaId)) return { success: false, error: 'Seleccione uma categoria válida.' }
  if (!['fixo', 'sob_consulta'].includes(precoTipo)) return { success: false, error: 'Tipo de preço inválido.' }
  const preco = precoTipo === 'sob_consulta' ? null : Number(precoTexto.replace(',', '.'))
  if (precoTipo === 'fixo' && (!Number.isFinite(preco) || (preco as number) < 0)) return { success: false, error: 'Indique um preço válido em Kz.' }
  const promocional = promocionalTexto ? Number(promocionalTexto.replace(',', '.')) : null
  if (promocional !== null && (!Number.isFinite(promocional) || promocional < 0 || preco === null || promocional > preco)) {
    return { success: false, error: 'O preço promocional deve ser válido e não pode exceder o preço normal.' }
  }
  if (!['novo', 'usado'].includes(estadoProduto)) return { success: false, error: 'Estado do produto inválido.' }
  if (!['gratuita', 'paga', 'a_combinar'].includes(entrega)) return { success: false, error: 'Opção de entrega inválida.' }
  if (!(PROVINCIAS_ANGOLA as readonly string[]).includes(provincia)) return { success: false, error: 'Seleccione uma província válida.' }
  if (!['disponivel_hoje', 'sob_encomenda', 'indisponivel'].includes(disponibilidade)) return { success: false, error: 'Disponibilidade inválida.' }
  const stock = stockTexto ? Number(stockTexto) : null
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 1000000)) return { success: false, error: 'A quantidade em stock deve ser um número inteiro válido.' }
  const custoEntrega = custoTexto ? Number(custoTexto.replace(',', '.')) : null
  if (fazEntrega && custoEntrega !== null && (!Number.isFinite(custoEntrega) || custoEntrega < 0)) return { success: false, error: 'O custo de entrega deve ser válido.' }
  if (!fazEntrega && !permiteLevantamento) return { success: false, error: 'Disponibilize entrega ou levantamento para o produto poder ser pedido.' }
  if (imagens.length < 1 || imagens.length > 6) return { success: false, error: 'Adicione entre 1 e 6 fotografias do produto.' }
  if (imagens.some(file => !TIPOS_IMAGEM.includes(file.type) || file.size > MAX_IMAGEM)) {
    return { success: false, error: 'Cada fotografia deve ser PNG, JPEG ou WebP e ter no máximo 5 MB.' }
  }
  const { data: categoria } = await supabase.from('categorias').select('id').eq('id', categoriaId).eq('ativo', true).maybeSingle()
  if (!categoria) return { success: false, error: 'A categoria seleccionada não está disponível.' }

  const slug = await gerarSlug(supabase, titulo)
  const { data: produto, error: produtoError } = await supabase.from('produtos').insert({
    company_id: company.id, categoria_id: categoriaId, titulo, slug, descricao: descricao || null,
    preco, preco_tipo: precoTipo, estado_produto: estadoProduto, entrega, provincia,
    municipio: municipio || null, whatsapp: whatsapp || null, criado_por: user.id,
    preco_promocional: promocional, quantidade_stock: stock, disponibilidade, faz_entrega: fazEntrega,
    custo_entrega: fazEntrega ? custoEntrega : null, tempo_entrega: fazEntrega ? tempoEntrega || null : null,
    bairros_entrega: fazEntrega ? bairros : [], permite_levantamento: permiteLevantamento,
    ponto_referencia: pontoReferencia || null,
  }).select('id,slug').single()

  if (produtoError || !produto) {
    console.error('Erro ao criar produto. Código:', produtoError?.code)
    return { success: false, error: 'Não foi possível guardar o produto. Verifique os dados e tente novamente.' }
  }

  const caminhos: string[] = []
  for (let index = 0; index < imagens.length; index++) {
    const file = imagens[index]
    const extensao = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
    const caminho = `${company.id}/${produto.id}/${crypto.randomUUID()}.${extensao}`
    const { error: uploadError } = await supabase.storage.from('produtos').upload(caminho, file, {
      contentType: file.type, upsert: false,
    })
    if (uploadError) {
      console.error('Erro ao carregar imagem do produto.')
      await supabase.storage.from('produtos').remove(caminhos)
      await supabase.from('produtos').delete().eq('id', produto.id).eq('company_id', company.id)
      return { success: false, error: 'Não foi possível carregar todas as fotografias. Tente novamente.' }
    }
    caminhos.push(caminho)
  }

  const { error: imagensError } = await supabase.from('produto_imagens').insert(
    caminhos.map((url, ordem) => ({ produto_id: produto.id, url, ordem }))
  )
  if (imagensError) {
    await supabase.storage.from('produtos').remove(caminhos)
    await supabase.from('produtos').delete().eq('id', produto.id).eq('company_id', company.id)
    return { success: false, error: 'As fotografias não ficaram associadas ao produto. Tente novamente.' }
  }

  revalidatePath('/empresa/painel/conteudos')
  revalidatePath('/empresa/painel/produtos')
  revalidatePath('/descobrir')
  return { success: true, produtoId: produto.id }
}

export async function criarPedidoProduto(formData: FormData): Promise<ResultadoPedidoProduto> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Inicie sessão para concluir o pedido.' }

  const { data: perfil } = await supabase.from('profiles').select('account_type,is_active').eq('id', user.id).maybeSingle()
  if (perfil?.account_type !== 'cliente' || perfil.is_active !== true || await isAdmin()) {
    return { success: false, error: 'Esta compra está disponível apenas para contas de cliente activas.' }
  }

  const produtoId = String(formData.get('produto_id') ?? '')
  const quantidade = Number(formData.get('quantidade') ?? 1)
  const modo = String(formData.get('modo_recebimento') ?? '')
  const nome = String(formData.get('nome_cliente') ?? '').trim()
  const telefone = String(formData.get('telefone') ?? '').trim()
  const endereco = String(formData.get('endereco') ?? '').trim()
  const bairro = String(formData.get('bairro') ?? '').trim()
  const referencia = String(formData.get('ponto_referencia') ?? '').trim()
  const pagamento = String(formData.get('preferencia_pagamento') ?? 'cash')
  const observacoes = String(formData.get('observacoes') ?? '').trim()

  if (!UUID.test(produtoId)) return { success: false, error: 'Produto inválido.' }
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 1000) return { success: false, error: 'Indique uma quantidade válida.' }
  if (!['levantamento', 'entrega'].includes(modo)) return { success: false, error: 'Seleccione como pretende receber o produto.' }
  if (nome.length < 2 || nome.length > 120) return { success: false, error: 'Indique o nome de quem recebe.' }
  if (telefone.length < 7 || telefone.length > 40) return { success: false, error: 'Indique um número de telefone válido.' }
  if (modo === 'entrega' && (endereco.length < 4 || bairro.length < 2)) return { success: false, error: 'Indique a morada e o bairro para a entrega.' }
  if (!['multicaixa_express', 'tpa', 'cash', 'transferencia'].includes(pagamento)) return { success: false, error: 'Método de pagamento inválido.' }
  if (observacoes.length > 1000) return { success: false, error: 'As observações não podem ultrapassar 1.000 caracteres.' }

  const { data: produto, error } = await supabase.from('produtos_publicos')
    .select('id,company_id,titulo,preco,preco_promocional,preco_tipo,quantidade_stock,disponibilidade,faz_entrega,custo_entrega,permite_levantamento')
    .eq('id', produtoId).maybeSingle()
  if (error || !produto) return { success: false, error: 'Este produto já não está disponível.' }
  if (produto.disponibilidade === 'indisponivel') return { success: false, error: 'Este produto está temporariamente indisponível.' }
  if (produto.quantidade_stock !== null && produto.quantidade_stock !== undefined && produto.quantidade_stock < quantidade) {
    return { success: false, error: 'A quantidade pedida excede o stock disponível.' }
  }
  if (modo === 'entrega' && !produto.faz_entrega) return { success: false, error: 'Este produto não tem entrega ao domicílio disponível.' }
  if (modo === 'levantamento' && !produto.permite_levantamento) return { success: false, error: 'Este produto não permite levantamento.' }
  if (produto.preco_tipo !== 'fixo') return { success: false, error: 'Este produto requer confirmação de preço. Contacte a empresa antes de enviar o pedido.' }

  const precoUnitario = Number(produto.preco_promocional ?? produto.preco ?? 0)
  const subtotal = precoUnitario * quantidade
  const taxaEntrega = modo === 'entrega' ? Number(produto.custo_entrega ?? 0) : 0
  const { data: pedido, error: pedidoError } = await supabase.from('pedidos_produto').insert({
    produto_id: produto.id, empresa_id: produto.company_id, cliente_id: user.id,
    nome_cliente: nome, telefone, quantidade, modo_recebimento: modo,
    endereco: modo === 'entrega' ? endereco : null, bairro: modo === 'entrega' ? bairro : null,
    ponto_referencia: referencia || null, preferencia_pagamento: pagamento,
    observacoes: observacoes || null, subtotal, taxa_entrega: taxaEntrega, total: subtotal + taxaEntrega,
  }).select('numero_pedido').single()

  if (pedidoError || !pedido) {
    console.error('Erro ao registar pedido de produto. Código:', pedidoError?.code)
    return { success: false, error: 'Não foi possível registar o pedido. Actualize a página e tente novamente.' }
  }

  revalidatePath('/pedidos')
  revalidatePath('/empresa/painel/pedidos')
  return { success: true, numeroPedido: pedido.numero_pedido }
}

const TRANSICOES: Record<string, string[]> = {
  enviado: ['aceite', 'recusado'],
  aceite: ['a_preparar', 'recusado'],
  a_preparar: ['pronto', 'a_caminho'],
  a_caminho: ['entregue'],
  pronto: ['entregue'],
}

export async function actualizarEstadoPedidoProduto(pedidoId: string, estado: string, empresaId: string): Promise<ResultadoPedidoProduto> {
  if (!UUID.test(pedidoId) || !UUID.test(empresaId)) return { success: false, error: 'Pedido ou empresa inválida.' }
  const company = await getUserCompany(empresaId)
  if (!company) return { success: false, error: 'Empresa não encontrada ou sem permissão.' }
  const permitidos = ['aceite', 'a_preparar', 'a_caminho', 'pronto', 'entregue', 'recusado']
  if (!permitidos.includes(estado)) return { success: false, error: 'Estado inválido.' }

  const supabase = await createSupabaseServerClient()
  const { data: pedido, error: pedidoError } = await supabase.from('pedidos_produto')
    .select('id,estado,modo_recebimento').eq('id', pedidoId).eq('empresa_id', company.id).maybeSingle()
  if (pedidoError || !pedido) return { success: false, error: 'Pedido não encontrado.' }
  const transicoesDisponiveis = (TRANSICOES[pedido.estado] ?? []).filter(proximo => {
    if (pedido.estado === 'a_preparar') return pedido.modo_recebimento === 'entrega' ? proximo === 'a_caminho' : proximo === 'pronto'
    if (pedido.estado === 'a_caminho') return pedido.modo_recebimento === 'entrega' && proximo === 'entregue'
    if (pedido.estado === 'pronto') return pedido.modo_recebimento === 'levantamento' && proximo === 'entregue'
    return true
  })
  if (!transicoesDisponiveis.includes(estado)) return { success: false, error: 'Esta alteração de estado não é permitida para o modo de recebimento escolhido.' }

  const { error } = await supabase.from('pedidos_produto')
    .update({ estado, actualizado_em: new Date().toISOString() })
    .eq('id', pedidoId).eq('empresa_id', company.id)
  if (error) {
    console.error('Erro ao actualizar estado do pedido. Código:', error.code)
    return { success: false, error: 'Não foi possível actualizar o pedido.' }
  }

  revalidatePath('/empresa/painel/pedidos')
  revalidatePath('/pedidos')
  return { success: true }
}


export async function avaliarProdutoAdmin(produtoId: string, decisao: 'aprovado' | 'rejeitado', motivo?: string): Promise<ResultadoProduto> {
  if (!UUID.test(produtoId)) return { success: false, error: 'Produto inválido.' }
  if (!(await isAdmin())) return { success: false, error: 'Acesso reservado à administração.' }
  const motivoLimpo = (motivo ?? '').trim()
  if (decisao === 'rejeitado' && (motivoLimpo.length < 10 || motivoLimpo.length > 1000)) {
    return { success: false, error: 'O motivo da rejeição deve ter entre 10 e 1.000 caracteres.' }
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('admin_avaliar_produto', {
    p_produto_id: produtoId,
    p_decisao: decisao,
    p_motivo: decisao === 'rejeitado' ? motivoLimpo : null,
  })
  if (error) {
    console.error('Erro ao avaliar produto. Código:', error.code)
    return { success: false, error: 'Não foi possível actualizar a decisão do produto.' }
  }

  revalidatePath('/admin/conteudos')
  revalidatePath('/descobrir')
  return { success: true }
}
