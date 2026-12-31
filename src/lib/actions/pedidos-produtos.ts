'use server'

import { randomUUID } from 'crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ESTADOS = ['aceite', 'recusado', 'a_preparar', 'a_caminho', 'pronto', 'entregue', 'cancelado'] as const

function texto(form: FormData, nome: string): string {
  return String(form.get(nome) ?? '').trim()
}

function slugify(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export async function publicarProduto(form: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?redirectTo=/empresa/painel/produtos/novo')

  const company = await getUserCompany(texto(form, 'empresa') || undefined)
  if (!company || !company.is_approved || company.estado !== 'aprovado') {
    throw new Error('Apenas empresas aprovadas podem publicar produtos.')
  }

  const { data: profile } = await supabase.from('profiles').select('account_type,is_active').eq('id', user.id).maybeSingle()
  if (profile?.account_type !== 'empresa' || profile.is_active !== true) throw new Error('A conta empresarial não está activa.')

  const titulo = texto(form, 'titulo')
  const resumo = texto(form, 'resumo')
  const descricao = texto(form, 'descricao')
  const categoriaId = texto(form, 'categoria_id')
  const provincia = texto(form, 'provincia')
  const municipio = texto(form, 'municipio')
  const preco = Number(texto(form, 'preco').replace(',', '.'))
  const promocionalTexto = texto(form, 'preco_promocional')
  const promocional = promocionalTexto ? Number(promocionalTexto.replace(',', '.')) : null
  const stockTexto = texto(form, 'quantidade_stock')
  const stock = stockTexto ? Number(stockTexto) : null
  const disponibilidade = texto(form, 'disponibilidade') || 'disponivel_hoje'
  const fazEntrega = texto(form, 'faz_entrega') === 'sim'
  const custoEntrega = texto(form, 'custo_entrega') ? Number(texto(form, 'custo_entrega').replace(',', '.')) : 0
  const file = form.get('foto')

  if (titulo.length < 3 || titulo.length > 150 || resumo.length < 5 || resumo.length > 180 || descricao.length < 10) throw new Error('Preencha o nome, a frase de apresentação e a descrição completa.')
  if (!UUID.test(categoriaId) || !provincia) throw new Error('Seleccione uma categoria e província válidas.')
  if (!Number.isFinite(preco) || preco <= 0 || (promocional !== null && (!Number.isFinite(promocional) || promocional <= 0 || promocional >= preco))) throw new Error('Verifique o preço e o preço promocional.')
  if (stock !== null && (!Number.isInteger(stock) || stock < 0)) throw new Error('A quantidade em stock deve ser um número inteiro igual ou superior a zero.')
  if (!['disponivel_hoje', 'por_encomenda', 'esgotado'].includes(disponibilidade)) throw new Error('Disponibilidade inválida.')
  if (fazEntrega && (!Number.isFinite(custoEntrega) || custoEntrega < 0)) throw new Error('Indique uma taxa de entrega válida.')
  if (!fazEntrega && texto(form, 'permite_levantamento') === 'nao') throw new Error('O produto tem de permitir entrega ou levantamento na loja.')
  if (!(file instanceof File) || file.size <= 0 || file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Adicione uma foto JPG, PNG ou WebP até 5 MB.')

  const { data: categoria } = await supabase.from('categorias').select('id').eq('id', categoriaId).eq('ativo', true).maybeSingle()
  if (!categoria) throw new Error('A categoria seleccionada não está disponível.')

  const baseSlug = slugify(titulo) || 'produto'
  let slug = baseSlug
  let n = 1
  while (true) {
    const { data } = await supabase.from('produtos').select('id').eq('slug', slug).maybeSingle()
    if (!data) break
    slug = baseSlug + '-' + n++
  }

  const { data: produto, error } = await supabase.from('produtos').insert({
    company_id: company.id,
    // O default histórico é "aprovado". Definir explicitamente "pendente"
    // evita que contas com privilégio administrativo saltem a moderação no trigger.
    estado_aprovacao: 'pendente',
    criado_por: user.id,
    categoria_id: categoriaId,
    titulo,
    resumo,
    descricao,
    slug,
    preco,
    preco_promocional: promocional,
    quantidade_stock: stock,
    disponibilidade,
    faz_entrega: fazEntrega,
    custo_entrega: fazEntrega ? custoEntrega : null,
    tempo_entrega: fazEntrega ? texto(form, 'tempo_entrega') || null : null,
    bairros_entrega: fazEntrega ? texto(form, 'bairros_entrega').split(',').map((v) => v.trim()).filter(Boolean) : [],
    permite_levantamento: texto(form, 'permite_levantamento') !== 'nao',
    ponto_referencia: texto(form, 'ponto_referencia') || null,
    estado_produto: 'novo',
    entrega: fazEntrega ? (custoEntrega === 0 ? 'gratuita' : 'paga') : 'a_combinar',
    provincia,
    municipio: municipio || null,
    preco_tipo: 'fixo',
  }).select('id,slug').single()

  if (error || !produto) {
    console.error('Erro ao publicar produto. Código:', error?.code)
    throw new Error('Não foi possível criar o produto. Verifique os dados e tente novamente.')
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = company.id + '/' + produto.id + '/' + randomUUID() + '.' + ext
  const bytes = Buffer.from(await file.arrayBuffer())
  const assinaturaValida = file.type === 'image/png'
    ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : file.type === 'image/jpeg'
      ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  if (!assinaturaValida) {
    await supabase.from('produtos').delete().eq('id', produto.id).eq('company_id', company.id)
    throw new Error('O conteúdo do ficheiro não corresponde ao formato da imagem.')
  }

  const { error: uploadError } = await supabase.storage.from('produtos').upload(path, bytes, { contentType: file.type, upsert: false })
  if (uploadError) {
    await supabase.from('produtos').delete().eq('id', produto.id).eq('company_id', company.id)
    throw new Error('Não foi possível guardar a foto do produto.')
  }

  const { error: imageError } = await supabase.from('produto_imagens').insert({ produto_id: produto.id, url: path, ordem: 0 })
  if (imageError) {
    await supabase.storage.from('produtos').remove([path])
    await supabase.from('produtos').delete().eq('id', produto.id).eq('company_id', company.id)
    throw new Error('Não foi possível associar a foto ao produto.')
  }

  const { error: publishError } = await supabase.rpc('publicar_produto_imediatamente', { p_produto_id: produto.id })
  if (publishError) {
    await supabase.from('produto_imagens').delete().eq('produto_id', produto.id)
    await supabase.storage.from('produtos').remove([path])
    await supabase.from('produtos').delete().eq('id', produto.id).eq('company_id', company.id)
    console.error('Erro ao publicar produto. Código:', publishError.code)
    throw new Error('Não foi possível publicar o produto imediatamente. A empresa deve estar aprovada e a imagem válida.')
  }

  revalidatePath('/descobrir')
  revalidatePath('/empresa/painel/conteudos')
  revalidatePath('/empresa/painel/produtos')
  // Fica na página de novo produto com confirmação: aí o rascunho do formulário é apagado.
  redirect('/empresa/painel/produtos/novo?empresa=' + encodeURIComponent(company.id) + '&publicado=1')
}

export async function criarPedidoProduto(form: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?redirectTo=/pedidos/produtos')

  const { data: profile } = await supabase.from('profiles').select('account_type,is_active,nome,telefone').eq('id', user.id).maybeSingle()
  if (!profile || profile.is_active !== true) throw new Error('É necessário ter uma conta activa para fazer pedidos.')
  if (!['cliente', 'profissional', 'empresa'].includes(profile.account_type)) throw new Error('O tipo de conta não está autorizado a fazer pedidos.')

  // Limite de pedidos por cliente (10 por hora), aplicado na base de dados (migração 20261217140000).
  const { data: dentroDoLimite, error: erroLimite } = await supabase.rpc('registar_evento_limite', { p_acao: 'pedido_produto' })
  if (erroLimite) throw new Error('Não foi possível registar o pedido. Tente mais tarde.')
  if (dentroDoLimite !== true) throw new Error('Fez muitos pedidos seguidos. Tente mais tarde.')

  const produtoId = texto(form, 'produto_id')
  const quantidade = Number(texto(form, 'quantidade'))
  const modo = texto(form, 'modo_recebimento')
  const pagamento = texto(form, 'preferencia_pagamento')
  const telefone = texto(form, 'telefone') || profile.telefone || ''
  if (!UUID.test(produtoId) || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 99) throw new Error('Produto ou quantidade inválidos.')
  if (!['levantamento', 'entrega'].includes(modo)) throw new Error('Escolha entrega ou levantamento.')
  if (!['multicaixa_express', 'tpa', 'cash', 'transferencia'].includes(pagamento)) throw new Error('Escolha uma forma de pagamento.')
  if (telefone.length < 9 || telefone.length > 30) throw new Error('Indique um telefone válido.')

  const { data: produto, error: produtoError } = await supabase.from('produtos')
    .select('id,slug,company_id,titulo,preco,preco_promocional,quantidade_stock,disponibilidade,faz_entrega,custo_entrega,permite_levantamento,estado_aprovacao')
    .eq('id', produtoId).eq('estado_aprovacao', 'aprovado').maybeSingle()
  if (produtoError || !produto) throw new Error('Este produto já não está disponível.')

  if (produto.disponibilidade === 'esgotado' || (produto.disponibilidade !== 'por_encomenda' && produto.quantidade_stock !== null && produto.quantidade_stock < quantidade)) redirect('/produto/' + encodeURIComponent(produto.slug) + '/pedido?erro=stock')
  if (modo === 'entrega' && produto.faz_entrega !== true) throw new Error('Este produto não tem entrega.')
  if (modo === 'levantamento' && produto.permite_levantamento !== true) throw new Error('Levantamento indisponível.')

  const endereco = texto(form, 'endereco')
  const bairro = texto(form, 'bairro')
  if (modo === 'entrega' && (!endereco || !bairro)) throw new Error('Indique o endereço e o bairro para a entrega.')

  const preco = Number(produto.preco_promocional ?? produto.preco)
  const taxa = modo === 'entrega' ? Number(produto.custo_entrega ?? 0) : 0
  if (!Number.isFinite(preco) || preco <= 0) throw new Error('Preço do produto inválido.')

  const { data: pedido, error } = await supabase.from('pedidos_produto').insert({
    produto_id: produto.id,
    empresa_id: produto.company_id,
    cliente_id: user.id,
    nome_cliente: profile.nome || user.email || 'Cliente',
    telefone,
    quantidade,
    modo_recebimento: modo,
    endereco: modo === 'entrega' ? endereco : null,
    bairro: modo === 'entrega' ? bairro : null,
    ponto_referencia: modo === 'entrega' ? texto(form, 'ponto_referencia') || null : null,
    preferencia_pagamento: pagamento,
    observacoes: texto(form, 'observacoes') || null,
    subtotal: preco * quantidade,
    taxa_entrega: taxa,
    total: preco * quantidade + taxa,
  }).select('id').single()

  if (error || !pedido) {
    console.error('Erro ao criar pedido de produto. Código:', error?.code)
    throw new Error(error?.code === '23514' ? 'Stock ou disponibilidade alterados. Actualize a página e tente novamente.' : 'Não foi possível confirmar o pedido.')
  }
  revalidatePath('/pedidos/produtos')
  revalidatePath('/empresa/painel/pedidos')
  redirect('/pedido-produto/' + pedido.id)
}

export async function actualizarEstadoPedidoProduto(form: FormData): Promise<void> {
  const pedidoId = texto(form, 'pedido_id')
  const estado = texto(form, 'estado')
  if (!UUID.test(pedidoId) || !ESTADOS.includes(estado as typeof ESTADOS[number])) throw new Error('Estado inválido.')

  const company = await getUserCompany()
  if (!company) throw new Error('Empresa não encontrada.')
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from('pedidos_produto').update({ estado }).eq('id', pedidoId).eq('empresa_id', company.id)
  if (error) {
    console.error('Erro ao actualizar estado do pedido. Código:', error.code)
    throw new Error('Não foi possível actualizar o estado. Verifique a sequência permitida.')
  }
  revalidatePath('/empresa/painel/pedidos')
  revalidatePath('/empresa/painel/pedidos/' + pedidoId)
  revalidatePath('/pedido-produto/' + pedidoId)
  revalidatePath('/pedidos/produtos')
}

export async function avaliarPedidoProduto(form: FormData): Promise<void> {
  const pedidoId = texto(form, 'pedido_id')
  const nota = Number(texto(form, 'nota'))
  const comentario = texto(form, 'comentario')
  if (!UUID.test(pedidoId) || !Number.isInteger(nota) || nota < 1 || nota > 5 || comentario.length > 1000) throw new Error('Avaliação inválida.')

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: pedido } = await supabase.from('pedidos_produto').select('id,cliente_id,empresa_id,estado').eq('id', pedidoId).eq('cliente_id', user.id).maybeSingle()
  if (!pedido || pedido.estado !== 'entregue') throw new Error('Só pode avaliar depois de o pedido ser entregue.')

  const { error } = await supabase.from('avaliacoes').insert({
    user_id: user.id,
    company_id: pedido.empresa_id,
    nota,
    comentario: comentario || null,
  })
  if (error) throw new Error(error.code === '23505' ? 'Já avaliou esta loja.' : 'Não foi possível guardar a avaliação.')
  revalidatePath('/pedido-produto/' + pedidoId)
  revalidatePath('/empresa')
}

// Cliente cancela o próprio pedido, só quando está aceite. O stock é devolvido pelo trigger da base de dados (T13).
export async function cancelarPedidoProdutoCliente(pedidoId: string): Promise<{ success: boolean; error?: string }> {
  if (!UUID.test(pedidoId)) return { success: false, error: 'Pedido inválido.' }

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'É necessário iniciar sessão.' }

  const { error } = await supabase.rpc('cancelar_pedido_produto_cliente', { p_pedido_id: pedidoId })
  if (error) {
    console.error('Erro ao cancelar pedido de produto. Código:', error.code)
    return { success: false, error: 'Não foi possível cancelar o pedido. Só pode cancelar pedidos aceites.' }
  }

  revalidatePath('/pedidos/produtos')
  revalidatePath('/pedido-produto/' + pedidoId)
  revalidatePath('/empresa/painel/pedidos')
  revalidatePath('/empresa/painel/pedidos/' + pedidoId)
  return { success: true }
}
